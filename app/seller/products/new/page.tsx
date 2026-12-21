import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createProductAction } from '../actions';

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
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

  const { data: seller } = await supabase
    .from('seller_profiles')
    .select('business_name, verification_status, city')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!seller) redirect('/dashboard');

  if (seller.verification_status !== 'verified') {
    return (
      <main className="wrap" dir="rtl" style={{ padding: 30 }}>
        <h1>نئی پروڈکٹ شامل کریں</h1>
        <p>پروڈکٹ شامل کرنے کے لیے سیلر ویریفکیشن ضروری ہے۔</p>
        <Link href="/seller/documents">ویریفکیشن دستاویزات</Link>
      </main>
    );
  }

  const { data: categories, error: categoryError } = await supabase
    .from('categories')
    .select('id, name')
    .eq('is_active', true)
    .order('name');

  return (
    <main className="wrap" dir="rtl" style={{ padding: '30px 0 60px' }}>
      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 16,
        padding: 24,
        maxWidth: 750,
        margin: 'auto'
      }}>
        <h1 style={{ fontSize: 27, fontWeight: 'bold' }}>
          نئی پروڈکٹ شامل کریں
        </h1>

        <p style={{ color: 'var(--muted)' }}>
          کاروبار: {seller.business_name}
        </p>

        {params.error && (
          <p role="alert" style={{
            background: '#fff0ed',
            color: '#b91c1c',
            padding: 12,
            borderRadius: 8
          }}>
            {params.error}
          </p>
        )}

        {categoryError && (
          <p style={{ color: '#b91c1c' }}>
            کیٹیگریز لوڈ نہیں ہو سکیں: {categoryError.message}
          </p>
        )}

        {!categoryError && (!categories || categories.length === 0) && (
          <p>فی الحال کوئی فعال کیٹیگری موجود نہیں ہے۔</p>
        )}

        <form action={createProductAction}>
          <div style={{ display: 'grid', gap: 16, marginTop: 22 }}>

            <label>
              پروڈکٹ کا نام *
              <input
                name="name"
                required
                maxLength={160}
                placeholder="مثلاً کاٹن شرٹ"
                style={inputStyle}
              />
            </label>

            <label>
              پروڈکٹ کی کیٹیگری *
              <select
                name="category_id"
                required
                style={inputStyle}
                defaultValue=""
              >
                <option value="" disabled>کیٹیگری منتخب کریں</option>
                {categories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              پروڈکٹ کی تفصیل
              <textarea
                name="description"
                rows={4}
                placeholder="پروڈکٹ کے بارے میں تفصیل لکھیں"
                style={inputStyle}
              />
            </label>

            <label>
              SKU نمبر (اختیاری)
              <input
                name="sku"
                maxLength={100}
                placeholder="مثلاً SHIRT-001"
                style={inputStyle}
              />
            </label>

            <label>
              فروخت کی اکائی *
              <select name="unit" defaultValue="piece" style={inputStyle}>
                <option value="piece">عدد (Piece)</option>
                <option value="dozen">درجن (Dozen)</option>
                <option value="kg">کلوگرام (KG)</option>
                <option value="gram">گرام (Gram)</option>
                <option value="meter">میٹر (Meter)</option>
                <option value="liter">لیٹر (Liter)</option>
                <option value="pack">پیک (Pack)</option>
                <option value="carton">کارٹن (Carton)</option>
                <option value="bag">بوری (Bag)</option>
              </select>
            </label>

            <label>
             فیکٹری کی اصل فی اکائی قیمت (روپے) *
              <p style={{
  background: '#eef7ff',
  padding: 12,
  borderRadius: 8,
  lineHeight: 1.8
}}>
  فیکٹری یا ہول سیلر کی اصل قیمت درج کریں۔
  بازار اس قیمت پر خودکار طور پر 10% سروس مارجن شامل کرے گا۔
  آپ اس میں اپنا مارجن شامل نہ کریں۔
</p>
              <input
                name="price_rupees"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="مثلاً 1500"
                style={inputStyle}
              />
            </label>

            <label>
              کم از کم آرڈر کی مقدار *
              <input
                name="min_order_qty"
                type="number"
                min="1"
                step="1"
                defaultValue="1"
                required
                style={inputStyle}
              />
            </label>

            <label>
              دستیاب اسٹاک *
              <input
                name="stock_qty"
                type="number"
                min="0"
                step="1"
                defaultValue="0"
                required
                style={inputStyle}
              />
            </label>

            <label>
              شہر *
              <input
                name="city"
                required
                defaultValue={seller.city || ''}
                placeholder="مثلاً کراچی"
                style={inputStyle}
              />
            </label>

            <div>
              <label style={{ fontWeight: 'bold' }}>
                پروڈکٹ کی تصاویر لازمی شامل کریں *
              </label>

              <input
                type="file"
                name="images"
                accept="image/jpeg,image/png,image/webp"
                multiple
                required
                style={{
                  ...inputStyle,
                  padding: 14,
                }}
              />

              <p style={{
                color: 'var(--muted)',
                fontSize: 13,
                lineHeight: 1.8,
                marginTop: 7
              }}>
                کم از کم 1 اور زیادہ سے زیادہ 5 تصاویر منتخب کریں۔
                JPG، PNG یا WebP فارمیٹ قابل قبول ہے۔
                ہر تصویر کا سائز 5 MB سے زیادہ نہ ہو۔
              </p>
            </div>

            <p style={{
              background: '#fff7e6',
              padding: 12,
              borderRadius: 8,
              lineHeight: 1.8
            }}>
              نوٹ: نئی پروڈکٹ پہلے مسودے (Draft) میں محفوظ ہوگی۔
              عوامی کیٹلاگ میں ظاہر کرنے کا مرحلہ بعد میں مکمل کریں گے۔
            </p>

            <button
              type="submit"
              className="primary"
              disabled={!categories || categories.length === 0}
              style={{ padding: 14, cursor: 'pointer' }}
            >
              پروڈکٹ اور تصاویر محفوظ کریں
            </button>

            <Link href="/seller/products">
              واپس میری مصنوعات پر جائیں
            </Link>

          </div>
        </form>
      </section>
    </main>
  );
}

const inputStyle = {
  display: 'block',
  width: '100%',
  marginTop: 7,
  padding: 12,
  border: '1px solid var(--line)',
  borderRadius: 8,
  background: '#fff',
  fontSize: 16,
};
