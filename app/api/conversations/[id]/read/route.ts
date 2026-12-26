import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: 'درست گفتگو منتخب کریں۔' },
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

    const { data: conversation, error: conversationError } =
      await supabase
        .from('conversations')
        .select('id, buyer_id, seller_id')
        .eq('id', id)
        .maybeSingle();

    if (conversationError || !conversation) {
      return NextResponse.json(
        { error: 'گفتگو نہیں ملی۔' },
        { status: 404 }
      );
    }

    if (
      conversation.buyer_id !== user.id &&
      conversation.seller_id !== user.id
    ) {
      return NextResponse.json(
        { error: 'آپ کو اس گفتگو کی اجازت نہیں ہے۔' },
        { status: 403 }
      );
    }

    const { error: readError } = await supabase
      .from('conversation_reads')
      .upsert(
        {
          conversation_id: id,
          user_id: user.id,
          last_read_at: new Date().toISOString(),
        },
        {
          onConflict: 'conversation_id,user_id',
        }
      );

    if (readError) {
      console.error('Conversation read update error:', readError);

      return NextResponse.json(
        { error: 'پڑھنے کا ریکارڈ محفوظ نہیں ہو سکا۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      last_read_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('POST conversation read error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
