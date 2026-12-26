import Link from 'next/link';
import ChatNotification from './chat-notification';
import AdminNotificationBell from './admin-notification-bell';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { signOutAction } from '@/app/auth/actions';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) redirect('/login');

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from('profiles')
    .select('full_name,role,city')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <main className="wrap" style={{ padding: 40 }}>
        <h2>Profile Error</h2>
        <p>{profileError.message}</p>
        <p>Code: {profileError.code}</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="wrap" style={{ padding: 40 }}>
        <h2>Profile Not Found</h2>
        <p>آپ کا پروفائل نہیں ملا۔</p>
      </main>
    );
  }

  const admin = createAdminClient();

  const { data: representativeApplication } = await admin
    .from('representative_applications')
    .select('city,status,created_at,referral_code')
    .eq('user_id', user.id)
    .maybeSingle();

  const isRepresentative =
    profile.role === 'representative';

  const isRepresentativeApplication =
    !!representativeApplication;

  const { data: seller, error: sellerError } =
    profile.role === 'seller'
      ? await supabase
          .from('seller_profiles')
          .select('business_name,verification_status,city')
          .eq('user_id', user.id)
          .maybeSingle()
      : { data: null, error: null };

  const isVerified =
    seller?.verification_status === 'verified';

  const representativeStatus =
    representativeApplication?.status;

  const referralCode =
    representativeApplication?.referral_code;

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://bazaar-whole-sale.vercel.app'
  ).replace(/\/+$/, '');

  const referralLink = referralCode
    ? `${siteUrl}/signup?ref=${encodeURIComponent(referralCode)}`
    : '';

  const whatsappMessage = referralLink
    ? `السلام علیکم! بازار پاکستان ہول سیل مارکیٹ میں خریدار یا سیلر کے طور پر رجسٹریشن کے لیے میرا لنک کھولیں:\n${referralLink}`
    : '';

  const whatsappShareUrl = referralLink
    ? `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`
    : '';

  const qrCodeUrl = referralLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(referralLink)}`
    : '';

  // نمائندے کے ریفرل سے رجسٹرڈ خریداروں اور سیلرز کی فہرست
  const { data: referralRows, error: referralListError } =
    isRepresentative
      ? await admin
          .from('referral_attributions')
          .select('user_id,referred_role,created_at')
          .eq('representative_id', user.id)
          .order('created_at', { ascending: false })
      : { data: [], error: null };

  const referredUserIds = [
    ...new Set((referralRows || []).map((item) => item.user_id)),
  ];

  const { data: referredProfiles, error: referredProfilesError } =
    referredUserIds.length > 0
      ? await admin
          .from('profiles')
          .select('id,full_name,role,city')
          .in('id', referredUserIds)
      : { data: [], error: null };

  const referredProfilesById = new Map(
    (referredProfiles || []).map((item) => [item.id, item])
  );

  const referredBuyers = (referralRows || []).filter(
    (item) => item.referred_role === 'buyer'
  );

  const referredSellers = (referralRows || []).filter(
    (item) => item.referred_role === 'seller'
  );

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
        <span className="eyebrow">صارف ڈیش بورڈ</span>

        <h1 style={{ fontSize: 28 }}>
          السلام علیکم، {profile.full_name || 'صارف'}!
        </h1>

        <p style={{ color: 'var(--muted)' }}>
          اکاؤنٹ:{' '}
          {isRepresentative
            ? 'نمائندہ'
            : isRepresentativeApplication
              ? 'نمائندہ درخواست گزار'
              : profile.role === 'seller'
                ? 'سیلر'
                : profile.role === 'admin'
                  ? 'ایڈمن'
                  : 'بائر'}
          {' · '}
          شہر: {representativeApplication?.city || profile.city || 'درج نہیں'}
        </p>

        {error && (
          <p
            role="alert"
            style={{
              background: '#fff0ed',
              color: '#9a3020',
              padding: 12,
              borderRadius: 8,
            }}
          >
            {error}
          </p>
        )}

        {/* Representative Dashboard */}
        {(isRepresentative || isRepresentativeApplication) && (
          <div
            style={{
              padding: 20,
              background: '#f0f8f2',
              border: '1px solid #cce5d2',
              borderRadius: 12,
              margin: '18px 0',
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              نمائندہ ڈیش بورڈ
            </h2>

            <p>
              <strong>شہر:</strong>{' '}
              {representativeApplication?.city || profile.city || 'درج نہیں'}
            </p>

            <p>
              <strong>درخواست کا اسٹیٹس:</strong>{' '}
              <span
                style={{
                  fontWeight: 'bold',
                  color:
                    representativeStatus === 'approved'
                      ? '#16803c'
                      : representativeStatus === 'rejected'
                        ? '#c62828'
                        : representativeStatus === 'suspended'
                          ? '#c62828'
                          : '#b7791f',
                }}
              >
                {representativeStatus === 'approved'
                  ? 'منظور شدہ'
                  : representativeStatus === 'rejected'
                    ? 'مسترد'
                    : representativeStatus === 'suspended'
                      ? 'معطل'
                      : 'زیرِ التوا'}
              </span>
            </p>

            {isRepresentative && (
              <div>
                <p
                  style={{
                    color: '#16803c',
                    fontWeight: 'bold',
                  }}
                >
                  مبارک ہو! آپ کا نمائندہ اکاؤنٹ منظور ہو چکا ہے۔
                </p>

                <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
                  آپ بازار کے نمائندے ہیں۔ اب آپ اپنا ریفرل لنک
                  خریداروں اور سیلرز کو بھیج سکتے ہیں۔
                </p>

                {referralCode && referralLink ? (
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid #cce5d2',
                      borderRadius: 10,
                      padding: 16,
                      marginTop: 16,
                    }}
                  >
                    <h3 style={{ marginTop: 0 }}>
                      آپ کا مستقل ریفرل کوڈ
                    </h3>

                    <p
                      dir="ltr"
                      style={{
                        fontWeight: 'bold',
                        fontSize: 18,
                        wordBreak: 'break-all',
                      }}
                    >
                      {referralCode}
                    </p>

                    <h3>آپ کا رجسٹریشن لنک</h3>

                    <p
                      dir="ltr"
                      style={{
                        wordBreak: 'break-all',
                        background: '#f5f7f5',
                        padding: 12,
                        borderRadius: 8,
                      }}
                    >
                      {referralLink}
                    </p>

                    <p
                      style={{
                        color: 'var(--muted)',
                        lineHeight: 1.8,
                      }}
                    >
                      اس لنک کو کاپی کرکے خریدار یا سیلر کو WhatsApp
                      پر بھیجیں۔ لنک کھولنے پر آپ کا ریفرل کوڈ
                      رجسٹریشن فارم میں خود درج ہو جائے گا۔
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        gap: 12,
                        flexWrap: 'wrap',
                        marginTop: 16,
                      }}
                    >
                      <a
                        href={whatsappShareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="primary"
                        style={{
                          background: '#16803c',
                          color: '#fff',
                          padding: '12px 18px',
                          borderRadius: 8,
                          textDecoration: 'none',
                          fontWeight: 'bold',
                        }}
                      >
                        <span>WhatsApp پر شیئر کریں</span>
                      </a>

                      <Link
                        className="primary"
                        href={`/signup?ref=${encodeURIComponent(referralCode)}`}
                      >
                        اپنا رجسٹریشن لنک کھولیں
                      </Link>
                    </div>

                    <div
                      style={{
                        background: '#fff',
                        border: '1px solid #cce5d2',
                        borderRadius: 12,
                        padding: 18,
                        marginTop: 20,
                        textAlign: 'center',
                      }}
                    >
                      <h3>آپ کا نمائندہ QR کوڈ</h3>

                      <p style={{ color: 'var(--muted)' }}>
                        خریدار اور سیلر اسے اسکین کرکے رجسٹریشن کر سکتے ہیں۔
                      </p>

                      <img
                        src={qrCodeUrl}
                        alt="نمائندے کا رجسٹریشن QR کوڈ"
                        width={240}
                        height={240}
                        style={{
                          display: 'block',
                          width: 240,
                          height: 240,
                          maxWidth: '100%',
                          margin: '15px auto',
                          border: '1px solid #eee',
                          borderRadius: 8,
                        }}
                      />

                      <p
                        style={{
                          fontSize: 13,
                          color: 'var(--muted)',
                        }}
                      >
                        یہ QR کوڈ آپ کے مستقل ریفرل لنک سے منسلک ہے۔
                      </p>
                    </div>

                    <div
                      style={{
                        background: '#fff',
                        border: '1px solid var(--line)',
                        borderRadius: 12,
                        padding: 18,
                        marginTop: 20,
                      }}
                    >
                      <h3 style={{ marginTop: 0 }}>
                        میرے رجسٹرڈ خریدار اور سیلرز
                      </h3>

                      {referralListError || referredProfilesError ? (
                        <div
                          style={{
                            color: '#c62828',
                            background: '#fff0ed',
                            padding: 12,
                            borderRadius: 8,
                          }}
                        >
                          <p>رجسٹریشن کی فہرست حاصل کرنے میں خرابی:</p>

                          {referralListError && (
                            <p dir="ltr">
                              Referral Error: {referralListError.message}
                            </p>
                          )}

                          {referredProfilesError && (
                            <p dir="ltr">
                              Profile Error: {referredProfilesError.message}
                            </p>
                          )}
                        </div>
                      ) : (
                        <>
                          <div
                            style={{
                              display: 'flex',
                              gap: 12,
                              flexWrap: 'wrap',
                              marginBottom: 20,
                            }}
                          >
                            <div
                              style={{
                                flex: 1,
                                minWidth: 130,
                                background: '#f0f8f2',
                                padding: 14,
                                borderRadius: 10,
                              }}
                            >
                              <strong>رجسٹرڈ خریدار</strong>
                              <h2
                                style={{
                                  margin: '8px 0',
                                  color: '#16803c',
                                }}
                              >
                                {referredBuyers.length}
                              </h2>
                            </div>

                            <div
                              style={{
                                flex: 1,
                                minWidth: 130,
                                background: '#f3f6ff',
                                padding: 14,
                                borderRadius: 10,
                              }}
                            >
                              <strong>رجسٹرڈ سیلرز</strong>
                              <h2
                                style={{
                                  margin: '8px 0',
                                  color: '#2456a6',
                                }}
                              >
                                {referredSellers.length}
                              </h2>
                            </div>
                          </div>

                          <h3>خریداروں کی فہرست</h3>

                          {referredBuyers.length === 0 ? (
                            <p style={{ color: 'var(--muted)' }}>
                              ابھی کوئی خریدار آپ کے ریفرل لنک سے رجسٹر نہیں ہوا۔
                            </p>
                          ) : (
                            referredBuyers.map((item) => {
                              const person = referredProfilesById.get(item.user_id);

                              return (
                                <div
                                  key={item.user_id}
                                  style={{
                                    borderBottom: '1px solid var(--line)',
                                    padding: '12px 0',
                                  }}
                                >
                                  <strong>
                                    {person?.full_name || 'نام دستیاب نہیں'}
                                  </strong>
                                  <p
                                    style={{
                                      margin: '5px 0',
                                      color: 'var(--muted)',
                                    }}
                                  >
                                    شہر: {person?.city || 'درج نہیں'}
                                  </p>
                                  <small>
                                    رجسٹریشن:{' '}
                                    {new Date(item.created_at).toLocaleDateString('ur-PK')}
                                  </small>
                                </div>
                              );
                            })
                          )}

                          <h3 style={{ marginTop: 24 }}>سیلرز کی فہرست</h3>

                          {referredSellers.length === 0 ? (
                            <p style={{ color: 'var(--muted)' }}>
                              ابھی کوئی سیلر آپ کے ریفرل لنک سے رجسٹر نہیں ہوا۔
                            </p>
                          ) : (
                            referredSellers.map((item) => {
                              const person = referredProfilesById.get(item.user_id);

                              return (
                                <div
                                  key={item.user_id}
                                  style={{
                                    borderBottom: '1px solid var(--line)',
                                    padding: '12px 0',
                                  }}
                                >
                                  <strong>
                                    {person?.full_name || 'نام دستیاب نہیں'}
                                  </strong>
                                  <p
                                    style={{
                                      margin: '5px 0',
                                      color: 'var(--muted)',
                                    }}
                                  >
                                    شہر: {person?.city || 'درج نہیں'}
                                  </p>
                                  <small>
                                    رجسٹریشن:{' '}
                                    {new Date(item.created_at).toLocaleDateString('ur-PK')}
                                  </small>
                                </div>
                              );
                            })
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <p
                    style={{
                      color: '#b7791f',
                      background: '#fff8e8',
                      padding: 12,
                      borderRadius: 8,
                    }}
                  >
                    آپ کا ریفرل کوڈ ابھی دستیاب نہیں ہے۔
                    انتظامیہ سے رابطہ کریں۔
                  </p>
                )}
              </div>
            )}

            {representativeStatus === 'pending' && (
              <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
                آپ کی درخواست ایڈمن کے جائزے میں ہے۔
                منظوری ملنے کے بعد نمائندے کا اکاؤنٹ فعال ہوگا۔
              </p>
            )}

            {representativeStatus === 'rejected' && (
              <p style={{ color: '#c62828' }}>
                آپ کی درخواست مسترد ہوگئی ہے۔ مزید معلومات کے لیے
                بازار انتظامیہ سے رابطہ کریں۔
              </p>
            )}

            {representativeStatus === 'suspended' && (
              <p style={{ color: '#c62828' }}>
                آپ کا نمائندہ اکاؤنٹ فی الحال معطل ہے۔
                بازار انتظامیہ سے رابطہ کریں۔
              </p>
            )}
          </div>
        )}

        {/* Seller Dashboard */}
        {profile.role === 'seller' && (
          <div
            style={{
              padding: 16,
              background: '#f3f8f4',
              borderRadius: 12,
              margin: '18px 0',
            }}
          >
            <b>{seller?.business_name || 'کاروباری پروفائل'}</b>

            <p>
              ویریفکیشن اسٹیٹس:{' '}
              <strong>
             {seller?.verification_status || 'زیرِ التوا'}
              </strong>
            </p>

            {sellerError && (
              <p>Seller Profile Error: {sellerError.message}</p>
            )}

            <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
              منظوری سے پہلے مصنوعات عوامی کیٹلاگ میں نظر نہیں آئیں گی۔
              ایڈمن ضرورت کے مطابق مزید دستاویزات مانگ سکتا ہے۔
            </p>

            <p>
              <Link className="primary" href="/seller/documents">
                ویریفکیشن دستاویزات جمع کریں
              </Link>
            </p>

            {isVerified && (
              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  flexWrap: 'wrap',
                  marginTop: 16,
                }}
              >
                <Link className="primary" href="/seller/products">
                  میری مصنوعات
                </Link>

                <Link className="primary" href="/seller/orders">
                  میرے آرڈرز
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Admin Dashboard */}
        {profile.role === 'admin' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 12,
              marginTop: 20,
            }}
          ><div
  style={{
    gridColumn: '1 / -1',
    display: 'flex',
    justifyContent: 'flex-start',
    marginBottom: 4,
  }}
>
  <AdminNotificationBell />
</div>
            <Link className="primary" href="/admin">
              سیلر ویریفکیشن پینل
            </Link>

            <Link className="primary" href="/admin/representatives">
              نمائندوں کی ویریفکیشن
            </Link>

            <Link className="primary" href="/admin/orders">
              آرڈرز مینجمنٹ
            </Link>

            <Link className="primary" href="/admin/chat">
              بازار چیٹ ان باکس
            </Link>
          </div>
        )}

        {/* Buyer Dashboard */}
        {profile.role === 'buyer' && !isRepresentativeApplication && (
          <div
            style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              marginTop: 20,
            }}
          >
            <Link className="primary" href="/">
              ہول سیل مصنوعات دیکھیں
            </Link>

            <Link className="primary" href="/orders">
              میرے آرڈرز
            </Link>
            <ChatNotification />
            <Link className="primary" href="/chat">
  <span>میرا چیٹ اِن باکس</span>
</Link>
          <ChatNotification />  
          </div>
        )}

        <form action={signOutAction} style={{ marginTop: 20 }}>
          <button className="outline" type="submit">
            لاگ آؤٹ
          </button>
        </form>
      </section>
    </main>
  );
} 
