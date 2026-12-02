import Link from 'next/link';
import { resetPasswordAction } from '@/app/auth/actions';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  return (
    <main className="wrap" style={{ maxWidth: 520, padding: '45px 0 70px' }}>
      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 18,
        padding: 26
      }}>
        <h1>پاس ورڈ بھول گئے؟</h1>
        <p>اپنی ای میل درج کریں۔ ہم آپ کو پاس ورڈ تبدیل کرنے کا لنک بھیجیں گے۔</p>

        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}

        <form action={resetPasswordAction} style={{ display: 'grid', gap: 14 }}>
          <label>
            ای میل
            <input name="email" type="email" required dir="ltr" />
          </label>
          <button className="primary" type="submit">
            Reset Link بھیجیں
          </button>
        </form>

        <p style={{ marginTop: 18 }}>
          <Link href="/login">واپس لاگ اِن پر جائیں</Link>
        </p>
      </section>
    </main>
  );
}
