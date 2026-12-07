'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { signUpAction } from '@/app/auth/actions';

type LocationData = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

export default function SignupPage() {
  const [error, setError] = useState('');
  const [registrationLocation, setRegistrationLocation] = useState<LocationData | null>(null);
  const [businessLocation, setBusinessLocation] = useState<LocationData | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState('');
  const [businessStatus, setBusinessStatus] = useState('');
  const [loadingLocation, setLoadingLocation] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setError(params.get('error') || '');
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
      const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };

      if (type === 'registration') {
        setRegistrationLocation(location);
        setRegistrationStatus('رجسٹریشن کی لوکیشن کامیابی سے حاصل ہوگئی۔');
      } else {
        setBusinessLocation(location);
        setBusinessStatus('دکان / گودام کی لوکیشن کامیابی سے حاصل ہوگئی۔');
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

    navigator.geolocation.getCurrentPosition(success, failure, {
      enableHighAccuracy: true,
      timeout: 30000,
      maximumAge: 0,
    });
  }

  return (
    <main className="wrap" style={{ maxWidth: 680, padding: '34px 0 60px' }}>
      <Link href="/" className="textbutton">← ہوم پیج</Link>

      <section style={{
        background: '#fff',
        border: '1px solid var(--line)',
        borderRadius: 18,
        padding: 24,
        marginTop: 16
      }}>
        <span className="eyebrow">نیا اکاؤنٹ</span>
        <h1 style={{ fontSize: 28, marginBottom: 6 }}>بازار میں شامل ہوں</h1>

        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          بائر یا سیلر اکاؤنٹ بنائیں۔ سیلر اکاؤنٹ مصنوعات لسٹ کرنے سے پہلے ایڈمن کی تصدیق سے گزرے گا۔
        </p>

        {error && (
          <p role="alert" style={{
            background: '#fff0ed',
            color: '#9a3020',
            padding: 12,
            borderRadius: 8
          }}>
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
            <input name="phone" type="tel" placeholder="03XXXXXXXXX" autoComplete="tel" />
          </label>

          <label>
            ای میل *
            <input name="email" type="email" required autoComplete="email" dir="ltr" />
          </label>

          <label>
            پاس ورڈ (کم از کم 8 حروف) *
            <input name="password" type="password" minLength={8} required autoComplete="new-password" dir="ltr" />
          </label>

          <label>
            اکاؤنٹ کی قسم *
            <select name="role" required defaultValue="buyer">
              <option value="buyer">بائر — ہول سیل مال خریدنا ہے</option>
              <option value="seller">سیلر — ہول سیل مال فروخت کرنا ہے</option>
            </select>
          </label>

          <label>
            شہر
            <select name="city" defaultValue="">
              <option value="">شہر منتخب کریں</option>
              {['کراچی','لاہور','اسلام آباد','راولپنڈی','پشاور','کوئٹہ','فیصل آباد','ملتان','حیدرآباد','دیگر'].map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </label>

          <fieldset style={{
            border: '1px solid var(--line)',
            borderRadius: 12,
            padding: 14,
            display: 'grid',
            gap: 12
          }}>
            <legend style={{ fontWeight: 700, padding: '0 8px' }}>
              سیلر کی معلومات
            </legend>

            <label>
              کاروبار / دکان کا نام
              <input name="business_name" />
            </label>

            <label>
              کاروبار کی قسم
              <input name="business_type" placeholder="مثلاً گارمنٹس، کریانہ، الیکٹرانکس" />
            </label>

            <label>
              کاروبار کا مکمل پتہ
              <textarea name="address" rows={3} />
            </label>
          </fieldset>

          <fieldset style={{
            border: '1px solid var(--line)',
            borderRadius: 12,
            padding: 14,
            display: 'grid',
            gap: 12
          }}>
            <legend style={{ fontWeight: 700, padding: '0 8px' }}>
              سیلر کی GPS لوکیشن کی تصدیق
            </legend>

            <p style={{ color: 'var(--muted)', lineHeight: 1.8, margin: 0 }}>
              دھوکہ دہی سے بچاؤ اور کاروباری تصدیق کے لیے دونوں مقامات محفوظ کیے جائیں گے۔
              آپ کی GPS لوکیشن عوامی کیٹلاگ میں نہیں دکھائی جائے گی۔
            </p>

            <input type="hidden" name="registration_latitude" value={registrationLocation?.latitude ?? ''} />
            <input type="hidden" name="registration_longitude" value={registrationLocation?.longitude ?? ''} />
            <input type="hidden" name="registration_accuracy_m" value={registrationLocation?.accuracy ?? ''} />

            <input type="hidden" name="business_latitude" value={businessLocation?.latitude ?? ''} />
            <input type="hidden" name="business_longitude" value={businessLocation?.longitude ?? ''} />
            <input type="hidden" name="business_accuracy_m" value={businessLocation?.accuracy ?? ''} />

            <div style={{ border: '1px solid var(--line)', borderRadius: 9, padding: 12 }}>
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
                {loadingLocation === 'registration' ? 'لوکیشن حاصل ہو رہی ہے...' : 'میری موجودہ لوکیشن حاصل کریں'}
              </button>
              {registrationStatus && <p role="status" style={{ color: registrationLocation ? 'green' : '#b42318' }}>{registrationStatus}</p>}
              {registrationLocation && (
                <small>GPS درستگی: تقریباً {Math.round(registrationLocation.accuracy)} میٹر</small>
              )}
            </div>

            <div style={{ border: '1px solid var(--line)', borderRadius: 9, padding: 12 }}>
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
                {loadingLocation === 'business' ? 'لوکیشن حاصل ہو رہی ہے...' : 'دکان / گودام کی لوکیشن حاصل کریں'}
              </button>
              {businessStatus && <p role="status" style={{ color: businessLocation ? 'green' : '#b42318' }}>{businessStatus}</p>}
              {businessLocation && (
                <small>GPS درستگی: تقریباً {Math.round(businessLocation.accuracy)} میٹر</small>
              )}
            </div>

            <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.8 }}>
              نوٹ: GPS کی اجازت دینا ضروری ہے۔ اگر آپ دکان پر موجود نہیں تو پہلے دکان پر جا کر اس کی لوکیشن حاصل کریں۔
            </p>
          </fieldset>

          <button className="primary" type="submit" style={{ width: '100%', padding: 14 }}>
            اکاؤنٹ بنائیں
          </button>
        </form>

        <p style={{ marginTop: 18 }}>
          پہلے سے اکاؤنٹ ہے؟{' '}
          <Link href="/login" style={{ color: 'var(--green)', fontWeight: 700 }}>
            لاگ اِن کریں
          </Link>
        </p>
      </section>
    </main>
  );
}
