import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function SellerProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'seller') redirect('/dashboard');

  const { data: seller, error: sellerError } = await supabase
    .from('seller_profiles')
    .select('business_name, verification_status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (sellerError) {
    return <main className="wrap" dir="rtl" style={{ padding: 30 }}>
      <h2>سیلر کی معلومات لوڈ نہیں ہو سکیں</h2>
      <p>{sellerError.message}</p>
    </main>;
  }

  if (!seller) redirect('/dashboard');

  const verified = seller.verification_status === 'verified';

  const { data: products, error: productsError } = verified
    ? await supabase
        .from('products')
        .select('id, name, price_paisa, stock_qty, status, city, created_at')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false })
    : { data: [], error: null };

  const money = (paisa: number) =>
    new Intl.NumberFormat('ur-PK').format(paisa / 100);

  return (
    <main className="wrap" dir="rtl" style={{ padding: '30px 0 60px' }}>
      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 16,
        padding: 22
      }}>
        <h1 style={{ fontSize: 26, fontWeight: 'bold' }}>
          میری مصنوعات
        </h1>

        <p style={{ color: 'var(--muted)' }}>
          کاروبار: {seller.business_name}
        </p>

        <p style={{ marginTop: 12 }}>
          ویریفکیشن اسٹیٹس:
          <strong style={{ marginRight: 8 }}>
            {verified ? 'ویریفائیڈ' : seller.verification_status}
          </strong>
        </p>

        {params.error && (
          <p role="alert" style={{ color: '#b91c1c', padding: 10 }}>
            {params.error}
          </p>
        )}

        {params.message && (
          <p style={{ color: '#15803d', padding: 10 }}>
            {params.message}
          </p>
        )}

        {!verified ? (
          <div style={{
            background: '#fff7e6',
            padding: 16,
            borderRadius: 10,
            marginTop: 20
          }}>
            <p>آپ کی مصنوعات شامل کرنے کی سہولت ویریفکیشن مکمل ہونے کے بعد دستیاب ہوگی۔</p>
            <Link href="/seller/documents">ویریفکیشن دستاویزات دیکھیں</Link>
          </div>
        ) : (
          <>
            <div style={{ margin: '22px 0' }}>
              <Link
                href="/seller/products/new"
                className="primary"
              >
                + نئی پروڈکٹ شامل کریں
              </Link>
            </div>

            {productsError ? (
              <p style={{ color: '#b91c1c' }}>
                مصنوعات لوڈ نہیں ہو سکیں: {productsError.message}
              </p>
            ) : !products || products.length === 0 ? (
              <p style={{ padding: 16, background: '#f5f5f5', borderRadius: 10 }}>
                ابھی آپ نے کوئی پروڈکٹ شامل نہیں کی۔
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'right'
                }}>
                  <thead>
                    <tr>
                      <th style={{ padding: 10 }}>پروڈکٹ</th>
                      <th style={{ padding: 10 }}>قیمت</th>
                      <th style={{ padding: 10 }}>اسٹاک</th>
                      <th style={{ padding: 10 }}>اسٹیٹس</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id}>
                        <td style={{ padding: 10 }}>{product.name}</td>
                        <td style={{ padding: 10 }}>
                          Rs. {money(product.price_paisa)}
                        </td>
                        <td style={{ padding: 10 }}>{product.stock_qty}</td>
                        <td style={{ padding: 10 }}>{product.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <div style={{ marginTop: 25 }}>
          <Link href="/dashboard">واپس ڈیش بورڈ پر جائیں</Link>
        </div>
      </section>
    </main>
  );
}
