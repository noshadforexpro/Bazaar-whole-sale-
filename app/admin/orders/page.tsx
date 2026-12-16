import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const money = (paisa: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(Number(paisa || 0) / 100);

const statusLabels: Record<string, string> = {
  pending_payment: 'سیلر کی کارروائی کا انتظار',
  awaiting_delivery_quote: 'ڈیلیوری چارجز کا انتظار',
  awaiting_buyer_approval: 'بائر کی منظوری کا انتظار',
  buyer_rejected: 'بائر نے ڈیلیوری مسترد کی',
  confirmed: 'آرڈر کنفرم',
  processing: 'آرڈر تیار ہو رہا ہے',
  shipped: 'آرڈر روانہ',
  delivered: 'آرڈر ڈیلیور',
  cancelled: 'منسوخ',
  disputed: 'تنازع',
  refunded: 'رقم واپس',
};

type OrderItem = {
  order_id: string;
  product_name_snapshot: string;
  quantity: number;
  unit_price_paisa: number;
  line_total_paisa: number;
};

export default async function AdminOrdersPage() {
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

  if (profile?.role !== 'admin') redirect('/dashboard');

  const admin = createAdminClient();

  const { data: orders, error } = await admin
    .from('orders')
    .select(`
      id,
      order_number,
      buyer_id,
      seller_id,
      status,
      subtotal_paisa,
      shipping_paisa,
      buyer_commission_paisa,
      seller_commission_paisa,
      total_paisa,
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city,
      created_at
    `)
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{ maxWidth: 900, margin: '30px auto', padding: 20 }}>
        <h1>آرڈرز لوڈ نہیں ہو سکے</h1>
        <p>{error.message}</p>
        <Link href="/admin">ایڈمن پینل پر واپس جائیں</Link>
      </main>
    );
  }

  const orderIds = (orders || []).map(order => order.id);

  let items: OrderItem[] = [];

  if (orderIds.length > 0) {
    const { data, error: itemsError } = await admin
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
        <main dir="rtl" style={{ maxWidth: 900, margin: '30px auto', padding: 20 }}>
          <h1>آرڈر کی مصنوعات لوڈ نہیں ہو سکیں</h1>
          <p>{itemsError.message}</p>
          <Link href="/admin">ایڈمن پینل پر واپس جائیں</Link>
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

  const totalOrders = orders?.length || 0;

  const totalCommission = (orders || []).reduce(
    (sum, order) =>
      sum +
      Number(order.buyer_commission_paisa || 0) +
      Number(order.seller_commission_paisa || 0),
    0
  );

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 950,
        margin: '30px auto',
        padding: 20,
      }}
    >
      <h1>آرڈرز مینجمنٹ</h1>

      <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
        تمام بائر اور سیلر آرڈرز اور ان کی مالی تفصیل یہاں دیکھی جا سکتی ہے۔
        یہ صفحہ صرف دیکھنے کے لیے ہے؛ آرڈر کی موجودہ حالت تبدیل نہیں کرتا۔
      </p>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          margin: '20px 0',
        }}
      >
        <div style={{ background: '#f3f8f4', padding: 18, borderRadius: 10 }}>
          <p>کل آرڈرز</p>
          <h2>{totalOrders}</h2>
        </div>

        <div style={{ background: '#f3f8f4', padding: 18, borderRadius: 10 }}>
          <p>کل سروس کمیشن</p>
          <h2>{money(totalCommission)}</h2>
          <small>بائر اور سیلر دونوں کا مجموعہ</small>
        </div>
      </section>

      {!orders?.length ? (
        <p>ابھی کوئی آرڈر موجود نہیں۔</p>
      ) : (
        orders.map(order => (
          <article
            key={order.id}
            style={{
              border: '1px solid var(--line)',
              borderRadius: 12,
              padding: 18,
              marginTop: 18,
            }}
          >
            <h2 style={{ fontSize: 19 }}>
              آرڈر نمبر: {order.order_number}
            </h2>

            <p>
              اسٹیٹس:{' '}
              <strong>
                {statusLabels[order.status] || order.status}
              </strong>
            </p>

            <p style={{ fontSize: 12, color: 'var(--muted)' }}>
              تاریخ: {new Date(order.created_at).toLocaleString('en-PK')}
            </p>

            <hr />

            <h3>اکاؤنٹ کی معلومات</h3>
            <p>بائر ID: {order.buyer_id}</p>
            <p>سیلر ID: {order.seller_id}</p>

            <hr />

            <h3>مصنوعات</h3>

            {(itemsByOrder[order.id] || []).map((item, index) => (
              <div key={index} style={{ marginBottom: 12 }}>
                <b>{item.product_name_snapshot}</b>
                <p>مقدار: {item.quantity}</p>
                <p>فی یونٹ قیمت: {money(item.unit_price_paisa)}</p>
                <p>کل قیمت: {money(item.line_total_paisa)}</p>
              </div>
            ))}

            <hr />

            <h3>ڈیلیوری کی معلومات</h3>
            <p>نام: {order.shipping_name}</p>
            <p>فون: {order.shipping_phone}</p>
            <p>شہر: {order.shipping_city}</p>
            <p>پتہ: {order.shipping_address}</p>

            <hr />

            <h3>مالی تفصیل</h3>
            <p>مصنوعات کی اصل قیمت: {money(order.subtotal_paisa)}</p>
            <p>بائر کا 2.5% کمیشن: {money(order.buyer_commission_paisa)}</p>
            <p>سیلر کا 2.5% کمیشن: {money(order.seller_commission_paisa)}</p>
            <p>ڈیلیوری چارجز: {money(order.shipping_paisa)}</p>

            <p>
              دونوں طرف کا مجموعی کمیشن:{' '}
              <b>
                {money(
                  Number(order.buyer_commission_paisa || 0) +
                  Number(order.seller_commission_paisa || 0)
                )}
              </b>
            </p>

            <h2 style={{ color: 'var(--green)' }}>
              بائر کی کل قابلِ ادائیگی رقم: {money(order.total_paisa)}
            </h2>
          </article>
        ))
      )}

      <p style={{ marginTop: 25 }}>
        <Link href="/admin">ایڈمن پینل پر واپس جائیں</Link>
      </p>
    </main>
  );
}
