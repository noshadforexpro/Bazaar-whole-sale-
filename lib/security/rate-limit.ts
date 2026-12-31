
import { NextResponse } from 'next/server';
import type { createClient } from '@/lib/supabase/server';

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type RateLimitBucket =
  | 'chat_message'
  | 'chat_image'
  | 'support_message'
  | 'conversation_create'
  | 'ocr_test'
  | 'chat_read'
  | 'chat_unread'
  | 'offer_action'
  | 'admin_notifications';

export async function enforceRateLimit(
  supabase: SupabaseClient,
  bucket: RateLimitBucket
) {
  const { data, error } = await supabase.rpc(
    'consume_api_rate_limit',
    { p_bucket: bucket }
  );

  // Rate Limit سسٹم میں خرابی ہو تو درخواست آگے نہ جانے دیں
  if (error) {
    console.error('API Rate Limit error:', error);

    return NextResponse.json(
      { error: 'حفاظتی نظام عارضی طور پر دستیاب نہیں۔ دوبارہ کوشش کریں۔' },
      { status: 503 }
    );
  }

  const result = Array.isArray(data) ? data[0] : data;

  if (!result || typeof result.allowed !== 'boolean') {
    return NextResponse.json(
      { error: 'حفاظتی تصدیق مکمل نہیں ہو سکی۔' },
      { status: 503 }
    );
  }

  if (!result.allowed) {
    const retryAfter = Math.max(
      1,
      Number(result.retry_after_seconds) || 1
    );

    return NextResponse.json(
      {
        error: 'آپ نے بہت زیادہ درخواستیں بھیجی ہیں۔ کچھ دیر بعد دوبارہ کوشش کریں۔',
        retryAfterSeconds: retryAfter,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return null;
}
