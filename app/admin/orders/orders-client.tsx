'use client';

import { useMemo, useState } from 'react';

type OrderItem = {
  order_id: string;
  product_name_snapshot: string;
  quantity: number;
  unit_price_paisa: number;
  factory_unit_price_paisa: number | null;
  line_total_paisa: number;
};

type AdminOrder = {
  id: string;
  order_number: string;
  buyer_id: string;
  seller_id: string;
  status: string;
  subtotal_paisa: number;
  base_subtotal_paisa: number;
  service_margin_paisa: number;
  buyer_rep_id: string | null;
  seller_rep_id: string | null;
  buyer_rep_commission_paisa: number;
  seller_rep_commission_paisa: number;
  admin_commission_paisa: number;
  shipping_paisa: number;
  buyer_commission_paisa: number;
  seller_commission_paisa: number;
  total_paisa: number;
  shipping_name: string | null;
  shipping_phone: string | null;
  shipping_address: string | null;
  shipping_city: string | null;
  created_at: string;
};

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

const money = (paisa: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(Number(paisa || 0) / 100);

export default function OrdersClient({
  orders,
  items,
}: {
  orders: AdminOrder[];
  items: OrderItem[];
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.order_number.toLowerCase().includes(term) ||
        order.buyer_id.toLowerCase().includes(term) ||
        order.seller_id.toLowerCase().includes(term) ||
        (order.shipping_name || '').toLowerCase().includes(term) ||
        (order.shipping_phone || '').toLowerCase().includes(term) ||
        (order.shipping_city || '').toLowerCase().includes(term);

      const matchesStatus =
        status === 'all' || order.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, status]);

  const totalCommission = orders.reduce((sum, order) => {
    const isNewPricing = Number(order.base_subtotal_paisa || 0) > 0;

    if (isNewPricing) {
      return sum + Number(order.service_margin_paisa || 0);
    }

    return (
      sum +
      Number(order.buyer_commission_paisa || 0) +
      Number(order.seller_commission_paisa || 0)
    );
  }, 0);

  const deliveredCount = orders.filter(
    (order) => order.status === 'delivered'
  ).length;

  const activeCount = orders.filter(
    (order) =>
      !['delivered', 'cancelled', 'refunded'].includes(order.status)
  ).length;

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
        maxWidth: 950,
        margin: '30px auto',
        padding: 20,
      }}
    >
      <h1>آرڈرز مینجمنٹ</h1>

      <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
        تمام بائر اور سیلر آرڈرز کی نگرانی، تلاش اور مالی تفصیل۔
        یہ صفحہ صرف دیکھنے کے لیے ہے۔
      </p>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 12,
          margin: '20px 0',
        }}
      >
        <div style={{ background: '#f3f8f4', padding: 16, borderRadius: 10 }}>
          <p>کل آرڈرز</p>
          <h2>{orders.length}</h2>
        </div>

        <div style={{ background: '#f3f8f4', padding: 16, borderRadius: 10 }}>
          <p>زیرِ کارروائی</p>
          <h2>{activeCount}</h2>
        </div>

        <div style={{ background: '#f3f8f4', padding: 16, borderRadius: 10 }}>
          <p>مکمل ڈیلیور</p>
          <h2>{deliveredCount}</h2>
        </div>

        <div style={{ background: '#f3f8f4', padding: 16, borderRadius: 10 }}>
          <p>ریکارڈ شدہ مجموعی سروس مارجن / کمیشن</p>
          <h2 style={{ fontSize: 19 }}>{money(totalCommission)}</h2>
          <small>یہ حساب شدہ رقم ہے، وصول شدہ رقم نہیں۔</small>
        </div>
      </section>

      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          margin: '22px 0',
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="آرڈر نمبر، نام، فون یا ID تلاش کریں"
          style={{
            width: '100%',
            padding: 13,
            border: '1px solid var(--line)',
            borderRadius: 9,
            fontSize: 15,
          }}
        />

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          style={{
            width: '100%',
            padding: 13,
            border: '1px solid var(--line)',
            borderRadius: 9,
            fontSize: 15,
            background: '#fff',
          }}
        >
          <option value="all">تمام آرڈرز</option>
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </section>

      <p style={{ color: 'var(--muted)' }}>
        دکھائے جانے والے آرڈرز: {filteredOrders.length}
      </p>

      {filteredOrders.length === 0 ? (
        <p>آپ کی تلاش کے مطابق کوئی آرڈر نہیں ملا۔</p>
      ) : (
        filteredOrders.map((order) => {
          const orderItems = itemsByOrder[order.id] || [];
          const isNewPricing =
            Number(order.base_subtotal_paisa || 0) > 0;

          const legacyCommission =
            Number(order.buyer_commission_paisa || 0) +
            Number(order.seller_commission_paisa || 0);

          return (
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

              {orderItems.map((item, index) => (
                <div key={index} style={{ marginBottom: 12 }}>
                  <b>{item.product_name_snapshot}</b>
                  <p>مقدار: {item.quantity}</p>

                  {isNewPricing && item.factory_unit_price_paisa !== null && (
                    <p>
                      فیکٹری کی فی یونٹ قیمت:{' '}
                      {money(item.factory_unit_price_paisa)}
                    </p>
                  )}

                  <p>
                    خریدار کے لیے فی یونٹ قیمت:{' '}
                    {money(item.unit_price_paisa)}
                  </p>
                  <p>کل قیمت: {money(item.line_total_paisa)}</p>
                </div>
              ))}

              <hr />

              <h3>ڈیلیوری کی معلومات</h3>
              <p>نام: {order.shipping_name || 'درج نہیں'}</p>
              <p>فون: {order.shipping_phone || 'درج نہیں'}</p>
              <p>شہر: {order.shipping_city || 'درج نہیں'}</p>
              <p>پتہ: {order.shipping_address || 'درج نہیں'}</p>

              <hr />

              <h3>مالی تفصیل</h3>

              {isNewPricing ? (
                <>
                  <p>
                    فیکٹری کی اصل مجموعی قیمت:{' '}
                    {money(order.base_subtotal_paisa)}
                  </p>

                  <p>
                    بازار کا 10% سروس مارجن:{' '}
                    {money(order.service_margin_paisa)}
                  </p>

                  <p>
                    خریدار کے لیے پروڈکٹ کی قیمت (مارجن سمیت):{' '}
                    {money(order.subtotal_paisa)}
                  </p>

                  <hr />

                  <h3>سروس مارجن کی تقسیم</h3>

                  <p>
                    خریدار کے نمائندے کا حصہ:{' '}
                    {money(order.buyer_rep_commission_paisa)}
                    {order.buyer_rep_id
                      ? ' (نمائندہ مقرر ہے)'
                      : ' (نمائندہ مقرر نہیں، حصہ ایڈمن کو)'}
                  </p>

                  <p>
                    سیلر کے نمائندے کا حصہ:{' '}
                    {money(order.seller_rep_commission_paisa)}
                    {order.seller_rep_id
                      ? ' (نمائندہ مقرر ہے)'
                      : ' (نمائندہ مقرر نہیں، حصہ ایڈمن کو)'}
                  </p>

                  <p>
                    ایڈمن کا حصہ:{' '}
                    <strong>{money(order.admin_commission_paisa)}</strong>
                  </p>

                  <p>
                    کل سروس مارجن کی تصدیق:{' '}
                    <strong>
                      {money(
                        Number(order.buyer_rep_commission_paisa || 0) +
                        Number(order.seller_rep_commission_paisa || 0) +
                        Number(order.admin_commission_paisa || 0)
                      )}
                    </strong>
                  </p>
                </>
              ) : (
                <>
                  <p>
                    پرانے آرڈر کی مصنوعات کی قیمت:{' '}
                    {money(order.subtotal_paisa)}
                  </p>
                  <p>
                    پرانے آرڈر کا بائر کمیشن:{' '}
                    {money(order.buyer_commission_paisa)}
                  </p>
                  <p>
                    پرانے آرڈر کا سیلر کمیشن:{' '}
                    {money(order.seller_commission_paisa)}
                  </p>
                  <p>پرانے آرڈر کا مجموعی کمیشن: {money(legacyCommission)}</p>
                </>
              )}

              <p>ڈیلیوری چارجز: {money(order.shipping_paisa)}</p>

              <h2 style={{ color: 'var(--green)' }}>
                بائر کی کل قابلِ ادائیگی رقم: {money(order.total_paisa)}
              </h2>
            </article>
          );
        })
      )}

      <p style={{ marginTop: 25 }}>
        <a href="/admin">ایڈمن پینل پر واپس جائیں</a>
      </p>
    </main>
  );
}
