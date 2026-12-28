'use client';

import { useState } from 'react';

export default function OCRTestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [progress, setProgress] = useState('');

  async function runTest() {
    if (!file) {
      setResult('پہلے تصویر منتخب کریں۔');
      return;
    }

    setLoading(true);
    setResult('');
    setProgress('OCR سسٹم لوڈ ہو رہا ہے...');

    try {
      // Tesseract کو صرف براؤزر میں لوڈ کریں
      const { createWorker } = await import('tesseract.js');

      const worker = await createWorker('eng', 1, {
        workerPath:
          'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js',

        corePath:
          'https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0',

        langPath:
          'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int',

        logger: (message) => {
          setProgress(
            message.status +
              ' — ' +
              Math.round((message.progress || 0) * 100) +
              '%'
          );
        },
      });

      try {
        setProgress('تصویر پڑھی جا رہی ہے...');

        const response = await worker.recognize(file);

        let text = response.data.text || '';

        // اردو اور عربی ہندسوں کو انگریزی میں تبدیل کریں
        text = text.replace(/[۰-۹٠-٩]/g, (digit) => {
          return String(
            '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10
          );
        });

        // پاکستانی موبائل نمبر تلاش کریں
        const hasPhoneNumber = text
          .split(/\r?\n/)
          .some((line) => {
            const digits = line.replace(/\D/g, '');

            return /(?:03\d{9}|923\d{9}|00923\d{9})/.test(
              digits
            );
          });

       setResult(
  (hasPhoneNumber
    ? 'تصویر میں ممکنہ پاکستانی موبائل نمبر ملا ہے۔'
    : 'تصویر میں پاکستانی موبائل نمبر نہیں ملا۔') +
    '\n\nOCR نے تصویر سے یہ متن پڑھا ہے:\n\n' +
    (text || 'کوئی متن نہیں پڑھا گیا۔')
);

        setProgress('ٹیسٹ مکمل ہو گیا۔');
      } finally {
        await worker.terminate();
      }
    } catch (error) {
      console.error('Browser OCR error:', error);

      setResult(
        'OCR میں خرابی: ' +
          (error instanceof Error
            ? error.message
            : String(error))
      );

      setProgress('ٹیسٹ مکمل نہیں ہو سکا۔');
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
      <h1>بازار OCR براؤزر ٹیسٹ</h1>

      <p>
        تصویر آپ کے براؤزر میں پڑھی جائے گی۔
        یہ ٹیسٹ تصویر کو OCR کے لیے Vercel سرور پر نہیں بھیجتا۔
      </p>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          setFile(e.target.files?.[0] || null);
          setResult('');
          setProgress('');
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
        {loading ? 'OCR ٹیسٹ جاری ہے...' : 'OCR ٹیسٹ کریں'}
      </button>

      {progress && (
        <p
          style={{
            marginTop: 20,
            lineHeight: 2,
          }}
        >
          **پیش رفت:** {progress}
        </p>
      )}

      {result && (
        <p
          style={{
            marginTop: 20,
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
