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

  const files = formData.getAll('images').filter(
    (item): item is File => item instanceof File && item.size > 0
  );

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
    redirect('/seller/products/new?error=' + encodeURIComponent('کم از کم آرڈر درست درج کریں۔'));
  }

  if (!Number.isInteger(stock) || stock < 0) {
    redirect('/seller/products/new?error=' + encodeURIComponent('اسٹاک کی مقدار درست درج کریں۔'));
  }

  if (files.length < 1 || files.length > 5) {
    redirect('/seller/products/new?error=' + encodeURIComponent('کم از کم ایک اور زیادہ سے زیادہ پانچ تصاویر منتخب کریں۔'));
  }

  const allowedTypes: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };

  for (const file of files) {
    if (!allowedTypes[file.type]) {
      redirect('/seller/products/new?error=' + encodeURIComponent('صرف JPG، PNG یا WebP تصاویر قابل قبول ہیں۔'));
    }

    if (file.size > 5 * 1024 * 1024) {
      redirect('/seller/products/new?error=' + encodeURIComponent('ہر تصویر کا سائز 5 MB سے کم ہونا چاہیے۔'));
    }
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
  const productId = crypto.randomUUID();

  const uploadedPaths: string[] = [];

  const { error: productError } = await supabase
    .from('products')
    .insert({
      id: productId,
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

  if (productError) {
    redirect('/seller/products/new?error=' + encodeURIComponent(productError.message));
  }

  for (let index = 0; index < files.length; index++) {
    const file = files[index];
    const extension = allowedTypes[file.type];
    const path = `${user.id}/${productId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await supabase.storage
          .from('product-images')
          .remove(uploadedPaths);
      }

      redirect('/seller/products/new?error=' + encodeURIComponent('تصویر اپ لوڈ نہیں ہوئی: ' + uploadError.message));
    }

    uploadedPaths.push(path);
  }

  const imageRecords = uploadedPaths.map((path, index) => ({
    product_id: productId,
    storage_path: path,
    sort_order: index,
  }));

  const { error: imageError } = await supabase
    .from('product_images')
    .insert(imageRecords);

  if (imageError) {
    await supabase.storage
      .from('product-images')
      .remove(uploadedPaths);

    redirect('/seller/products/new?error=' + encodeURIComponent('تصاویر کا ریکارڈ محفوظ نہیں ہو سکا: ' + imageError.message));
  }

  redirect('/seller/products?message=' + encodeURIComponent('پروڈکٹ اور اس کی تصاویر کامیابی سے محفوظ ہو گئیں۔'));
}
