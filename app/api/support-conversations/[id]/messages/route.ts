import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { enforceRateLimit } from '@/lib/security/rate-limit';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

// سپورٹ گفتگو اور صارف کی اجازت چیک کریں
async function getSupportAccess(
  id: string,
  userId: string,
  role: string
) {
  const admin = createAdminClient();

  const { data: conversation, error } = await admin
    .from('support_conversations')
    .select('id, requester_id, status')
    .eq('id', id)
    .maybeSingle();

  if (error || !conversation) {
    return {
      error: 'سپورٹ گفتگو دستیاب نہیں۔',
      status: 404,
      conversation: null,
    };
  }

  const isAdmin = role === 'admin';
  const isRequester = conversation.requester_id === userId;

  if (!isAdmin && !isRequester) {
    return {
      error: 'آپ کو اس سپورٹ گفتگو تک رسائی حاصل نہیں ہے۔',
      status: 403,
      conversation: null,
    };
  }

  return {
    error: null,
    status: 200,
    conversation,
  };
}

// سپورٹ گفتگو کے تمام پیغامات حاصل کریں
export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'لاگ اِن کرنا ضروری ہے۔' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const access = await getSupportAccess(
      id,
      user.id,
      profile?.role ?? ''
    );

    if (!access.conversation) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }
    const rateLimitResponse = await enforceRateLimit(
      supabase,
      'chat_read'
    );

    if (rateLimitResponse) {
      return rateLimitResponse;
    }
    const admin = createAdminClient();

    const { data: messages, error } = await admin
      .from('support_messages')
      .select(
        'id, support_conversation_id, sender_id, content, attachments, moderation_status, created_at'
      )
      .eq('support_conversation_id', id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Support messages GET error:', error);

      return NextResponse.json(
        { error: 'سپورٹ پیغامات حاصل نہیں ہو سکے۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      messages: messages ?? [],
    });
  } catch (error) {
    console.error('Support messages GET exception:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}

// سپورٹ گفتگو میں نیا پیغام بھیجیں
export async function POST(
  request: Request,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'لاگ اِن کرنا ضروری ہے۔' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const access = await getSupportAccess(
      id,
      user.id,
      profile?.role ?? ''
    );

    if (!access.conversation) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }
    const rateLimitResponse = await enforceRateLimit(
      supabase,
      'support_message'
    );

    if (rateLimitResponse) {
      return rateLimitResponse;
    }
    if (access.conversation.status !== 'open') {
      return NextResponse.json(
        { error: 'یہ سپورٹ گفتگو بند ہو چکی ہے۔' },
        { status: 400 }
      );
    }

    let body: { content?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'درست پیغام بھیجیں۔' },
        { status: 400 }
      );
    }

    if (typeof body.content !== 'string') {
      return NextResponse.json(
        { error: 'پیغام درست نہیں ہے۔' },
        { status: 400 }
      );
    }

    const content = body.content.trim();

    if (!content) {
      return NextResponse.json(
        { error: 'خالی پیغام نہیں بھیجا جا سکتا۔' },
        { status: 400 }
      );
    }

    if (content.length > 5000) {
      return NextResponse.json(
        { error: 'پیغام 5000 حروف سے زیادہ نہیں ہو سکتا۔' },
        { status: 400 }
      );
    }

    // فون، واٹس ایپ، ای میل اور آف پلیٹ فارم رابطے روکیں
    const contactPatterns = [
      /(?:\+?\d[\d\s().-]{7,}\d)/,
      /\b(?:whatsapp|wa\.me|telegram|t\.me)\b/i,
      /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i,
      /\b(?:call|contact|message)\s+me\b/i,
    ];

    if (contactPatterns.some((pattern) => pattern.test(content))) {
      return NextResponse.json(
        {
          error:
            'حفاظتی اصولوں کے مطابق فون نمبر، واٹس ایپ یا ذاتی رابطے کی معلومات شیئر نہیں کی جا سکتیں۔',
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: message, error: insertError } = await admin
      .from('support_messages')
      .insert({
        support_conversation_id: id,
        sender_id: user.id,
        content,
        attachments: [],
        moderation_status: 'approved',
      })
      .select(
        'id, support_conversation_id, sender_id, content, attachments, moderation_status, created_at'
      )
      .single();

    if (insertError) {
      console.error('Support message INSERT error:', insertError);

      return NextResponse.json(
        { error: 'پیغام محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔' },
        { status: 500 }
      );
    }

    const { error: updateError } = await admin
      .from('support_conversations')
      .update({
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      console.error('Support conversation update error:', updateError);
    }

    return NextResponse.json(
      {
        success: true,
        message,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Support messages POST exception:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔ دوبارہ کوشش کریں۔' },
      { status: 500 }
    );
  }
}
