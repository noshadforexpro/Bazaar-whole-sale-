import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createWorker } from 'tesseract.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUCKET = 'chat-attachments';
const MAX_SIZE = 5 * 1024 * 1024;

const allowedTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function checkAccess(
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

  const { data: conversation, error } = await supabase
    .from('conversations')
    .select('id, buyer_id, seller_id, status')
    .eq('id', conversationId)
    .maybeSingle();

  if (error || !conversation) {
    return {
      error: NextResponse.json(
        { error: 'گفتگو نہیں ملی یا رسائی حاصل نہیں۔' },
        { status: 404 }
      ),
    };
  }

  const isParticipant =
    conversation.buyer_id === user.id ||
    conversation.seller_id === user.id;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const isAdmin = profile?.role === 'admin';

  if (!isParticipant && !isAdmin) {
    return {
      error: NextResponse.json(
        { error: 'آپ کو اس گفتگو کی اجازت نہیں۔' },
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

// تصویر کے اندر موجود تحریر سے پاکستانی موبائل نمبر تلاش کریں
async function containsPakistaniPhone(imageBuffer: Buffer) {
  const worker = await createWorker('eng');

  try {
    const result = await worker.recognize(imageBuffer);
    let text = result.data.text || '';

    // اردو اور فارسی ہندسوں کو انگریزی ہندسوں میں تبدیل کریں
    text = text.replace(/[۰-۹٠-٩]/g, (digit) => {
      return String(
        '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10
      );
    });

    // فون نمبر کی مختلف عام شکلیں تلاش کریں
    const phonePattern =
      /(?:\+?\s*92|0092)\s*[-().]*\s*3(?:[\s().-]*\d){9}|0\s*3(?:[\s().-]*\d){9}/g;

    return phonePattern.test(text);
  } finally {
    await worker.terminate();
  }
}

// تصویر اپ لوڈ کریں، پہلے OCR سکیورٹی چیک کریں
export async function POST(
  request: NextRequest,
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
    const access = await checkAccess(id, supabase);

    if ('error' in access) {
      return access.error;
    }

    if (access.conversation.status === 'closed') {
      return NextResponse.json(
        { error: 'یہ گفتگو بند ہو چکی ہے۔' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const captionValue = formData.get('caption');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'براہ کرم تصویر منتخب کریں۔' },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'تصویر خالی ہے یا 5 MB سے بڑی ہے۔' },
        { status: 400 }
      );
    }

    const extension = allowedTypes[file.type];

    if (!extension) {
      return NextResponse.json(
        { error: 'صرف JPG، PNG اور WebP تصاویر کی اجازت ہے۔' },
        { status: 400 }
      );
    }

    const caption =
      typeof captionValue === 'string'
        ? captionValue.trim()
        : '';

    if (caption.length > 5000) {
      return NextResponse.json(
        { error: 'تصویر کا کیپشن 5000 حروف سے زیادہ نہیں ہو سکتا۔' },
        { status: 400 }
      );
    }

    // کیپشن میں رابطہ نمبر بھی چیک کریں
    const captionDigits = caption.replace(/[^\d]/g, '');

    if (
      /(?:03\d{9}|923\d{9}|00923\d{9})/.test(captionDigits)
    ) {
      return NextResponse.json(
        {
          error:
            'تصویر کے کیپشن میں موبائل نمبر یا بیرونی رابطہ بھیجنے کی اجازت نہیں۔',
        },
        { status: 400 }
      );
    }

    // تصویر کو اسٹوریج میں بھیجنے سے پہلے OCR چیک
    const imageBuffer = Buffer.from(await file.arrayBuffer());

    let hasPhoneNumber: boolean;

    try {
      hasPhoneNumber = await containsPakistaniPhone(imageBuffer);
    } catch (ocrError) {
      console.error('Chat image OCR error:', ocrError);

      return NextResponse.json(
        {
          error:
            'تصویر کی سکیورٹی جانچ مکمل نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔',
        },
        { status: 503 }
      );
    }

    if (hasPhoneNumber) {
      return NextResponse.json(
        {
          error:
            'تصویر میں موبائل نمبر یا رابطے کی معلومات موجود ہیں۔ ایسی تصویر بھیجنے کی اجازت نہیں۔',
        },
        { status: 400 }
      );
    }

    // OCR کامیاب ہونے کے بعد ہی تصویر اپ لوڈ کریں
    const path =
      `${id}/${access.user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, imageBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Chat image upload error:', uploadError);

      return NextResponse.json(
        { error: 'تصویر اپ لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔' },
        { status: 500 }
      );
    }

    const { data: message, error: messageError } = await supabase
      .from('messages')
      .insert({
        conversation_id: id,
        sender_id: access.user.id,
        content: caption || 'تصویر',
        attachments: [path],
        moderation_status: 'approved',
      })
      .select(
        'id, conversation_id, sender_id, content, attachments, moderation_status, created_at'
      )
      .single();

    if (messageError) {
      console.error('Chat image message error:', messageError);

      // پیغام محفوظ نہ ہو تو اپ لوڈ شدہ تصویر بھی حذف کریں
      await supabase.storage.from(BUCKET).remove([path]);

      return NextResponse.json(
        {
          error:
            'تصویر اپ لوڈ ہوئی لیکن پیغام محفوظ نہیں ہوا۔ دوبارہ کوشش کریں۔',
        },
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
    console.error('Chat attachment POST error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}

// محفوظ تصویر دیکھنے کے لیے عارضی لنک بنائیں
export async function GET(
  request: NextRequest,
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
    const access = await checkAccess(id, supabase);

    if ('error' in access) {
      return access.error;
    }

    const path = request.nextUrl.searchParams.get('path');

    if (
      !path ||
      !path.startsWith(`${id}/`) ||
      path.includes('..') ||
      path.includes('\\')
    ) {
      return NextResponse.json(
        { error: 'تصویر کا راستہ درست نہیں۔' },
        { status: 400 }
      );
    }

    const { data: message, error: messageError } = await supabase
      .from('messages')
      .select('id')
      .eq('conversation_id', id)
      .contains('attachments', [path])
      .maybeSingle();

    if (messageError || !message) {
      return NextResponse.json(
        { error: 'یہ تصویر اس گفتگو میں موجود نہیں۔' },
        { status: 404 }
      );
    }

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 300);

    if (error || !data?.signedUrl) {
      console.error('Signed image URL error:', error);

      return NextResponse.json(
        { error: 'تصویر کا لنک نہیں بن سکا۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      url: data.signedUrl,
      expiresIn: 300,
    });
  } catch (error) {
    console.error('Chat attachment GET error:', error);

    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
