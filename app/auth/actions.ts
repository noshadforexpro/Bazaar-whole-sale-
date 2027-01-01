'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { signUpAction } from '@/app/auth/actions';
import { Turnstile } from '@marsidev/react-turnstile';

type LocationData = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

type PinLocation = {
  latitude: number;
  longitude: number;
};

function BusinessMap({
  selected,
  onSelect,
}: {
  selected: PinLocation | null;
  onSelect: (location: PinLocation) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;

    async function initializeMap() {
      const L = await import('leaflet');

      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
        maxZoom: 19,
      }).setView([30.3753, 69.3451], 5);

      mapRef.current = map;

      L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
          maxNativeZoom: 19,
        }
      ).addTo(map);

      map.on('click', (event: any) => {
        onSelectRef.current({
          latitude: event.latlng.lat,
          longitude: event.latlng.lng,
        });
      });

      setReady(true);

      setTimeout(() => {
        if (!cancelled) {
          map.invalidateSize();
        }
      }, 300);
    }

    initializeMap();

    return () => {
      cancelled = true;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!ready || !selected || !mapRef.current || !leafletRef.current) {
      return;
    }

    const L = leafletRef.current;
    const map = mapRef.current;

    const position: [number, number] = [
      selected.latitude,
      selected.longitude,
    ];

    if (!markerRef.current) {
      const icon = L.divIcon({
        className: '',
        html: `
          <div style="
            width:24px;
            height:24px;
            background:#dc2626;
            border:3px solid white;
            border-radius:50% 50% 50% 0;
            transform:rotate(-45deg);
            box-shadow:0 2px 6px #555;
          "></div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 24],
      });

      markerRef.current = L.marker(position, {
        draggable: true,
        icon,
      }).addTo(map);

      markerRef.current.on('dragend', () => {
        const point = markerRef.current.getLatLng();

        onSelectRef.current({
          latitude: point.lat,
          longitude: point.lng,
        });
      });
    } else {
      markerRef.current.setLatLng(position);
    }

    // GPS ملتے ہی نقشہ گلی اور محلے تک زوم کرے گا
    map.flyTo(position, 18, {
      animate: true,
      duration: 1.2,
    });

    setTimeout(() => {
      map.invalidateSize();
    }, 300);

  }, [selected, ready]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: 400,
        borderRadius: 10,
        border: '1px solid var(--line)',
        zIndex: 1,
        background: '#e5e7eb',
      }}
    />
  );
}

export default function SignupPage() {
  const [role, setRole] = useState<
  'buyer' | 'seller' | 'representative'
>('buyer');
  const [error, setError] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  
const [referralCode, setReferralCode] = useState('');
  
  const [registrationLocation, setRegistrationLocation] =
    useState<LocationData | null>(null);

  const [businessLocation, setBusinessLocation] =
    useState<LocationData | null>(null);

  const [businessPin, setBusinessPin] =
    useState<PinLocation | null>(null);

  const [registrationStatus, setRegistrationStatus] = useState('');
  const [businessStatus, setBusinessStatus] = useState('');
  const [loadingLocation, setLoadingLocation] = useState('');

  const selectBusinessPin = useCallback((location: PinLocation) => {
    setBusinessPin(location);
  }, []);

 useEffect(() => {
  const params = new URLSearchParams(window.location.search);

  setError(params.get('error') || '');

  setReferralCode(
    (params.get('ref') || '').toUpperCase()
  );
}, []);
  
  function captureLocation(type: 'registration' | 'business') {
    if (!navigator.geolocation) {
      const msg = 'آپ کے براؤزر میں GPS کی سہولت دستیاب نہیں۔';

      if (type === 'registration') setRegistrationStatus(msg);
      else setBusinessStatus(msg);

      return;
    }

    setLoadingLocation(type);

    const success = (position: GeolocationPosition) => {
      const location: LocationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };

      if (type === 'registration') {
        setRegistrationLocation(location);

        setRegistrationStatus(
          'رجسٹریشن کی لوکیشن کامیابی سے حاصل ہوگئی۔'
        );
      } else {
        setBusinessLocation(location);

        setBusinessPin({
          latitude: location.latitude,
          longitude: location.longitude,
        });

        setBusinessStatus(
          'دکان کی GPS لوکیشن حاصل ہوگئی۔ نقشہ خود آپ کی دکان پر زوم ہوگیا ہے۔ ضرورت ہو تو سرخ پن درست کرلیں۔'
        );
      }

      setLoadingLocation('');
    };

    const failure = (geoError: GeolocationPositionError) => {
      let msg = 'لوکیشن حاصل نہیں ہوسکی۔ دوبارہ کوشش کریں۔';

      if (geoError.code === 1) {
        msg = 'آپ نے GPS کی اجازت نہیں دی۔ براؤزر کی Location Permission فعال کریں۔';
      } else if (geoError.code === 2) {
        msg = 'آپ کے آلے کا مقام معلوم نہیں ہوسکا۔ GPS آن کرکے دوبارہ کوشش کریں۔';
      } else if (geoError.code === 3) {
        msg = 'GPS کا وقت ختم ہوگیا۔ دوبارہ کوشش کریں۔';
      }

      if (type === 'registration') setRegistrationStatus(msg);
      else setBusinessStatus(msg);

      setLoadingLocation('');
    };

    navigator.geolocation.getCurrentPosition(
      success,
      failure,
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0,
      }
    );
  }

  return (
    <main
      className="wrap"
      style={{ maxWidth: 680, padding: '34px 0 60px' }}
    >
      <Link href="/" className="textbutton">
        ← ہوم پیج
      </Link>

      <section
        style={{
          background: '#fff',
          border: '1px solid var(--line)',
          borderRadius: 18,
          padding: 24,
          marginTop: 16,
        }}
      >
        <span className="eyebrow">نیا اکاؤنٹ</span>

        <h1 style={{ fontSize: 28, marginBottom: 6 }}>
          بازار میں شامل ہوں
        </h1>

        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          بائر یا سیلر اکاؤنٹ بنائیں۔ سیلر اکاؤنٹ مصنوعات لسٹ کرنے سے
          پہلے ایڈمن کی تصدیق سے گزرے گا۔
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

        <form action={signUpAction} style={{ display: 'grid', gap: 13 }}>
          <label>
            پورا نام *
            <input name="full_name" required autoComplete="name" />
          </label>

          <label>
            موبائل نمبر
            <input
              name="phone"
              type="tel"
              placeholder="03XXXXXXXXX"
              autoComplete="tel"
            />
          </label>

          <label>
            ای میل *
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              dir="ltr"
            />
          </label>

          <label>
            پاس ورڈ (کم از کم 8 حروف) *
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              dir="ltr"
            />
          </label>

         <label>
  اکاؤنٹ کی قسم *
  <select
    name="role"
    required
    value={role}
    onChange={(e) =>
      setRole(
        e.target.value as
          | 'buyer'
          | 'seller'
          | 'representative'
      )
    }
  >
    <option value="buyer">
      بائر — ہول سیل مال خریدنا ہے
    </option>

    <option value="seller">
      سیلر — ہول سیل مال فروخت کرنا ہے
    </option>

    <option value="representative">
      نمائندہ — بازار کے لیے کام کرنا ہے
    </option>
  </select>
</label>

          <label>
            شہر
            <select name="city" defaultValue="">
              <option value="">شہر منتخب کریں</option>
              {[
                'کراچی',
                'لاہور',
                'اسلام آباد',
                'راولپنڈی',
                'پشاور',
                'کوئٹہ',
                'فیصل آباد',
                'ملتان',
                'حیدرآباد',
                'دیگر',
              ].map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
         {(role === 'buyer' || role === 'seller') && (
  <label>
    نمائندے کا ریفرل کوڈ (اگر موجود ہو)
    <input
      name="referral_code"
      type="text"
      value={referralCode}
      onChange={(e) =>
        setReferralCode(e.target.value.toUpperCase().trim())
      }
      placeholder="مثلاً BAZ-REP-XXXXXXXXXXXX"
      maxLength={30}
      dir="ltr"
    />
    <small style={{ color: 'var(--muted)' }}>
      اگر نمائندے کے لنک سے آئے ہیں تو یہ کوڈ خود درج ہوجائے گا۔
    </small>
  </label>
)} 
{role === 'representative' && (
  <fieldset
    style={{
      border: '1px solid var(--line)',
      borderRadius: 12,
      padding: 14,
      display: 'grid',
      gap: 12,
    }}
  >
    <legend style={{ fontWeight: 700, padding: '0 8px' }}>
      بازار کے نمائندے کی معلومات
    </legend>

    <p style={{ color: 'var(--muted)', lineHeight: 1.8 }}>
      نمائندے کی رجسٹریشن ایڈمن کی منظوری سے مشروط ہے۔
      شناختی کارڈ کی معلومات نجی رکھی جائیں گی۔
    </p>

    <label>
      شناختی کارڈ نمبر (13 ہندسے) *
      <input
        name="cnic_number"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{13}"
        minLength={13}
        maxLength={13}
        placeholder="3520212345671"
        required
        dir="ltr"
      />
    </label>

    <label>
      شناختی کارڈ کا فرنٹ حصہ *
      <input
        type="file"
        name="cnic_front"
        accept="image/jpeg,image/png"
        required
      />
    </label>

    <label>
      شناختی کارڈ کا بیک حصہ *
      <input
        type="file"
        name="cnic_back"
        accept="image/jpeg,image/png"
        required
      />
    </label>

    <p style={{ color: 'var(--muted)', fontSize: 12 }}>
      دونوں تصاویر JPG یا PNG میں ہوں اور ہر تصویر کا
      سائز 5MB سے زیادہ نہ ہو۔
    </p>

    <p style={{ color: '#b45309', fontWeight: 600 }}>
      نوٹ: ایڈمن کی منظوری تک نمائندے کا اکاؤنٹ زیرِ انتظار رہے گا۔
    </p>
  </fieldset>
)}
          <fieldset
            style={{
              border: '1px solid var(--line)',
              borderRadius: 12,
              padding: 14,
              display: 'grid',
              gap: 12,
            }}
          >
            <legend style={{ fontWeight: 700, padding: '0 8px' }}>
              سیلر کی معلومات
            </legend>

            <label>
              کاروبار / دکان کا نام
              <input name="business_name" />
            </label>

            <label>
              کاروبار کی قسم
              <input
                name="business_type"
                placeholder="مثلاً گارمنٹس، کریانہ، الیکٹرانکس"
              />
            </label>

            <label>
              کاروبار کا مکمل پتہ
              <textarea name="address" rows={3} />
            </label>
          </fieldset>

          <fieldset
            style={{
              border: '1px solid var(--line)',
              borderRadius: 12,
              padding: 14,
              display: 'grid',
              gap: 12,
            }}
          >
            <legend style={{ fontWeight: 700, padding: '0 8px' }}>
              سیلر کی GPS لوکیشن کی تصدیق
            </legend>

            <p style={{ color: 'var(--muted)', lineHeight: 1.8, margin: 0 }}>
              دھوکہ دہی سے بچاؤ اور کاروباری تصدیق کے لیے دونوں مقامات
              محفوظ کیے جائیں گے۔ آپ کی GPS لوکیشن عوامی کیٹلاگ میں
              نہیں دکھائی جائے گی۔
            </p>

            <input
              type="hidden"
              name="registration_latitude"
              value={registrationLocation?.latitude ?? ''}
            />

            <input
              type="hidden"
              name="registration_longitude"
              value={registrationLocation?.longitude ?? ''}
            />

            <input
              type="hidden"
              name="registration_accuracy_m"
              value={registrationLocation?.accuracy ?? ''}
            />

            <input
              type="hidden"
              name="business_latitude"
              value={businessLocation?.latitude ?? ''}
            />

            <input
              type="hidden"
              name="business_longitude"
              value={businessLocation?.longitude ?? ''}
            />

            <input
              type="hidden"
              name="business_accuracy_m"
              value={businessLocation?.accuracy ?? ''}
            />

            <input
              type="hidden"
              name="business_pin_latitude"
              value={businessPin?.latitude ?? ''}
            />

            <input
              type="hidden"
              name="business_pin_longitude"
              value={businessPin?.longitude ?? ''}
            />

            <div
              style={{
                border: '1px solid var(--line)',
                borderRadius: 9,
                padding: 12,
              }}
            >
              <b>1۔ رجسٹریشن کے وقت آپ کی موجودہ لوکیشن</b>

              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                جہاں آپ اس وقت بیٹھ کر اکاؤنٹ بنا رہے ہیں۔
              </p>

              <button
                type="button"
                className="outline"
                disabled={loadingLocation !== ''}
                onClick={() => captureLocation('registration')}
              >
                {loadingLocation === 'registration'
                  ? 'لوکیشن حاصل ہو رہی ہے...'
                  : 'میری موجودہ لوکیشن حاصل کریں'}
              </button>

              {registrationStatus && (
                <p
                  role="status"
                  style={{
                    color: registrationLocation ? 'green' : '#b42318',
                  }}
                >
                  {registrationStatus}
                </p>
              )}

              {registrationLocation && (
                <small>
                  GPS درستگی: تقریباً{' '}
                  {Math.round(registrationLocation.accuracy)} میٹر
                </small>
              )}
            </div>

            <div
              style={{
                border: '1px solid var(--line)',
                borderRadius: 9,
                padding: 12,
              }}
            >
              <b>2۔ دکان / گودام کی لوکیشن</b>

              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                یہ بٹن دکان یا گودام پر موجود ہو کر دبائیں۔
              </p>

              <button
                type="button"
                className="outline"
                disabled={loadingLocation !== ''}
                onClick={() => captureLocation('business')}
              >
                {loadingLocation === 'business'
                  ? 'لوکیشن حاصل ہو رہی ہے...'
                  : 'دکان / گودام کی لوکیشن حاصل کریں'}
              </button>

              {businessStatus && (
                <p
                  role="status"
                  style={{
                    color: businessLocation ? 'green' : '#b42318',
                  }}
                >
                  {businessStatus}
                </p>
              )}

              {businessLocation && (
                <small>
                  GPS درستگی: تقریباً{' '}
                  {Math.round(businessLocation.accuracy)} میٹر
                </small>
              )}
            </div>

            <div
              style={{
                border: '1px solid var(--line)',
                borderRadius: 9,
                padding: 12,
              }}
            >
              <b>3۔ نقشے پر دکان یا گودام کا صحیح مقام منتخب کریں</b>

              <p
                style={{
                  color: 'var(--muted)',
                  fontSize: 13,
                  lineHeight: 1.8,
                }}
              >
                پہلے دکان کی GPS لوکیشن حاصل کریں۔ نقشہ خود آپ کی
                دکان پر زوم ہوگا۔ پھر ضرورت کے مطابق سرخ پن کو
                ماؤس یا انگلی سے گھسیٹ کر درست جگہ پر رکھیں۔
              </p>

              <BusinessMap
                selected={businessPin}
                onSelect={selectBusinessPin}
              />

              {businessPin ? (
                <p
                  role="status"
                  style={{ color: 'green', fontSize: 13 }}
                >
                  نقشے کا پن منتخب ہوگیا ہے۔
                  <br />
                  Latitude: {businessPin.latitude.toFixed(6)}
                  <br />
                  Longitude: {businessPin.longitude.toFixed(6)}
                </p>
              ) : (
                <p style={{ color: '#b42318', fontSize: 13 }}>
                  ابھی نقشے پر دکان کا پن منتخب نہیں کیا گیا۔
                </p>
              )}
            </div>

            <p
              style={{
                fontSize: 12,
                color: 'var(--muted)',
                lineHeight: 1.8,
              }}
            >
              نوٹ: GPS کی اجازت دینا ضروری ہے۔ نقشے کا پن دکان کی
              جگہ کی نشاندہی کے لیے ہے؛ ایڈمن دیگر دستاویزات اور
              شواہد بھی چیک کرے گا۔
            </p>
          </fieldset>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              padding: '10px 0',
            }}
          >
            <Turnstile
              siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
              onSuccess={(token) => setCaptchaToken(token)}
              onExpire={() => setCaptchaToken('')}
              onError={() => setCaptchaToken('')}
            />
          </div>

          {!captchaToken && (
            <p
              role="status"
              style={{
                color: '#b45309',
                fontSize: 13,
                textAlign: 'center',
              }}
            >
              اکاؤنٹ بنانے سے پہلے سیکیورٹی چیک مکمل کریں۔
            </p>
          )}

          <button
            className="primary"
            type="submit"
            disabled={!captchaToken}
            style={{ width: '100%', padding: 14 }}
          >
            اکاؤنٹ بنائیں
          </button>
        </form>

        <p style={{ marginTop: 18 }}>
          پہلے سے اکاؤنٹ ہے؟{' '}
          <Link
            href="/login"
            style={{ color: 'var(--green)', fontWeight: 700 }}
          >
            لاگ اِن کریں
          </Link>
        </p>
      </section>
    </main>
  );
}
