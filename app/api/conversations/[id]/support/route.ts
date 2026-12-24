import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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

    // اصل سیلر گفتگو کی تصدیق
    const { data: conversation, error: conversationError } =
      await supabase
        .from('conversations')
        .select('id, buyer_id, seller_id, status')
        .eq('id', id)
        .maybeSingle();

    if (conversationError || !conversation) {
      return NextResponse.json(
        { error: 'اصل گفتگو نہیں ملی۔' },
        { status: 404 }
      );
    }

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

    // پہلے سے سپورٹ گفتگو موجود ہے یا نہیں
    const { data: existing, error: existingError } =
      await supabase
        .from('support_conversations')
        .select('id, status')
        .eq('source_conversation_id', id)
        .eq('requester_id', user.id)
        .maybeSingle();

    if (existingError) {
      console.error('Support lookup error:', existingError);

      return NextResponse.json(
        { error: 'سپورٹ گفتگو چیک کرنے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json({
        success: true,
        message: 'آپ کی الگ ایڈمن سپورٹ گفتگو پہلے سے موجود ہے۔',
        supportConversationId: existing.id,
        status: existing.status,
      });
    }

    // نئی الگ ایڈمن سپورٹ گفتگو بنائیں
    const { data: supportConversation, error: insertError } =
      await supabase
        .from('support_conversations')
        .insert({
          source_conversation_id: id,
          requester_id: user.id,
          status: 'open',
        })
        .select('id, status')
        .single();

    if (insertError || !supportConversation) {
      console.error('Support conversation creation error:', insertError);

      // اگر اسی وقت دوسری درخواست بن گئی ہو تو اسے حاصل کریں
      const { data: retryExisting } = await supabase
        .from('support_conversations')
        .select('id, status')
        .eq('source_conversation_id', id)
        .eq('requester_id', user.id)
        .maybeSingle();

      if (retryExisting) {
        return NextResponse.json({
          success: true,
          message: 'ایڈمن سپورٹ گفتگو پہلے سے موجود ہے۔',
          supportConversationId: retryExisting.id,
          status: retryExisting.status,
        });
      }

      return NextResponse.json(
        { error: 'الگ ایڈمن سپورٹ گفتگو بنانے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'آپ کی الگ ایڈمن سپورٹ گفتگو بن گئی ہے۔',
      supportConversationId: supportConversation.id,
      status: supportConversation.status,
    });
  } catch (error) {
    console.error('Admin support API error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
