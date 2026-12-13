'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function createOrderAction(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/signup');
  }

  const productId = String(formData.get('product_id') || '');

  if (!productId) {
    redirect('/?error=invalid_product');
  }

  const { data, error } = await supabase.rpc(
    'create_secure_order',
    {
      p_product_id: productId,
      p_quantity: Number(formData.get('quantity')),
      p_shipping_name: String(formData.get('shipping_name') || ''),
      p_shipping_phone: String(formData.get('shipping_phone') || ''),
      p_shipping_address: String(formData.get('shipping_address') || ''),
      p_shipping_city: String(formData.get('shipping_city') || ''),
      p_buyer_note: String(formData.get('buyer_note') || ''),
    }
  );

  if (error) {
    redirect(
      `/checkout/${productId}?error=${encodeURIComponent(error.message)}`
    );
  }

  const order = Array.isArray(data) ? data[0] : data;

  if (!order?.order_id) {
    redirect(`/checkout/${productId}?error=order_failed`);
  }

  redirect(
    `/orders/success?number=${encodeURIComponent(order.order_number)}`
  );
}
