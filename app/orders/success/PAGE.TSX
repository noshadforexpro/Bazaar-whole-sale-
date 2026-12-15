import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const money = (paisa: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(paisa / 100);

const statusLabels: Record<string, string> = {
  pending_payment: 'ادائیگی کا انتظار',
  paid: 'ادائیگی موصول ہوگئی',
  confirmed: 'سیلر نے آرڈر منظور کر لیا',
  processing: 'آرڈر تیار ہو رہا ہے',
  shipped: 'آرڈر روانہ کر دیا گیا',
  delivered: 'آرڈر پہنچا دیا گیا',
  cancelled: 'آرڈر منسوخ ہوگیا',
  disputed: 'آرڈر پر تنازع',
  refunded: 'رقم واپس کردی گئی',
};

export default async function MyOrdersPage() {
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
      buyer_commission_paisa,
      total_paisa,
      shipping_city,
      created_at
    `)
    .eq('buyer_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{ maxWidth: 800, margin: '40px auto', padding: 20 }}>
        <h1>میرے آرڈرز</h1>
        <p>آرڈرز لوڈ نہیں ہو سکے: {error.message}</p>
      </main>
    );
  }

  const orderIds = (orders || []).map(order => order.id);

  const { data: items, error: itemsError } =
    orderIds.length > 0
      ? await supabase
          .from('order_items')
          .select('order_id, product_name_snapshot, quantity, unit_price_paisa, line_total_paisa')
          .in('order_id', orderIds)
      : { data: [], error: null };

  const itemsByOrder = new Map<string, typeof items>();

  for (const item of items || []) {
    const existing = itemsByOrder.get(item.order_id) || [];
    itemsByOrder.set(item.order_id, [...existing, item]);
  }

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 850,
        margin: '35px auto',
        padding: 20,
      }}
    >
      <h1>میرے آرڈرز</h1>
      <p style={{ color: '#666' }}>
        یہاں آپ اپنے تمام محفوظ شدہ آرڈرز اور ان کی موجودہ حالت دیکھ سکتے ہیں۔
      </p>

      {itemsError && (
        <p style={{ color: 'red' }}>
          پروڈکٹ کی تفصیلات لوڈ نہیں ہو سکیں: {itemsError.message}
        </p>
      )}

      {(!orders || orders.length === 0) ? (
        <section style={{
          padding: 25,
          marginTop: 20,
          background: '#f5f5f5',
          borderRadius: 12,
          textAlign: 'center',
        }}>
          <h2>ابھی کوئی آرڈر موجود نہیں</h2>
          <p>آپ کی خریداری کے آرڈرز یہاں نظر آئیں گے۔</p>
          <Link href="/" className="primary">
            مصنوعات دیکھیں
          </Link>
        </section>
      ) : (
        <div style={{
          display: 'grid',
          gap: 18,
          marginTop: 25,
        }}>
          {orders.map(order => (
            <section
              key={order.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: 12,
                padding: 18,
                background: 'white',
              }}
            >
              <h2 style={{ fontSize: 19 }}>
                آرڈر نمبر: {order.order_number}
              </h2>

              <p>
                <strong>حالت:</strong>{' '}
                {statusLabels[order.status] || order.status}
              </p>

              <p>
                <strong>شہر:</strong> {order.shipping_city}
              </p>

              <p>
                <strong>تاریخ:</strong>{' '}
                {new Date(order.created_at).toLocaleDateString('en-PK')}
              </p>

              <hr />

              <h3>پروڈکٹ کی تفصیلات</h3>

              {(itemsByOrder.get(order.id) || []).map((item, index) => (
                <div key={index} style={{
                  padding: '10px 0',
                  borderBottom: '1px solid #eee',
                }}>
                  <strong>{item.product_name_snapshot}</strong>
                  <p>
                    مقدار: {item.quantity}
                  </p>
                  <p>
                    فی یونٹ قیمت: {money(Number(item.unit_price_paisa))}
                  </p>
                  <p>
                    کل قیمت: {money(Number(item.line_total_paisa))}
                  </p>
                </div>
              ))}

              <hr />

              <p>
                پروڈکٹ کی کل قیمت: {money(Number(order.subtotal_paisa))}
              </p>

              <p>
                خریدار کا 2.5% کمیشن: {money(Number(order.buyer_commission_paisa))}
              </p>

              <h3 style={{ color: '#087443' }}>
                کل قابلِ ادائیگی: {money(Number(order.total_paisa))}
              </h3>

              <p style={{ color: '#777', fontSize: 13 }}>
                ڈیلیوری چارجز کی تصدیق سیلر سے ہونا باقی ہے۔
              </p>
            </section>
          ))}
        </div>
      )}

      <p style={{ marginTop: 25 }}>
        <Link href="/dashboard" className="outline">
          ڈیش بورڈ پر واپس جائیں
        </Link>
      </p>
    </main>
  );
}
