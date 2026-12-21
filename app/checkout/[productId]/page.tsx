import { createClient } from '@/lib/supabase/server';
import { redirect, notFound } from 'next/navigation';
import { createOrderAction } from '../actions';

type Props = {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ error?: string }>;
};

const money = (paisa: number) =>
  new Intl.NumberFormat('ur-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(paisa / 100);

export default async function CheckoutPage({
  params,
  searchParams,
}: Props) {
  const { productId } = await params;
  const { error: formError } = await searchParams;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/signup');
  }

  const { data: product } = await supabase
    .from('products')
    .select('id, name, price_paisa, min_order_qty, unit, city, seller_id, status')
    .eq('id', productId)
    .eq('status', 'active')
    .maybeSingle();

  if (!product) {
    notFound();
  }

  const { data: seller } = await supabase
    .from('seller_profiles')
    .select('business_name, verification_status')
    .eq('user_id', product.seller_id)
    .maybeSingle();

  if (seller?.verification_status !== 'verified') {
    notFound();
  }

  const { data: image } = await supabase
    .from('product_images')
    .select('storage_path')
    .eq('product_id', product.id)
    .order('sort_order')
    .limit(1)
    .maybeSingle();

  const imageUrl = image
    ? supabase.storage
        .from('product-images')
        .getPublicUrl(image.storage_path).data.publicUrl
    : null;

  const factoryUnitPrice = Number(product.price_paisa);
  const serviceMarginUnitPrice = Math.round(factoryUnitPrice * 0.10);
  const customerUnitPrice = factoryUnitPrice + serviceMarginUnitPrice;

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 650,
        margin: '30px auto',
        padding: 20,
      }}
    >
      <h1>آرڈر مکمل کریں</h1>

      {formError && (
        <p style={{ color: 'red', background: '#fff0f0', padding: 12 }}>
          آرڈر مکمل نہیں ہو سکا: {formError}
        </p>
      )}

      <section
        style={{
          border: '1px solid #ddd',
          borderRadius: 12,
          padding: 16,
          marginBottom: 24,
        }}
      >
        {imageUrl && (
          <img
            src={imageUrl}
            alt={product.name}
            style={{
              width: '100%',
              maxHeight: 220,
              objectFit: 'contain',
              marginBottom: 12,
            }}
          />
        )}

        <h2>{product.name}</h2>
        <p>سیلر: {seller.business_name || 'تصدیق شدہ سیلر'}</p>
        <p>شہر: {product.city || 'درج نہیں'}</p>

        <hr />

        <h3>قیمت کی تفصیل</h3>

        <p>
          فیکٹری کی اصل فی اکائی قیمت:{' '}
          {money(factoryUnitPrice)}
        </p>

        <p>
          بازار کا 10% سروس مارجن فی اکائی:{' '}
          {money(serviceMarginUnitPrice)}
        </p>

        <p>
          <strong>
            خریدار کے لیے فی اکائی قیمت (مارجن سمیت):{' '}
            {money(customerUnitPrice)}
          </strong>
        </p>

        <p>کم از کم آرڈر: {product.min_order_qty} {product.unit}</p>

        <small style={{ color: '#555' }}>
          بازار کا سروس مارجن فیکٹری کی اصل قیمت پر 10% ہے۔
          اس میں نمائندوں اور بازار کا طے شدہ حصہ شامل ہے۔
        </small>
      </section>

      <form action={createOrderAction}>
        <input
          type="hidden"
          name="product_id"
          value={product.id}
        />

        <h3>آرڈر کی مقدار</h3>
        <input
          type="number"
          name="quantity"
          min={product.min_order_qty}
          defaultValue={product.min_order_qty}
          required
          style={fieldStyle}
        />

        <h3>ڈیلیوری کی معلومات</h3>

        <label>خریدار کا مکمل نام</label>
        <input
          name="shipping_name"
          required
          maxLength={150}
          style={fieldStyle}
        />

        <label>موبائل نمبر</label>
        <input
          name="shipping_phone"
          type="tel"
          required
          maxLength={30}
          style={fieldStyle}
        />

        <label>شہر</label>
        <input
          name="shipping_city"
          required
          maxLength={100}
          style={fieldStyle}
        />

        <label>مکمل ڈیلیوری پتہ</label>
        <textarea
          name="shipping_address"
          required
          maxLength={1000}
          rows={4}
          style={fieldStyle}
        />

        <label>اضافی ہدایات (اختیاری)</label>
        <textarea
          name="buyer_note"
          maxLength={1000}
          rows={3}
          style={fieldStyle}
        />

        <section
          style={{
            background: '#f5f5f5',
            padding: 14,
            borderRadius: 10,
            marginTop: 20,
          }}
        >
          <p>
            پروڈکٹ کی قیمت میں بازار کا 10% سروس مارجن شامل ہے۔
          </p>
          <p>
            ڈیلیوری چارجز: سیلر سے تصدیق ہونا باقی ہے۔
          </p>
          <small>
            حتمی پروڈکٹ قیمت، سروس مارجن اور کل رقم سرور خود حساب کرے گا۔
            ڈیلیوری چارجز الگ شامل ہوں گے۔
          </small>
        </section>

        <button
          type="submit"
          style={{
            width: '100%',
            padding: 15,
            marginTop: 20,
            background: '#087443',
            color: 'white',
            border: 0,
            borderRadius: 8,
            fontSize: 17,
            cursor: 'pointer',
          }}
        >
          آرڈر جمع کریں
        </button>
      </form>
    </main>
  );
}

const fieldStyle = {
  display: 'block',
  width: '100%',
  padding: 12,
  margin: '8px 0 18px',
  border: '1px solid #ccc',
  borderRadius: 7,
  fontSize: 16,
  boxSizing: 'border-box' as const,
};
