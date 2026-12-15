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

type OrderItem = {
  order_id: string;
  product_name_snapshot: string;
  quantity: number;
  unit_price_paisa: number;
  line_total_paisa: number;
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

      <p>آپ کے تمام آرڈرز کی تفصیل یہاں موجود ہے۔</p>

      {!orders || orders.length === 0 ? (
        <div style={{ padding: 25, background: '#f5f5f5' }}>
          <p>آپ نے ابھی کوئی آرڈر نہیں دیا۔</p>
          <Link href="/">ہول سیل مصنوعات دیکھیں</Link>
        </div>
      ) : (
        orders.map(order => (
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
                <p>کل قیمت: {money(item.line_total_paisa)}</p>
              </div>
            ))}

            <hr />

            <p>
              مصنوعات کی قیمت: {money(order.subtotal_paisa)}
            </p>

            <p>
              خریدار کی سروس فیس: {money(order.buyer_commission_paisa)}
            </p>

            <h3>
              کل قابلِ ادائیگی: {money(order.total_paisa)}
            </h3>

            <p style={{ color: '#777' }}>
              ڈیلیوری چارجز کی تصدیق بعد میں ہوگی۔
            </p>
          </section>
        ))
      )}

      <p style={{ marginTop: 25 }}>
        <Link href="/dashboard">ڈیش بورڈ پر واپس جائیں</Link>
      </p>
    </main>
  );
}
