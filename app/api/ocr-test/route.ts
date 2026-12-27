import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { containsPakistaniPhone } from '@/lib/ocr/chat-image-ocr';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    // صرف لاگ اِن صارف ٹیسٹ کر سکتا ہے
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('image');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'تصویر منتخب نہیں کی گئی۔' },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'تصویر 5MB سے بڑی نہیں ہونی چاہیے۔' },
        { status: 400 }
      );
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return NextResponse.json(
        { error: 'صرف JPG، PNG یا WebP تصویر قابلِ قبول ہے۔' },
        { status: 400 }
      );
    }

    const imageBuffer = Buffer.from(await file.arrayBuffer());

    const hasPhoneNumber = await containsPakistaniPhone(imageBuffer);

    return NextResponse.json({
      success: true,
      detected: hasPhoneNumber,
      message: hasPhoneNumber
        ? 'تصویر میں ممکنہ پاکستانی موبائل نمبر ملا ہے۔'
        : 'تصویر میں پاکستانی موبائل نمبر نہیں ملا۔',
    });
  } catch (error) {
    console.error('OCR test error:', error);

    return NextResponse.json(
      { error: 'OCR ٹیسٹ میں خرابی آئی ہے۔' },
      { status: 500 }
    );
  }
}
