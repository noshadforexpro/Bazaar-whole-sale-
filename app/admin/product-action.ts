'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function reviewProductAction(formData: FormData) {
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

  if (profile?.role !== 'admin') {
    redirect('/dashboard');
  }

  const productId = String(formData.get('product_id') || '').trim();
  const decision = String(formData.get('decision') || '').trim();

  if (!productId || !['active', 'rejected', 'draft'].includes(decision)) {
    redirect('/admin?error=' + encodeURIComponent('پروڈکٹ کا فیصلہ درست نہیں۔'));
  }

  const admin = createAdminClient();

  const { data, error } = await admin
    .from('products')
    .update({ status: decision })
    .eq('id', productId)
    .eq('status', 'draft')
    .select('id')
    .maybeSingle();

  if (error) {
    redirect('/admin?error=' + encodeURIComponent('پروڈکٹ اپڈیٹ نہیں ہوئی: ' + error.message));
  }

  if (!data) {
    redirect('/admin?error=' + encodeURIComponent('یہ پروڈکٹ موجود نہیں یا پہلے ہی اس کا فیصلہ ہو چکا ہے۔'));
  }

  const messages: Record<string, string> = {
    active: 'پروڈکٹ منظور ہوگئی۔',
    rejected: 'پروڈکٹ مسترد کر دی گئی۔',
    draft: 'پروڈکٹ مزید جانچ کے لیے زیرِ التوا رکھی گئی ہے۔',
  };

  redirect('/admin?message=' + encodeURIComponent(messages[decision]));
}
