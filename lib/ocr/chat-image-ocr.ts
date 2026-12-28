import { createWorker } from 'tesseract.js';

type OCRWorker = Awaited<ReturnType<typeof createWorker>>;

let workerPromise: Promise<OCRWorker> | null = null;
let recognitionQueue: Promise<void> = Promise.resolve();

async function getOCRWorker(): Promise<OCRWorker> {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
  workerPath: './node_modules/tesseract.js/src/worker-script/node/index.js',
  cachePath: '/tmp/tesseract-cache',
     logger: (progress) => {
  console.log(
    'OCR STATUS:',
    progress.status,
    'PROGRESS:',
    Math.round(progress.progress * 100) + '%'
  );
},
    }).catch((error) => {
      workerPromise = null;
      throw error;
    });
  }

  return workerPromise;
}

export async function containsPakistaniPhone(
  imageBuffer: Buffer
): Promise<boolean> {
  let release!: () => void;

  const previousTask = recognitionQueue;

  recognitionQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previousTask;

  try {
    const worker = await getOCRWorker();

    const result = await worker.recognize(imageBuffer);

    let text = result.data.text || '';

    // اردو اور عربی ہندسوں کو انگریزی میں تبدیل کریں
    text = text.replace(/[۰-۹٠-٩]/g, (digit) => {
      return String(
        '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10
      );
    });

    // ہر لائن میں پاکستانی موبائل نمبر تلاش کریں
    return text.split(/\r?\n/).some((line) => {
      const digits = line.replace(/\D/g, '');

      return /(?:03\d{9}|923\d{9}|00923\d{9})/.test(
        digits
      );
    });
  } finally {
    release();
  }
}
