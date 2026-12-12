import { createAdminClient } from '@/lib/supabase/admin';
import { reviewProductAction } from './product-actions';

export default async function ProductReviewList() {
  const admin = createAdminClient();

  const { data: products, error } = await admin
    .from('products')
    .select(
      'id,seller_id,category_id,name,description,sku,unit,price_paisa,min_order_qty,stock_qty,city,status,created_at'
    )
    .eq('status', 'draft')
    .order('created_at', { ascending: true });

  if (error) {
    return (
      <section style={{ marginTop: 25, padding: 16, background: '#fff0ed' }}>
        <h2>پروڈکٹس حاصل نہیں ہو سکیں</h2>
        <p>{error.message}</p>
      </section>
    );
  }

  const productIds = (products ?? []).map((p) => p.id);
  const sellerIds = [...new Set((products ?? []).map((p) => p.seller_id))];
  const categoryIds = [...new Set((products ?? []).map((p) => p.category_id))];

  const [sellersResult, categoriesResult, imagesResult] = await Promise.all([
    sellerIds.length
      ? admin
          .from('seller_profiles')
          .select('user_id,business_name')
          .in('user_id', sellerIds)
      : Promise.resolve({ data: [], error: null }),

    categoryIds.length
      ? admin
          .from('categories')
          .select('id,name')
          .in('id', categoryIds)
      : Promise.resolve({ data: [], error: null }),

    productIds.length
      ? admin
          .from('product_images')
          .select('product_id,storage_path,sort_order')
          .in('product_id', productIds)
          .order('sort_order')
      : Promise.resolve({ data: [], error: null }),
  ]);

  const sellers = sellersResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const images = imagesResult.data ?? [];

  const sellerMap = new Map(
    sellers.map((seller) => [seller.user_id, seller.business_name])
  );

  const categoryMap = new Map(
    categories.map((category) => [category.id, category.name])
  );

  return (
    <section
      dir="rtl"
      style={{
        marginTop: 28,
        padding: 20,
        border: '2px solid var(--line)',
        borderRadius: 14,
      }}
    >
      <h2 style={{ fontSize: 23, marginTop: 0 }}>
        پروڈکٹ ویریفکیشن اور منظوری
      </h2>

      <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
        یہاں سیلرز کی نئی مصنوعات دیکھی جا سکتی ہیں۔
        جانچ مکمل کرنے کے بعد ہی پروڈکٹ منظور کریں۔
      </p>

      {sellersResult.error && (
        <p style={{ color: '#b91c1c' }}>
          سیلر کی معلومات: {sellersResult.error.message}
        </p>
      )}

      {categoriesResult.error && (
        <p style={{ color: '#b91c1c' }}>
          کیٹیگری کی معلومات: {categoriesResult.error.message}
        </p>
      )}

      {imagesResult.error && (
        <p style={{ color: '#b91c1c' }}>
          تصاویر کا ریکارڈ: {imagesResult.error.message}
        </p>
      )}

      {!products?.length ? (
        <p style={{ padding: 15, background: '#f5f5f5', borderRadius: 8 }}>
          اس وقت کوئی نئی پروڈکٹ منظوری کے انتظار میں نہیں۔
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 18 }}>
          {products.map((product) => {
            const productImages = images.filter(
              (image) => image.product_id === product.id
            );

            return (
              <article
                key={product.id}
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <h3 style={{ fontSize: 20, marginTop: 0 }}>
                  {product.name}
                </h3>

                <p><b>سیلر:</b> {sellerMap.get(product.seller_id) || 'نام دستیاب نہیں'}</p>
                <p><b>کیٹیگری:</b> {categoryMap.get(product.category_id) || 'نام دستیاب نہیں'}</p>
                <p><b>قیمت:</b> Rs. {(product.price_paisa / 100).toLocaleString('en-PK')}</p>
                <p><b>اکائی:</b> {product.unit}</p>
                <p><b>کم از کم آرڈر:</b> {product.min_order_qty}</p>
                <p><b>اسٹاک:</b> {product.stock_qty}</p>
                <p><b>شہر:</b> {product.city}</p>
                <p><b>SKU:</b> {product.sku || 'درج نہیں'}</p>

                <div style={{ marginTop: 12 }}>
                  <b>پروڈکٹ کی تفصیل:</b>
                  <p style={{ whiteSpace: 'pre-wrap' }}>
                    {product.description || 'تفصیل درج نہیں کی گئی۔'}
                  </p>
                </div>

                <div style={{ marginTop: 14 }}>
                  <b>پروڈکٹ کی تصاویر:</b>

                  {productImages.length ? (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 10,
                        marginTop: 10,
                      }}
                    >
                      {productImages.map((image, index) => {
                        const imageUrl = admin.storage
                          .from('product-images')
                          .getPublicUrl(image.storage_path).data.publicUrl;

                        return (
                          <a
                            key={image.storage_path}
                            href={imageUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={imageUrl}
                              alt={`پروڈکٹ تصویر ${index + 1}`}
                              style={{
                                width: 125,
                                height: 125,
                                objectFit: 'cover',
                                borderRadius: 9,
                                border: '1px solid var(--line)',
                              }}
                            />
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <p>اس پروڈکٹ کی کوئی تصویر موجود نہیں۔</p>
                  )}
                </div>

                <form
                  action={reviewProductAction}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 9,
                    marginTop: 18,
                  }}
                >
                  <input
                    type="hidden"
                    name="product_id"
                    value={product.id}
                  />

                  <button
                    className="primary"
                    name="decision"
                    value="active"
                  >
                    پروڈکٹ منظور کریں
                  </button>

                  <button
                    className="outline"
                    name="decision"
                    value="draft"
                  >
                    مزید جانچ
                  </button>

                  <button
                    className="outline"
                    name="decision"
                    value="rejected"
                  >
                    پروڈکٹ مسترد کریں
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
