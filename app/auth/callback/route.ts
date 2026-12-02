import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  const safeNext =
    next.startsWith('/') && !next.startsWith('//')
      ? next
      : '/dashboard';

  if (code) {
    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(safeNext, origin));
    }
  }

  return NextResponse.redirect(
    new URL(
      `/login?error=${encodeURIComponent(
        'ای میل کی تصدیق یا پاس ورڈ ری سیٹ مکمل نہیں ہو سکا۔ دوبارہ کوشش کریں۔'
      )}`,
      origin
    )
  );
}
