import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { signOutAction } from '@/app/auth/actions';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const supabase = await createClient();

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError || !user) redirect('/login');

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from('profiles')
    .select('full_name,role,city')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <main className="wrap" style={{ padding: 40 }}>
        <h2>Profile Error</h2>
        <p>{profileError.message}</p>
        <p>Code: {profileError.code}</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="wrap" style={{ padding: 40 }}>
        <h2>Profile Not Found</h2>
        <p>آپ کا پروفائل نہیں ملا۔</p>
        <p>User ID: {user.id}</p>
      </main>
    );
  }

  const { data: seller, error: sellerError } =
    profile.role === 'seller'
      ? await supabase
          .from('seller_profiles')
          .select('business_name,verification_status,city')
          .eq('user_id', user.id)
          .maybeSingle()
      : { data: null, error: null };

  const isVerified =
    seller?.verification_status === 'verified';

  return (
    <main className="wrap" style={{ padding: '35px 0 70px' }}>
      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 18,
        padding: 24
      }}>
        <span className="eyebrow">صارف ڈیش بورڈ</span>

        <h1 style={{ fontSize: 28 }}>
          السلام علیکم، {profile.full_name || 'صارف'}!
        </h1>

        <p style={{ color: 'var(--muted)' }}>
          اکاؤنٹ: {profile.role === 'seller'
            ? 'سیلر'
            : profile.role === 'admin'
              ? 'ایڈمن'
              : 'بائر'}
          {' · '}
          شہر: {profile.city || 'درج نہیں'}
        </p>

        {error && (
          <p role="alert" style={{
            background: '#fff0ed',
            color: '#9a3020',
            padding: 12,
            borderRadius: 8
          }}>
            {error}
          </p>
        )}

        {profile.role === 'seller' && (
  <div style={{
    padding: 16,
    background: '#f3f8f4',
    borderRadius: 12,
    margin: '18px 0'
  }}>
    <b>{seller?.business_name || 'کاروباری پروفائل'}</b>

    <p>
      ویریفکیشن اسٹیٹس:{' '}
      <strong>
        {seller?.verification_status || 'زیرِ التوا'}
      </strong>
    </p>

    {sellerError && (
      <p>Seller Profile Error: {sellerError.message}</p>
    )}

    <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
      منظوری سے پہلے مصنوعات عوامی کیٹلاگ میں نظر نہیں آئیں گی۔
      ایڈمن ضرورت کے مطابق مزید دستاویزات مانگ سکتا ہے۔
    </p>

    <p>
      <Link className="primary" href="/seller/documents">
        ویریفکیشن دستاویزات جمع کریں
      </Link>
    </p>

    {isVerified && (
      <div style={{
        display: 'flex',
        gap: 12,
        flexWrap: 'wrap',
        marginTop: 16
      }}>
        <Link className="primary" href="/seller/products">
          میری مصنوعات
        </Link>

        <Link className="primary" href="/seller/orders">
          میرے آرڈرز
        </Link>
      </div>
    )}
  </div>
)}

     {profile.role === 'admin' && (
  <div style={{
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 20
  }}>
    <Link className="primary" href="/admin">
      ایڈمن ویریفکیشن پینل
    </Link>

    <Link className="primary" href="/admin/orders">
      آرڈرز مینجمنٹ
    </Link>
  </div>
)}

      {profile.role === 'buyer' && (
  <div style={{
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 20
  }}>
    <Link className="primary" href="/">
      ہول سیل مصنوعات دیکھیں
    </Link>

    <Link className="primary" href="/orders">
      میرے آرڈرز
    </Link>
  </div>
)} 

        <form action={signOutAction} style={{ marginTop: 20 }}>
          <button className="outline" type="submit">
            لاگ آؤٹ
          </button>
        </form>
      </section>
    </main>
  );
}
