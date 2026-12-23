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

    // گفتگو اور صارف کے تعلق کی تصدیق
    const { data: conversation, error: conversationError } =
      await supabase
        .from('conversations')
        .select('id, buyer_id, seller_id, status')
        .eq('id', id)
        .maybeSingle();

    if (conversationError || !conversation) {
      return NextResponse.json(
        { error: 'گفتگو نہیں ملی۔' },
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
        { error: 'یہ گفتگو بند ہو چکی ہے۔' },
        { status: 403 }
      );
    }

    // پہلے سے درخواست موجود ہو تو دوبارہ درخواست نہ بنائیں
    if (conversation.status === 'admin_requested') {
      return NextResponse.json({
        success: true,
        message: 'ایڈمن سے مدد کی درخواست پہلے ہی بھیجی جا چکی ہے۔',
      });
    }

    // محفوظ Supabase RPC فنکشن چلائیں
    const { data, error } = await supabase.rpc(
      'request_bazaar_admin_support',
      {
        p_conversation_id: id,
      }
    );

    if (error) {
      console.error('Admin support RPC error:', error);

      return NextResponse.json(
        { error: 'مدد کی درخواست بھیجنے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    if (data !== true) {
      return NextResponse.json(
        { error: 'مدد کی درخواست منظور نہیں ہو سکی۔' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'آپ کی درخواست بازار ایڈمن کو بھیج دی گئی ہے۔',
      status: 'admin_requested',
    });
  } catch (error) {
    console.error('Admin support API error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
