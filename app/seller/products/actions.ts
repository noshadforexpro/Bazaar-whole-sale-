'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function createProductAction(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: seller, error: sellerError } = await supabase
    .from('seller_profiles')
    .select('verification_status, city')
    .eq('user_id', user.id)
    .maybeSingle();

  if (sellerError || !seller) {
    redirect('/dashboard?error=' + encodeURIComponent('سیلر پروفائل نہیں ملا۔'));
  }

  if (seller.verification_status !== 'verified') {
    redirect('/seller/products?error=' + encodeURIComponent('صرف ویریفائیڈ سیلر پروڈکٹ شامل کر سکتا ہے۔'));
  }

  const name = String(formData.get('name') || '').trim();
  const categoryId = String(formData.get('category_id') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const sku = String(formData.get('sku') || '').trim();
  const unit = String(formData.get('unit') || 'piece').trim();
  const city = String(formData.get('city') || seller.city || '').trim();

  const priceText = String(formData.get('price_rupees') || '').trim();
  const minOrder = Number(formData.get('min_order_qty'));
  const stock = Number(formData.get('stock_qty'));

  if (!name || !categoryId || !priceText || !city) {
    redirect('/seller/products/new?error=' + encodeURIComponent('تمام ضروری خانے پُر کریں۔'));
  }

  if (!/^\d+(\.\d{1,2})?$/.test(priceText)) {
    redirect('/seller/products/new?error=' + encodeURIComponent('قیمت درست درج کریں۔'));
  }

  const pricePaisa = Math.round(Number(priceText) * 100);

  if (!Number.isSafeInteger(pricePaisa) || pricePaisa <= 0) {
    redirect('/seller/products/new?error=' + encodeURIComponent('قیمت صفر سے زیادہ ہونی چاہیے۔'));
  }

  if (!Number.isInteger(minOrder) || minOrder < 1) {
    redirect('/seller/products/new?error=' + encodeURIComponent('کم از کم آرڈر 1 یا اس سے زیادہ ہونا چاہیے۔'));
  }

  if (!Number.isInteger(stock) || stock < 0) {
    redirect('/seller/products/new?error=' + encodeURIComponent('اسٹاک کی مقدار درست درج کریں۔'));
  }

  const { data: category } = await supabase
    .from('categories')
    .select('id')
    .eq('id', categoryId)
    .eq('is_active', true)
    .maybeSingle();

  if (!category) {
    redirect('/seller/products/new?error=' + encodeURIComponent('درست کیٹیگری منتخب کریں۔'));
  }

const generatedProductSlug = name
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const slug = `${generatedProductSlug || 'product'}-${Date.now()}`;
  const { error } = await supabase
    .from('products')
    .insert({
      seller_id: user.id,
      category_id: categoryId,
      name,
      slug,
      description: description || null,
      sku: sku || null,
      unit,
      price_paisa: pricePaisa,
      min_order_qty: minOrder,
      stock_qty: stock,
      city,
      status: 'draft',
    });

  if (error) {
    redirect('/seller/products/new?error=' + encodeURIComponent(error.message));
  }

  redirect('/seller/products?message=' + encodeURIComponent('آپ کی پروڈکٹ کامیابی سے محفوظ ہو گئی ہے۔'));
}
