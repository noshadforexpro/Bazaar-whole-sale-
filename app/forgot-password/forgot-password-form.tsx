
'use client';

import { useState } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import { resetPasswordAction } from '@/app/auth/actions';

export default function ForgotPasswordForm() {
  const [captchaToken, setCaptchaToken] = useState('');

  return (
    <form action={resetPasswordAction} style={{ display: 'grid', gap: 14 }}>
      <label>
        ای میل
        <input
          name="email"
          type="email"
          required
          dir="ltr"
          autoComplete="email"
        />
      </label>

      <Turnstile
        siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
        onSuccess={(token) => setCaptchaToken(token)}
        onExpire={() => setCaptchaToken('')}
        onError={() => setCaptchaToken('')}
      />

      {!captchaToken && (
        <p style={{ color: '#9a3020', fontSize: 13 }}>
          براہ کرم سیکیورٹی چیک مکمل کریں۔
        </p>
      )}

      <button
        className="primary"
        type="submit"
        disabled={!captchaToken}
      >
        Reset Link بھیجیں
      </button>
    </form>
  );
}
