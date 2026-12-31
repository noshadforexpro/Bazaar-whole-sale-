import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { enforceRateLimit } from '@/lib/security/rate-limit';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: 'گفتگو کی شناخت درست نہیں۔' },
        { status: 400 }
      );
    }

    // صارف کی لاگ اِن شناخت کی تصدیق
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      );
    }
    // ایڈمن سپورٹ درخواستوں کی حفاظتی حد
    const rateLimitResponse = await enforceRateLimit(
      supabase,
      'conversation_create'
    );

    if (rateLimitResponse) {
      return rateLimitResponse;
    }
    // محفوظ سرور کلائنٹ
    const admin = createAdminClient();

    // اصل گفتگو حاصل کریں
    const { data: conversation, error: conversationError } =
      await admin
        .from('conversations')
        .select('id, buyer_id, seller_id, product_id, status')
        .eq('id', id)
        .maybeSingle();

    if (conversationError) {
      console.error('Original conversation error:', conversationError);

      return NextResponse.json(
        { error: 'اصل گفتگو حاصل کرنے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    if (!conversation) {
      return NextResponse.json(
        { error: 'اصل گفتگو نہیں ملی۔' },
        { status: 404 }
      );
    }

    // صرف متعلقہ خریدار یا سیلر درخواست دے سکتا ہے
    const isParticipant =
      conversation.buyer_id === user.id ||
      conversation.seller_id === user.id;

    if (!isParticipant) {
      return NextResponse.json(
        { error: 'صرف متعلقہ خریدار یا سیلر درخواست دے سکتا ہے۔' },
        { status: 403 }
      );
    }

    if (conversation.status === 'closed') {
      return NextResponse.json(
        { error: 'یہ اصل گفتگو بند ہو چکی ہے۔' },
        { status: 403 }
      );
    }

    // پہلے سے موجود سپورٹ درخواست تلاش کریں
    const { data: existing, error: existingError } =
      await admin
        .from('support_conversations')
        .select('id, status')
        .eq('source_conversation_id', id)
        .eq('requester_id', user.id)
        .maybeSingle();

    if (existingError) {
      console.error('Support lookup error:', existingError);

      return NextResponse.json(
        { error: 'سپورٹ درخواست تلاش کرنے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json({
        success: true,
        message: 'آپ کی ایڈمن سپورٹ گفتگو پہلے سے موجود ہے۔',
        supportConversationId: existing.id,
        status: existing.status,
      });
    }

    // نئی الگ سپورٹ گفتگو بنائیں
    const { data: supportConversation, error: insertError } =
      await admin
        .from('support_conversations')
        .insert({
          source_conversation_id: id,
          requester_id: user.id,
          status: 'open',
        })
        .select('id, status')
        .single();

    if (insertError || !supportConversation) {
      console.error(
        'Support conversation creation error:',
        insertError
      );

      // ممکن ہے ایک ہی وقت میں درخواست پہلے بن چکی ہو
      const { data: retryExisting, error: retryError } =
        await admin
          .from('support_conversations')
          .select('id, status')
          .eq('source_conversation_id', id)
          .eq('requester_id', user.id)
          .maybeSingle();

      if (!retryError && retryExisting) {
        return NextResponse.json({
          success: true,
          message: 'ایڈمن سپورٹ گفتگو پہلے سے موجود ہے۔',
          supportConversationId: retryExisting.id,
          status: retryExisting.status,
        });
      }

      return NextResponse.json(
        { error: 'الگ ایڈمن سپورٹ گفتگو محفوظ نہیں ہو سکی۔' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'آپ کی الگ ایڈمن سپورٹ گفتگو بن گئی ہے۔',
        supportConversationId: supportConversation.id,
        status: supportConversation.status,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Admin support API error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔' },
      { status: 500 }
    );
  }
}
