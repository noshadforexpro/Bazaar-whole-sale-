'use client';

import { useState } from 'react';

export default function OCRTestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');

  async function runTest() {
    if (!file) {
      setResult('پہلے تصویر منتخب کریں۔');
      return;
    }

    setLoading(true);
    setResult('OCR تصویر پڑھ رہا ہے، براہ کرم انتظار کریں...');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch('/api/ocr-test', {
        method: 'POST',
        body: formData,
      });

     const responseText = await response.text();

let data: any;

try {
  data = JSON.parse(responseText);
} catch {
  setResult(
    'سرور کا جواب JSON نہیں ہے۔ HTTP Status: ' +
      response.status +
      '\n' +
      responseText.slice(0, 500)
  );
  return;
}

      if (!response.ok) {
        setResult(data.error || 'ٹیسٹ ناکام ہو گیا۔');
      } else {
        setResult(data.message);
      }
    } catch (error) {
      console.error('OCR test request failed:', error);

      setResult(
        'اصل خرابی: ' +
          (error instanceof Error ? error.message : String(error))
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 500,
        margin: '40px auto',
        padding: 20,
        fontFamily: 'sans-serif',
      }}
    >
      <h1>بازار OCR ٹیسٹ</h1>

      <p>صرف ٹیسٹ کے لیے تصویر منتخب کریں۔</p>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          setFile(e.target.files?.[0] || null);
          setResult('');
        }}
      />

      <button
        onClick={runTest}
        disabled={!file || loading}
        style={{
          display: 'block',
          marginTop: 20,
          padding: '12px 25px',
          background: '#176b4b',
          color: 'white',
          border: 0,
          borderRadius: 8,
          cursor: 'pointer',
        }}
      >
        {loading ? 'ٹیسٹ جاری ہے...' : 'OCR ٹیسٹ کریں'}
      </button>

      {result && (
        <p
          style={{
            marginTop: 25,
            padding: 15,
            background: '#f1f5f9',
            borderRadius: 8,
            lineHeight: 2,
          }}
        >
          {result}
        </p>
      )}
    </main>
  );
}
