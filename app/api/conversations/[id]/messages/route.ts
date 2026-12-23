import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// پلیٹ فارم سے باہر رابطے کی ابتدائی روک تھام
function containsOutsideContact(text: string): boolean {
  const lower = text.toLowerCase();

  const contactWords = [
    'whatsapp',
    'wa.me',
    'whats.app',
    'call me',
    'my number',
    'phone number',
    'mobile number',
    'رابطہ نمبر',
    'فون نمبر',
    'واٹس ایپ',
    'واٹس اپ',
  ];

  if (contactWords.some((word) => lower.includes(word))) {
    return true;
  }

  // ویب سائٹ اور ای میل لنکس روکیں
  if (
    /https?:\/\/|www\.|[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text)
  ) {
    return true;
  }

  // پاکستانی موبائل نمبر، اسپیس اور ڈیش کے بغیر بھی چیک کریں
  const digits = text.replace(/\D/g, '');

  if (
    /03\d{9}/.test(digits) ||
    /923\d{9}/.test(digits) ||
    /00923\d{9}/.test(digits)
  ) {
    return true;
  }

  return false;
}

// گفتگو اور صارف کی تصدیق
async function getAccess(
  conversationId: string,
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      ),
    };
  }

  const { data: conversation, error: conversationError } =
    await supabase
      .from('conversations')
      .select('id, buyer_id, seller_id, status')
      .eq('id', conversationId)
      .maybeSingle();

  if (conversationError || !conversation) {
    return {
      error: NextResponse.json(
        { error: 'گفتگو نہیں ملی یا آپ کو رسائی حاصل نہیں۔' },
        { status: 404 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const isAdmin = profile?.role === 'admin';
  const isParticipant =
    conversation.buyer_id === user.id ||
    conversation.seller_id === user.id;

  if (!isParticipant && !isAdmin) {
    return {
      error: NextResponse.json(
        { error: 'آپ کو اس گفتگو تک رسائی حاصل نہیں۔' },
        { status: 403 }
      ),
    };
  }

  return {
    user,
    conversation,
    isAdmin,
  };
}

// پیغامات حاصل کریں
export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: 'گفتگو کی شناخت درست نہیں۔' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const access = await getAccess(id, supabase);

    if ('error' in access) {
      return access.error;
    }

    const { data: messages, error } = await supabase
      .from('messages')
      .select(
        'id, conversation_id, sender_id, content, attachments, moderation_status, created_at'
      )
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Messages fetch error:', error);

      return NextResponse.json(
        { error: 'پیغامات حاصل نہیں ہو سکے۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      messages: (messages ?? []).reverse(),
    });
  } catch (error) {
    console.error('GET messages error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}

// نیا پیغام بھیجیں
export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: 'گفتگو کی شناخت درست نہیں۔' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const access = await getAccess(id, supabase);

    if ('error' in access) {
      return access.error;
    }

    if (access.conversation.status === 'closed') {
      return NextResponse.json(
        { error: 'یہ گفتگو بند ہو چکی ہے۔' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const content =
      typeof body?.content === 'string'
        ? body.content.trim()
        : '';

    if (!content) {
      return NextResponse.json(
        { error: 'براہ کرم پیغام لکھیں۔' },
        { status: 400 }
      );
    }

    if (content.length > 5000) {
      return NextResponse.json(
        { error: 'پیغام 5000 حروف سے زیادہ نہیں ہو سکتا۔' },
        { status: 400 }
      );
    }

    if (containsOutsideContact(content)) {
      return NextResponse.json(
        {
          error:
            'بازار پر خریدار اور سیلر کا رابطہ پلیٹ فارم کے اندر ہی ہونا چاہیے۔ فون نمبر، واٹس ایپ اور بیرونی لنکس کی اجازت نہیں ہے۔',
          blocked: true,
        },
        { status: 400 }
      );
    }

    const { data: message, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: id,
        sender_id: access.user.id,
        content,
        moderation_status: 'pending',
      })
      .select(
        'id, conversation_id, sender_id, content, attachments, moderation_status, created_at'
      )
      .single();

    if (error) {
      console.error('Message insert error:', error);

      return NextResponse.json(
        { error: 'پیغام محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST messages error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
