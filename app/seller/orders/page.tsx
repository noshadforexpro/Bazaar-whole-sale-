import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const money = (paisa: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(Number(paisa || 0) / 100);

const statusLabels: Record<string, string> = {
  pending_payment: 'ڈیلیوری چارجز درج کرنے کا انتظار',
  awaiting_delivery_quote: 'ڈیلیوری چارجز کا انتظار',
  awaiting_buyer_approval: 'خریدار کی منظوری کا انتظار',
  buyer_rejected: 'خریدار نے ڈیلیوری رقم مسترد کی',
  confirmed: 'آرڈر کنفرم ہوگیا',
  processing: 'آرڈر تیار ہو رہا ہے',
  shipped: 'آرڈر روانہ کردیا گیا',
  delivered: 'آرڈر پہنچا دیا گیا',
  cancelled: 'آرڈر منسوخ ہوگیا',
  disputed: 'آرڈر پر تنازع',
  refunded: 'رقم واپس کردی گئی',
};

async function setDeliveryChargesAction(formData: FormData) {
  'use server';

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const orderId = String(formData.get('order_id') || '');
  const shippingRupees = Number(formData.get('shipping_rupees'));

  if (
    !orderId ||
    !Number.isFinite(shippingRupees) ||
    shippingRupees < 0 ||
    !Number.isSafeInteger(Math.round(shippingRupees * 100))
  ) {
    redirect('/seller/orders?error=invalid');
  }

  const shippingPaisa = Math.round(shippingRupees * 100);

  const { error } = await supabase.rpc(
    'set_order_delivery_charges',
    {
      p_order_id: orderId,
      p_shipping_paisa: shippingPaisa,
    }
  );

  if (error) {
    redirect(
      `/seller/orders?error=${encodeURIComponent(error.message)}`
    );
  }

  redirect('/seller/orders?success=delivery_saved');
}

export default async function SellerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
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
    .select('verification_status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (seller?.verification_status !== 'verified') {
    redirect('/dashboard');
  }

  const { data: orders, error } = await supabase
    .from('orders')
    .select(`
      id,
      order_number,
      status,
      subtotal_paisa,
      base_subtotal_paisa,
      service_margin_paisa,
      buyer_commission_paisa,
      shipping_paisa,
      total_paisa,
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city,
      buyer_note,
      created_at
    `)
    .eq('seller_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{ maxWidth: 850, margin: '30px auto', padding: 20 }}>
        <h2>آرڈرز لوڈ نہیں ہو سکے</h2>
        <p>{error.message}</p>
        <Link href="/dashboard">ڈیش بورڈ پر واپس جائیں</Link>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 850,
        margin: '30px auto',
        padding: 20,
      }}
    >
      <h1>میرے آرڈرز</h1>

      <p>یہاں آپ اپنے تمام موصول ہونے والے آرڈرز دیکھ سکتے ہیں۔</p>

      {params.success === 'delivery_saved' && (
        <p style={{
          background: '#e8f7ed',
          color: '#087443',
          padding: 14,
          borderRadius: 8
        }}>
          ڈیلیوری چارجز کامیابی سے محفوظ ہوگئے۔ اب خریدار کی منظوری کا انتظار ہے۔
        </p>
      )}

      {params.error && (
        <p style={{
          background: '#fff0f0',
          color: '#b42318',
          padding: 14,
          borderRadius: 8
        }}>
          خرابی: {params.error}
        </p>
      )}

      {!orders || orders.length === 0 ? (
        <div style={{
          background: '#f5f5f5',
          padding: 22,
          borderRadius: 10
        }}>
          <p>ابھی آپ کو کوئی آرڈر موصول نہیں ہوا۔</p>
        </div>
      ) : (
        orders.map(order => {
          const canSetDelivery = [
            'pending_payment',
            'awaiting_delivery_quote',
            'buyer_rejected',
          ].includes(order.status);

          const isNewPricing =
            Number(order.base_subtotal_paisa || 0) > 0;

          const factoryPrice = isNewPricing
            ? Number(order.base_subtotal_paisa)
            : Number(order.subtotal_paisa);

          const serviceMargin = isNewPricing
            ? Number(order.service_margin_paisa || 0)
            : 0;

          const oldBuyerCommission = isNewPricing
            ? 0
            : Number(order.buyer_commission_paisa || 0);

          return (
            <section
              key={order.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: 12,
                padding: 20,
                marginTop: 20,
              }}
            >
              <h3>آرڈر نمبر: {order.order_number}</h3>

              <p>
                اسٹیٹس:{' '}
                <strong>
                  {statusLabels[order.status] || order.status}
                </strong>
              </p>

              <hr />

              <h3>خریدار کی معلومات</h3>
              <p>نام: {order.shipping_name}</p>
              <p>فون: {order.shipping_phone}</p>
              <p>شہر: {order.shipping_city}</p>
              <p>پتہ: {order.shipping_address}</p>

              {order.buyer_note && (
                <p>خریدار کا نوٹ: {order.buyer_note}</p>
              )}

              <hr />

              <h3>آرڈر کی قیمت</h3>

              <p>
                فیکٹری کی اصل قیمت: {money(factoryPrice)}
              </p>

              {isNewPricing ? (
                <>
                  <p>
                    بازار کا 10% سروس مارجن: {money(serviceMargin)}
                  </p>

                  <p>
                    خریدار کے لیے پروڈکٹ کی قیمت (مارجن سمیت):{' '}
                    <strong>{money(order.subtotal_paisa)}</strong>
                  </p>
                </>
              ) : (
                <>
                  {oldBuyerCommission > 0 && (
                    <p>
                      پرانے آرڈر کا خریدار کمیشن:{' '}
                      {money(oldBuyerCommission)}
                    </p>
                  )}
                </>
              )}

              {canSetDelivery ? (
                <form
                  action={setDeliveryChargesAction}
                  style={{
                    background: '#f3f8f4',
                    padding: 16,
                    borderRadius: 10,
                    marginTop: 18,
                  }}
                >
                  <input
                    type="hidden"
                    name="order_id"
                    value={order.id}
                  />

                  <label
                    htmlFor={`shipping-${order.id}`}
                    style={{ display: 'block', marginBottom: 8 }}
                  >
                    ڈیلیوری چارجز (روپے)
                  </label>

                  <input
                    id={`shipping-${order.id}`}
                    type="number"
                    name="shipping_rupees"
                    min="0"
                    step="0.01"
                    defaultValue={Number(order.shipping_paisa || 0) / 100}
                    required
                    style={{
                      width: '100%',
                      padding: 12,
                      border: '1px solid #ccc',
                      borderRadius: 8,
                      marginBottom: 12,
                    }}
                  />

                  <button
                    type="submit"
                    style={{
                      padding: '12px 20px',
                      background: '#087443',
                      color: 'white',
                      border: 0,
                      borderRadius: 8,
                      cursor: 'pointer',
                    }}
                  >
                    ڈیلیوری چارجز محفوظ کریں
                  </button>
                </form>
              ) : (
                <>
                  <p>ڈیلیوری چارجز: {money(order.shipping_paisa)}</p>
                  <p>
                    خریدار کے لیے کل رقم:{' '}
                    <strong>{money(order.total_paisa)}</strong>
                  </p>
                </>
              )}
            </section>
          );
        })
      )}

      <p style={{ marginTop: 25 }}>
        <Link href="/dashboard">ڈیش بورڈ پر واپس جائیں</Link>
      </p>
    </main>
  );
}
