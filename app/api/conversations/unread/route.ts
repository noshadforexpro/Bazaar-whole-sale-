import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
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

    const { data: conversations, error: conversationError } =
      await supabase
        .from('conversations')
        .select('id')
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .neq('status', 'closed');

    if (conversationError) {
      console.error('Unread conversations error:', conversationError);
      return NextResponse.json(
        { error: 'گفتگوئیں حاصل نہیں ہو سکیں۔' },
        { status: 500 }
      );
    }

    const ids = (conversations || []).map((item) => item.id);

    if (ids.length === 0) {
      return NextResponse.json({
        success: true,
        totalUnread: 0,
        conversations: [],
      });
    }

    const { data: reads, error: readsError } = await supabase
      .from('conversation_reads')
      .select('conversation_id,last_read_at')
      .eq('user_id', user.id)
      .in('conversation_id', ids);

    if (readsError) {
      console.error('Unread reads error:', readsError);
      return NextResponse.json(
        { error: 'پڑھنے کا ریکارڈ حاصل نہیں ہو سکا۔' },
        { status: 500 }
      );
    }

    const readMap = new Map(
      (reads || []).map((item) => [
        item.conversation_id,
        item.last_read_at,
      ])
    );

    const { data: messages, error: messagesError } = await supabase
      .from('messages')
      .select('id,conversation_id,created_at')
      .in('conversation_id', ids)
      .neq('sender_id', user.id)
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: true });

    if (messagesError) {
      console.error('Unread messages error:', messagesError);
      return NextResponse.json(
        { error: 'نئے پیغامات حاصل نہیں ہو سکے۔' },
        { status: 500 }
      );
    }

    const counts = new Map<string, number>();

    for (const message of messages || []) {
      const lastReadAt = readMap.get(message.conversation_id);

      if (
        !lastReadAt ||
        new Date(message.created_at).getTime() >
          new Date(lastReadAt).getTime()
      ) {
        counts.set(
          message.conversation_id,
          (counts.get(message.conversation_id) || 0) + 1
        );
      }
    }

    const unreadConversations = Array.from(counts.entries()).map(
      ([conversationId, count]) => ({
        conversationId,
        unreadCount: count,
      })
    );

    const totalUnread = unreadConversations.reduce(
      (total, item) => total + item.unreadCount,
      0
    );

    return NextResponse.json({
      success: true,
      totalUnread,
      conversations: unreadConversations,
    });
  } catch (error) {
    console.error('GET unread messages error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
