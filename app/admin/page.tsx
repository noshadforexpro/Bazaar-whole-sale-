import Link from 'next/link';
import ProductReviewList from './product-review-list';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { reviewSellerAction, signOutAction } from '@/app/auth/actions';

function MapPreview({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label: string;
}) {
  const delta = 0.005;
  const bbox = [
    longitude - delta,
    latitude - delta,
    longitude + delta,
    latitude + delta,
  ].join(',');

  const mapUrl =
    'https://www.openstreetmap.org/export/embed.html?bbox=' +
    encodeURIComponent(bbox) +
    '&layer=mapnik&marker=' +
    latitude +
    ',' +
    longitude;

  const externalUrl =
    'https://www.openstreetmap.org/?mlat=' +
    latitude +
    '&mlon=' +
    longitude +
    '#map=17/' +
    latitude +
    '/' +
    longitude;

  return (
    <div style={{ marginTop: 10 }}>
      <b>{label}</b>
      <p style={{ fontSize: 13, color: 'var(--muted)' }}>
        Latitude: {latitude.toFixed(6)}
        <br />
        Longitude: {longitude.toFixed(6)}
      </p>
      <iframe
        title={label}
        src={mapUrl}
        width="100%"
        height="220"
        loading="lazy"
        style={{
          border: '1px solid var(--line)',
          borderRadius: 10,
        }}
      />
      <a
        href={externalUrl}
        target="_blank"
        rel="noreferrer"
        style={{
          display: 'inline-block',
          marginTop: 8,
          color: 'var(--green)',
          fontWeight: 700,
        }}
      >
        بڑا نقشہ کھولیں
      </a>
    </div>
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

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

  const { data: sellers, error: listError } = await admin
    .from('seller_profiles')
    .select(
      'user_id,business_name,business_type,city,address,tax_number,verification_status,created_at'
    )
    .in('verification_status', ['pending', 'under_review'])
    .order('created_at', { ascending: true });

  const sellerIds = (sellers ?? []).map((seller) => seller.user_id);

  const docsResult = sellerIds.length
    ? await admin
        .from('verification_documents')
        .select(
          'id,seller_id,document_type,storage_path,review_status,created_at'
        )
        .in('seller_id', sellerIds)
        .order('created_at', { ascending: false })
    : null;

  const docs = docsResult?.data ?? [];

  const locationsResult = sellerIds.length
    ? await admin
        .from('seller_locations')
        .select(
          'seller_id,registration_latitude,registration_longitude,registration_accuracy_m,registration_captured_at,business_latitude,business_longitude,business_accuracy_m,business_captured_at,business_pin_latitude,business_pin_longitude'
        )
        .in('seller_id', sellerIds)
    : null;

  const locations = locationsResult?.data ?? [];

  const locationBySeller = new Map(
    locations.map((location) => [location.seller_id, location])
  );

  const docsWithLinks = await Promise.all(
    docs.map(async (doc) => {
      const { data } = await admin.storage
        .from('seller-verification')
        .createSignedUrl(doc.storage_path, 1800);

      return {
        ...doc,
        signedUrl: data?.signedUrl ?? null,
      };
    })
  );

const documentLabels: Record<string, string> = {
  identity: 'شناختی دستاویز',
  identity_front: 'شناختی کارڈ کا فرنٹ حصہ',
  identity_back: 'شناختی کارڈ کا بیک حصہ',
  selfie: 'سیلر کی اپنی تصویر (Selfie)',
  business_registration: 'کاروبار کی رجسٹریشن یا دکان کے کاغذات',
  shop_photo: 'دکان یا گودام کی تصویر',
  address_proof: 'کاروباری پتے کا ثبوت',
  other: 'دیگر دستاویز',
};

  return (
    <main className="wrap" style={{ padding: '35px 0 70px' }}>
      <section
        style={{
          background: '#fff',
          border: '1px solid var(--line)',
          borderRadius: 18,
          padding: 24,
        }}
      >
        <span className="eyebrow">صرف مجاز ایڈمن</span>

        <h1 style={{ fontSize: 28 }}>سیلر ویریفکیشن پینل</h1>
<div style={{
  display: 'flex',
  gap: 10,
  flexWrap: 'wrap',
  margin: '16px 0',
}}>
  <Link href="/admin/orders" className="primary">
    آرڈرز مینجمنٹ
  </Link>

  <Link href="/admin/representatives" className="primary">
    نمائندوں کی ویریفکیشن
  </Link>
  <Link href="/admin/chat" className="primary">
  بازار چیٹ ان باکس
</Link>
</div>
        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          دستاویزات کی اصل جانچ مکمل ہونے کے بعد ہی منظوری دیں۔
          دستاویزات نجی Storage میں محفوظ ہیں؛ ہر فائل کا لنک 30 منٹ
          کے لیے بنایا جاتا ہے۔ اصل CNIC، کاروباری تفصیلات اور
          لوکیشن خود چیک کرکے فیصلہ کریں۔
        </p>

        {message && (
          <p
            role="status"
            style={{
              background: '#eaf5ed',
              padding: 12,
              borderRadius: 8,
            }}
          >
            {message}
          </p>
        )}

        {error && (
          <p
            role="alert"
            style={{
              background: '#fff0ed',
              padding: 12,
              borderRadius: 8,
            }}
          >
            {error}
          </p>
        )}

       {listError && (
          <p
            role="alert"
            style={{
              color: 'red',
              background: '#fff0ed',
              padding: 12,
            }}
          >
            اصل Supabase Error: {listError.message}
          </p>
        )}

        {docsResult?.error && (
          <p
            role="alert"
            style={{
              color: 'red',
              background: '#fff0ed',
              padding: 12,
              borderRadius: 8,
            }}
          >
            دستاویزات حاصل کرنے میں مسئلہ:
            {docsResult.error.message}
          </p>
        )}

        {locationsResult?.error && (
          <p
            role="alert"
            style={{
              color: 'red',
              background: '#fff0ed',
              padding: 12,
            }}
          >
            لوکیشن کا ریکارڈ حاصل نہیں ہوسکا:
            {locationsResult.error.message}
          </p>
        )}

        {!sellers?.length && (
          <p>اس وقت کوئی زیرِ التوا سیلر درخواست نہیں۔</p>
        )}

        <div style={{ display: 'grid', gap: 14 }}>
          <ProductReviewList /> 
          {sellers?.map((seller) => {
            const location = locationBySeller.get(seller.user_id);

            return (
              <article
                key={seller.user_id}
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>
                  {seller.business_name}
                </h2>

                <p style={{ margin: '5px 0' }}>
                  شہر: {seller.city} · قسم:{' '}
                  {seller.business_type || 'درج نہیں'}
                </p>

                <p
                  style={{
                    margin: '5px 0',
                    color: 'var(--muted)',
                  }}
                >
                  پتہ: {seller.address}
                </p>

                <p
                  style={{
                    margin: '5px 0',
                    fontSize: 11,
                    color: 'var(--muted)',
                  }}
                >
                  Seller ID: {seller.user_id}
                </p>

                <div
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 10,
                    padding: 12,
                    marginTop: 14,
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>
                    سیلر کی GPS اور نقشے کی معلومات
                  </h3>

                  {!location && (
                    <p style={{ color: '#b42318' }}>
                      اس سیلر کے لیے ابھی لوکیشن کا ریکارڈ موجود نہیں۔
                    </p>
                  )}

                  {location && (
                    <div style={{ display: 'grid', gap: 18 }}>
                      <div>
                        <b>1۔ رجسٹریشن کے وقت کی لوکیشن</b>

                        {location.registration_latitude != null &&
                        location.registration_longitude != null ? (
                          <>
                            <p style={{ fontSize: 13 }}>
                              GPS درستگی: تقریباً{' '}
                              {location.registration_accuracy_m ?? 'نامعلوم'} میٹر
                            </p>

                            <MapPreview
                              latitude={Number(location.registration_latitude)}
                              longitude={Number(location.registration_longitude)}
                              label="رجسٹریشن کا مقام"
                            />
                          </>
                        ) : (
                          <p>رجسٹریشن GPS دستیاب نہیں۔</p>
                        )}
                      </div>

                      <div>
                        <b>2۔ دکان / گودام کی GPS لوکیشن</b>

                        {location.business_latitude != null &&
                        location.business_longitude != null ? (
                          <>
                            <p style={{ fontSize: 13 }}>
                              GPS درستگی: تقریباً{' '}
                              {location.business_accuracy_m ?? 'نامعلوم'} میٹر
                            </p>

                            <MapPreview
                              latitude={Number(location.business_latitude)}
                              longitude={Number(location.business_longitude)}
                              label="دکان / گودام کا GPS مقام"
                            />
                          </>
                        ) : (
                          <p>دکان کی GPS لوکیشن دستیاب نہیں۔</p>
                        )}
                      </div>

                      <div>
                        <b>3۔ نقشے پر سیلر کا منتخب کردہ پن</b>

                        {location.business_pin_latitude != null &&
                        location.business_pin_longitude != null ? (
                          <MapPreview
                            latitude={Number(location.business_pin_latitude)}
                            longitude={Number(location.business_pin_longitude)}
                            label="سیلر کا منتخب کردہ دکان کا پن"
                          />
                        ) : (
                          <p>نقشے کا پن ابھی محفوظ نہیں ہوا۔</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: 12, display: 'grid', gap: 7 }}>
                  <b>جمع کردہ دستاویزات</b>

                  {docsWithLinks
                    .filter((doc) => doc.seller_id === seller.user_id)
                    .map((doc) => (
                      <div
                        key={doc.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                          border: '1px solid var(--line)',
                          padding: 9,
                          borderRadius: 8,
                        }}
                      >
                        <span>
                          {documentLabels[doc.document_type] ||
                            doc.document_type}{' '}
                          · {doc.review_status}
                        </span>

                        {doc.signedUrl ? (
                          <a
                            href={doc.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              color: 'var(--green)',
                              fontWeight: 700,
                            }}
                          >
                            فائل دیکھیں (30 منٹ)
                          </a>
                        ) : (
                          <span>فائل دستیاب نہیں</span>
                        )}
                      </div>
                    ))}

                  {!docsWithLinks.some(
                    (doc) => doc.seller_id === seller.user_id
                  ) && (
                    <span style={{ color: 'var(--muted)' }}>
                      ابھی دستاویز جمع نہیں ہوئی۔
                    </span>
                  )}
                </div>

                <form
                  action={reviewSellerAction}
                  style={{
                    display: 'grid',
                    gap: 10,
                    marginTop: 14,
                  }}
                >
                  <input
                    type="hidden"
                    name="seller_id"
                    value={seller.user_id}
                  />

                  <label>
                    ایڈمن نوٹ
                    <textarea
                      name="note"
                      rows={2}
                      placeholder="تصدیق کا حوالہ یا مسترد کرنے کی وجہ"
                    />
                  </label>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <button
                      className="primary"
                      name="decision"
                      value="verified"
                    >
                      ویریفائی کریں
                    </button>

                    <button
                      className="outline"
                      name="decision"
                      value="under_review"
                    >
                      مزید جانچ
                    </button>

                    <button
                      className="outline"
                      name="decision"
                      value="rejected"
                    >
                      مسترد کریں
                    </button>
                  </div>
                </form>
              </article>
            );
          })}
        </div>

        <form action={signOutAction} style={{ marginTop: 24 }}>
          <button className="outline">لاگ آؤٹ</button>
        </form>
      </section>
    </main>
  );
}
