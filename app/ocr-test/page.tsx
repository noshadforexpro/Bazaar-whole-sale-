'use client';

import { useState } from 'react';

function prepareImage(
  image: ImageBitmap,
  startY: number,
  cropHeight: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');

  const scale = 2;

  canvas.width = image.width * scale;
  canvas.height = cropHeight * scale;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('تصویر تیار نہیں ہو سکی۔');
  }

  context.drawImage(
    image,
    0,
    startY,
    image.width,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height
  );

  // تصویر کو زیادہ واضح بنائیں
  const imageData = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );

  const pixels = imageData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const gray =
      0.299 * pixels[i] +
      0.587 * pixels[i + 1] +
      0.114 * pixels[i + 2];

    const contrast = (gray - 128) * 1.5 + 128;

    const value = Math.max(
      0,
      Math.min(255, contrast)
    );

    pixels[i] = value;
    pixels[i + 1] = value;
    pixels[i + 2] = value;
  }

  context.putImageData(imageData, 0, 0);

  return canvas;
}

function normalizeDigits(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (digit) => {
    return String(
      '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10
    );
  });
}

function findPakistaniNumbers(text: string): string[] {
  const normalized = normalizeDigits(text);

  const found = new Set<string>();

  // ہر لائن میں الگ الگ نمبر تلاش کریں
  for (const line of normalized.split(/\r?\n/)) {
    const groups = line.match(
      /[0-9][0-9\s().+-]{8,25}[0-9]/g
    ) || [];

    for (const group of groups) {
      const digits = group.replace(/\D/g, '');

      // ممکنہ پاکستانی موبائل نمبر
      for (let i = 0; i < digits.length; i++) {
        const candidate = digits.slice(i, i + 11);

        if (/^03\d{9}$/.test(candidate)) {
          found.add(candidate);
        }
      }

      // بین الاقوامی فارمیٹ
      for (let i = 0; i < digits.length; i++) {
        const candidate = digits.slice(i, i + 13);

        if (/^00923\d{9}$/.test(candidate)) {
          found.add('0' + candidate.slice(4));
        }
      }

      for (let i = 0; i < digits.length; i++) {
        const candidate = digits.slice(i, i + 12);

        if (/^923\d{9}$/.test(candidate)) {
          found.add('0' + candidate.slice(2));
        }
      }
    }
  }

  return Array.from(found);
}

export default function OCRTestPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [progress, setProgress] = useState('');
  const [recognizedText, setRecognizedText] = useState('');

  async function runTest() {
    if (!file) {
      setResult('پہلے تصویر منتخب کریں۔');
      return;
    }

    setLoading(true);
    setResult('');
    setRecognizedText('');
    setProgress('OCR سسٹم لوڈ ہو رہا ہے...');

    let worker: any = null;
    let image: ImageBitmap | null = null;

    try {
      const { createWorker } = await import('tesseract.js');

      worker = await createWorker('eng', 1, {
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

      await worker.setParameters({
        tessedit_pageseg_mode: '11',
      });

      image = await createImageBitmap(file);

      const height = image.height;
      const cropHeight = Math.ceil(height * 0.4);

      const sections = [
        {
          name: 'پوری تصویر',
          y: 0,
          h: height,
        },
        {
          name: 'پہلا حصہ',
          y: 0,
          h: cropHeight,
        },
        {
          name: 'دوسرا حصہ',
          y: Math.floor(height * 0.2),
          h: cropHeight,
        },
        {
          name: 'تیسرا حصہ',
          y: Math.floor(height * 0.4),
          h: cropHeight,
        },
        {
          name: 'آخری حصہ',
          y: height - cropHeight,
          h: cropHeight,
        },
      ];

      const allText: string[] = [];

      for (let i = 0; i < sections.length; i++) {
        const section = sections[i];

        setProgress(
          section.name + ' پڑھا جا رہا ہے...'
        );

        const canvas = prepareImage(
          image,
          section.y,
          section.h
        );

        const response = await worker.recognize(canvas);

        allText.push(response.data.text || '');
      }

      const finalText = allText.join('\n');

      setRecognizedText(finalText);

      const numbers = findPakistaniNumbers(finalText);

      if (numbers.length > 0) {
        setResult(
          'پاکستانی موبائل نمبر مل گئے:\n' +
            numbers.join('\n')
        );
      } else {
        setResult(
          'پاکستانی موبائل نمبر نہیں ملا۔ تصویر کا متن نیچے دیکھیں۔'
        );
      }

      setProgress('ٹیسٹ مکمل ہو گیا۔');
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
      if (image) {
        image.close();
      }

      if (worker) {
        await worker.terminate();
      }

      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 550,
        margin: '35px auto',
        padding: 20,
        fontFamily: 'sans-serif',
      }}
    >
      <h1>بازار OCR ٹیسٹ</h1>

      <p>
        تصویر کے مختلف حصے الگ الگ پڑھ کر پاکستانی
        موبائل نمبر تلاش کیے جائیں گے۔
      </p>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          setFile(e.target.files?.[0] || null);
          setResult('');
          setProgress('');
          setRecognizedText('');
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
        <p style={{ marginTop: 20, lineHeight: 2 }}>
          پیش رفت: {progress}
        </p>
      )}

      {result && (
        <pre
          style={{
            marginTop: 20,
            padding: 15,
            background: '#f1f5f9',
            borderRadius: 8,
            whiteSpace: 'pre-wrap',
            lineHeight: 2,
            fontFamily: 'sans-serif',
          }}
        >
          {result}
        </pre>
      )}

      {recognizedText && (
        <details style={{ marginTop: 20 }}>
          <summary>OCR کا مکمل پڑھا ہوا متن دیکھیں</summary>

          <pre
            style={{
              whiteSpace: 'pre-wrap',
              direction: 'ltr',
              textAlign: 'left',
              background: '#f1f5f9',
              padding: 12,
              borderRadius: 8,
              marginTop: 10,
            }}
          >
            {recognizedText}
          </pre>
        </details>
      )}
    </main>
  );
}
