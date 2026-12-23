import { createClient } from '@/lib/supabase/server';
import MarketplaceClient from './marketplace-client';

export default async function HomePage() {
  const supabase = await createClient();

  const { data: products, error } = await supabase
    .from('products')
    .select(
      'id, name, category_id, seller_id, price_paisa, min_order_qty, unit, city'
    )
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{ padding: 30 }}>
        <h2>مصنوعات لوڈ نہیں ہو سکیں</h2>
        <p>{error.message}</p>
      </main>
    );
  }

  const rows = products || [];

  if (rows.length === 0) {
    return <MarketplaceClient products={[]} />;
  }

  const categoryIds = [...new Set(rows.map(p => p.category_id))];
  const sellerIds = [...new Set(rows.map(p => p.seller_id))];
  const productIds = rows.map(p => p.id);

  const { data: categories, error: categoryError } = await supabase
    .from('categories')
    .select('id, name')
    .in('id', categoryIds);

  const { data: sellers, error: sellerError } = await supabase
    .from('seller_profiles')
    .select('user_id, business_name, verification_status')
    .in('user_id', sellerIds);

  const { data: images, error: imageError } = await supabase
    .from('product_images')
    .select('product_id, storage_path, sort_order')
    .in('product_id', productIds)
    .order('sort_order');

  if (categoryError || sellerError) {
    return (
      <main dir="rtl" style={{ padding: 30 }}>
        <h2>مصنوعات کی معلومات لوڈ نہیں ہو سکیں</h2>
        <p>{categoryError?.message || sellerError?.message}</p>
      </main>
    );
  }

  const categoryMap = new Map(
    (categories || []).map(c => [c.id, c.name])
  );

  const sellerMap = new Map(
    (sellers || []).map(s => [s.user_id, s])
  );

  const imageMap = new Map<string, string>();

  if (!imageError && images) {
    for (const image of images) {
      if (!imageMap.has(image.product_id)) {
        const { data } = supabase.storage
          .from('product-images')
          .getPublicUrl(image.storage_path);

        imageMap.set(image.product_id, data.publicUrl);
      }
    }
  }

  const liveProducts = rows
    .filter(product => {
      const seller = sellerMap.get(product.seller_id);
      return seller?.verification_status === 'verified';
    })
    .filter(product => categoryMap.has(product.category_id))
    .map(product => {
      const seller = sellerMap.get(product.seller_id)!;

      return {
        id: product.id,
        sellerId: product.seller_id,
        name: product.name,
        category: categoryMap.get(product.category_id)!,
        city: product.city || '',
        seller: seller.business_name || 'تصدیق شدہ سیلر',
        price: Math.round(Number(product.price_paisa) * 1.10) / 100,
        moq: product.min_order_qty,
        unit: product.unit,
        verified: true,
        icon: '📦',
        tag: 'منظور شدہ',
        imageUrl: imageMap.get(product.id) || null,
      };
    });

  return <MarketplaceClient products={liveProducts} />;
}
