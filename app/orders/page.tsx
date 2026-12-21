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
  pending_payment: 'سیلر کی کارروائی کا انتظار',
  awaiting_delivery_quote: 'ڈیلیوری چارجز کا انتظار',
  awaiting_buyer_approval: 'آپ کی منظوری کا انتظار',
  buyer_rejected: 'آپ نے ڈیلیوری رقم مسترد کی',
  confirmed: 'آرڈر کنفرم ہوگیا',
  processing: 'آرڈر تیار ہو رہا ہے',
  shipped: 'آرڈر روانہ کردیا گیا',
  delivered: 'آرڈر پہنچا دیا گیا',
  cancelled: 'آرڈر منسوخ ہوگیا',
  disputed: 'آرڈر پر تنازع',
  refunded: 'رقم واپس کردی گئی',
};

type OrderItem = {
  order_id: string;
  product_name_snapshot: string;
  quantity: number;
  unit_price_paisa: number;
  line_total_paisa: number;
};

async function respondToDeliveryAction(formData: FormData) {
  'use server';

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const orderId = String(formData.get('order_id') || '');
  const accept = String(formData.get('accept')) === 'true';

  if (!orderId) {
    redirect('/orders?error=invalid_order');
  }

  const { error } = await supabase.rpc(
    'respond_to_delivery_quote',
    {
      p_order_id: orderId,
      p_accept: accept,
    }
  );

  if (error) {
    redirect(`/orders?error=${encodeURIComponent(error.message)}`);
  }

  redirect(
    accept
      ? '/orders?success=accepted'
      : '/orders?success=rejected'
  );
}

export default async function MyOrdersPage({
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
      shipping_city,
      created_at
    `)
    .eq('buyer_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{ padding: 30 }}>
        <h2>آرڈرز لوڈ نہیں ہو سکے</h2>
        <p>{error.message}</p>
        <Link href="/dashboard">ڈیش بورڈ پر واپس جائیں</Link>
      </main>
    );
  }

  const orderIds = (orders || []).map(order => order.id);

  let items: OrderItem[] = [];

  if (orderIds.length > 0) {
    const { data, error: itemsError } = await supabase
      .from('order_items')
      .select(`
        order_id,
        product_name_snapshot,
        quantity,
        unit_price_paisa,
        line_total_paisa
      `)
      .in('order_id', orderIds);

    if (itemsError) {
      return (
        <main dir="rtl" style={{ padding: 30 }}>
          <h2>آرڈر کی مصنوعات لوڈ نہیں ہو سکیں</h2>
          <p>{itemsError.message}</p>
          <Link href="/dashboard">ڈیش بورڈ پر واپس جائیں</Link>
        </main>
      );
    }

    items = (data || []) as OrderItem[];
  }

  const itemsByOrder: Record<string, OrderItem[]> = {};

  for (const item of items) {
    if (!itemsByOrder[item.order_id]) {
      itemsByOrder[item.order_id] = [];
    }

    itemsByOrder[item.order_id].push(item);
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

      <p>اپنے آرڈرز اور مکمل ادائیگی کی تفصیل یہاں دیکھیں۔</p>

      {params.success === 'accepted' && (
        <p style={{
          background: '#e8f7ed',
          color: '#087443',
          padding: 14,
          borderRadius: 8
        }}>
          آپ نے آرڈر قبول کر لیا ہے۔ آرڈر کنفرم ہوگیا ہے۔
        </p>
      )}

      {params.success === 'rejected' && (
        <p style={{
          background: '#fff4e5',
          padding: 14,
          borderRadius: 8
        }}>
          آپ نے ڈیلیوری چارجز مسترد کر دیے ہیں۔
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
          padding: 25,
          background: '#f5f5f5',
          borderRadius: 10
        }}>
          <p>آپ نے ابھی کوئی آرڈر نہیں دیا۔</p>
          <Link href="/">ہول سیل مصنوعات دیکھیں</Link>
        </div>
      ) : (
        orders.map(order => {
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
                حالت:{' '}
                <strong>
                  {statusLabels[order.status] || order.status}
                </strong>
              </p>

              <p>شہر: {order.shipping_city}</p>

              <hr />

              {(itemsByOrder[order.id] || []).map((item, index) => (
                <div key={index}>
                  <p>پروڈکٹ: {item.product_name_snapshot}</p>
                  <p>مقدار: {item.quantity}</p>
                  <p>فی یونٹ قیمت: {money(item.unit_price_paisa)}</p>
                  <p>کل پروڈکٹ قیمت: {money(item.line_total_paisa)}</p>
                </div>
              ))}

              <hr />

              <p>
                فیکٹری کی اصل قیمت: {money(factoryPrice)}
              </p>

              {isNewPricing && (
                <>
                  <p>
                    بازار کا 10% سروس مارجن: {money(serviceMargin)}
                  </p>

                  <p>
                    مارجن سمیت پروڈکٹ کی قیمت: {money(order.subtotal_paisa)}
                  </p>
                </>
              )}

              {!isNewPricing && oldBuyerCommission > 0 && (
                <p>
                  پرانے آرڈر کا خریدار کمیشن: {money(oldBuyerCommission)}
                </p>
              )}

              <p>
                ڈیلیوری چارجز: {money(order.shipping_paisa)}
              </p>

              <h2>
                کل قابلِ ادائیگی: {money(order.total_paisa)}
              </h2>

              {order.status === 'awaiting_buyer_approval' && (
                <div style={{
                  background: '#f3f8f4',
                  padding: 16,
                  borderRadius: 10,
                  marginTop: 18
                }}>
                  <h3>سیلر نے ڈیلیوری چارجز درج کر دیے ہیں۔</h3>

                  <p>
                    براہِ کرم مکمل رقم دیکھ کر اپنا فیصلہ کریں۔
                  </p>

                  <form
                    action={respondToDeliveryAction}
                    style={{ marginBottom: 12 }}
                  >
                    <input
                      type="hidden"
                      name="order_id"
                      value={order.id}
                    />

                    <input
                      type="hidden"
                      name="accept"
                      value="true"
                    />

                    <button
                      type="submit"
                      style={{
                        width: '100%',
                        padding: 14,
                        background: '#087443',
                        color: 'white',
                        border: 0,
                        borderRadius: 8,
                        cursor: 'pointer',
                      }}
                    >
                      مکمل رقم قبول کریں اور آرڈر کنفرم کریں
                    </button>
                  </form>

                  <form action={respondToDeliveryAction}>
                    <input
                      type="hidden"
                      name="order_id"
                      value={order.id}
                    />

                    <input
                      type="hidden"
                      name="accept"
                      value="false"
                    />

                    <button
                      type="submit"
                      style={{
                        width: '100%',
                        padding: 14,
                        background: '#b42318',
                        color: 'white',
                        border: 0,
                        borderRadius: 8,
                        cursor: 'pointer',
                      }}
                    >
                      ڈیلیوری چارجز مسترد کریں
                    </button>
                  </form>
                </div>
              )}

              {order.status === 'awaiting_delivery_quote' && (
                <p style={{ color: '#9a6700' }}>
                  سیلر ابھی ڈیلیوری چارجز درج کر رہا ہے۔
                </p>
              )}

              {order.status === 'pending_payment' && (
                <p style={{ color: '#9a6700' }}>
                  سیلر کی جانب سے ڈیلیوری چارجز کا انتظار ہے۔
                </p>
              )}

              {order.status === 'buyer_rejected' && (
                <p style={{ color: '#b42318' }}>
                  آپ نے ڈیلیوری رقم قبول نہیں کی۔ سیلر سے رابطہ کریں۔
                </p>
              )}

              {order.status === 'confirmed' && (
                <p style={{ color: '#087443' }}>
                  آپ کی منظوری موصول ہوگئی ہے۔ آن لائن ادائیگی کا نظام ابھی شامل نہیں۔
                </p>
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
