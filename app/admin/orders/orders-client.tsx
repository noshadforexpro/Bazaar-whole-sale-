import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import OrdersClient from './orders-client.tsx';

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
      base_subtotal_paisa,
      service_margin_paisa,
      buyer_rep_id,
      seller_rep_id,
      buyer_rep_commission_paisa,
      seller_rep_commission_paisa,
      admin_commission_paisa,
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

  const orderIds = (orders || []).map((order) => order.id);

  let items: {
    order_id: string;
    product_name_snapshot: string;
    quantity: number;
    unit_price_paisa: number;
    factory_unit_price_paisa: number | null;
    line_total_paisa: number;
  }[] = [];

  if (orderIds.length > 0) {
    const { data, error: itemsError } = await admin
      .from('order_items')
      .select(`
        order_id,
        product_name_snapshot,
        quantity,
        unit_price_paisa,
        factory_unit_price_paisa,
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

    items = data || [];
  }

  return (
    <OrdersClient
      orders={orders || []}
      items={items}
    />
  );
}
