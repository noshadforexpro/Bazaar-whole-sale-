import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    // ایڈمن کی لاگ اِن شناخت چیک کریں
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'آپ کو دوبارہ لاگ اِن کرنا ہوگا۔' },
        { status: 401 }
      );
    }

    // صرف ایڈمن کو اجازت ہے
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || profile?.role !== 'admin') {
      return NextResponse.json(
        { error: 'صرف ایڈمن اس معلومات تک رسائی حاصل کر سکتا ہے۔' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();

    // کھلی سپورٹ گفتگوئیں حاصل کریں
    const { data: conversations, error: conversationsError } =
      await admin
        .from('support_conversations')
        .select(
          'id,source_conversation_id,requester_id,status,admin_requested_at,last_message_at,created_at'
        )
        .eq('status', 'open')
        .order('last_message_at', { ascending: false })
        .limit(100);

    if (conversationsError) {
      console.error(
        'Admin notifications conversations error:',
        conversationsError
      );

      return NextResponse.json(
        { error: 'سپورٹ گفتگوئیں حاصل نہیں ہو سکیں۔' },
        { status: 500 }
      );
    }

    const conversationIds = (conversations || []).map(
      (conversation) => conversation.id
    );

    // متعلقہ گفتگوؤں کے پیغامات حاصل کریں
    let messages: {
      id: string;
      support_conversation_id: string;
      sender_id: string;
      content: string;
      created_at: string;
    }[] = [];

    if (conversationIds.length > 0) {
      const { data: messageRows, error: messagesError } = await admin
        .from('support_messages')
        .select(
          'id,support_conversation_id,sender_id,content,created_at'
        )
        .in('support_conversation_id', conversationIds)
        .order('created_at', { ascending: false })
        .limit(500);

      if (messagesError) {
        console.error(
          'Admin notifications messages error:',
          messagesError
        );

        return NextResponse.json(
          { error: 'سپورٹ پیغامات حاصل نہیں ہو سکے۔' },
          { status: 500 }
        );
      }

      messages = messageRows || [];
    }

    // ہر گفتگو کا تازہ ترین پیغام معلوم کریں
    const latestMessages = new Map<
      string,
      (typeof messages)[number]
    >();

    for (const message of messages) {
      if (!latestMessages.has(message.support_conversation_id)) {
        latestMessages.set(
          message.support_conversation_id,
          message
        );
      }
    }

    // صرف نئی درخواستیں اور صارفین کے تازہ پیغامات اطلاع بنیں گے
    const notifications = (conversations || [])
      .map((conversation) => {
        const latestMessage = latestMessages.get(conversation.id);

        if (latestMessage && latestMessage.sender_id === user.id) {
          return null;
        }

        return {
          id: conversation.id,
          supportConversationId: conversation.id,
          sourceConversationId: conversation.source_conversation_id,
          requesterId: conversation.requester_id,
          type: latestMessage ? 'new_message' : 'new_request',
          message: latestMessage?.content || 'نئی ایڈمن سپورٹ درخواست موصول ہوئی ہے۔',
          createdAt:
            latestMessage?.created_at ||
            conversation.admin_requested_at ||
            conversation.created_at,
          lastMessageAt: conversation.last_message_at,
        };
      })
      .filter(Boolean);

    return NextResponse.json(
      {
        notifications,
        unreadCount: notifications.length,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (error) {
    console.error('Admin notifications API error:', error);

    return NextResponse.json(
      { error: 'نوٹیفکیشن حاصل کرتے وقت مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
