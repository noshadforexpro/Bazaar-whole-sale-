import Link from 'next/link';
import { updatePasswordAction } from '@/app/auth/actions';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="wrap" style={{ maxWidth: 520, padding: '45px 0 70px' }}>
      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 18,
        padding: 26
      }}>
        <h1>نیا پاس ورڈ بنائیں</h1>
        <p>اپنے اکاؤنٹ کے لیے نیا پاس ورڈ درج کریں۔</p>

        {error && <p role="alert">{error}</p>}

        <form action={updatePasswordAction} style={{ display: 'grid', gap: 14 }}>
          <label>
            نیا پاس ورڈ
            <input
              name="password"
              type="password"
              minLength={8}
              required
              dir="ltr"
            />
          </label>

          <label>
            پاس ورڈ دوبارہ درج کریں
            <input
              name="confirm_password"
              type="password"
              minLength={8}
              required
              dir="ltr"
            />
          </label>

          <button className="primary" type="submit">
            نیا پاس ورڈ محفوظ کریں
          </button>
        </form>

        <p style={{ marginTop: 18 }}>
          <Link href="/login">لاگ اِن صفحے پر واپس جائیں</Link>
        </p>
      </section>
    </main>
  );
}
