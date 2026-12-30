'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Send,
  RefreshCw,
  ShieldCheck,
  MessageCircle,
  Headset,
  ChevronLeft,
  ImagePlus,
  Loader2,
  Handshake,
  CheckCircle,
  XCircle,
  ShoppingCart,
  Tag,
} from 'lucide-react';

type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  attachments: string[];
  moderation_status: string;
  created_at: string;
};

type DealOffer = {
  id: string;
  conversation_id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  offer_price_paisa: number;
  status: 'pending' | 'accepted' | 'rejected' | 'superseded' | 'ordered';
  accepted_at: string | null;
  order_id: string | null;
  created_at: string;
  updated_at: string;
};

type ShippingForm = {
  quantity: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string;
  buyer_note: string;
};

const money = (paisa: number) =>
  new Intl.NumberFormat('ur-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(paisa / 100);

const statusLabel: Record<string, string> = {
  pending: 'خریدار کے جواب کا انتظار',
  accepted: 'قیمت قبول ہو گئی',
  rejected: 'آفر مسترد ہو گئی',
  superseded: 'نئی آفر کی وجہ سے ختم',
  ordered: 'آرڈر بن چکا ہے',
};
function normalizeOcrDigits(value: string): string {
  const digits = '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩';

  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const index = digits.indexOf(digit);
    return String(index % 10);
  });
}

function findPakistaniNumbers(text: string): string[] {
  const normalized = normalizeOcrDigits(text);
  const found = new Set<string>();

  for (const line of normalized.split(/\r?\n/)) {
    const candidates =
      line.match(/[0-9][0-9\s().+-]{8,25}[0-9]/g) ?? [];

    for (const candidate of candidates) {
      const digits = candidate.replace(/\D/g, '');

      if (/^03\d{9}$/.test(digits)) {
        found.add(digits);
      } else if (/^00923\d{9}$/.test(digits)) {
        found.add('0' + digits.slice(4));
      } else if (/^923\d{9}$/.test(digits)) {
        found.add('0' + digits.slice(2));
      }
    }
  }

  return Array.from(found);
}

function prepareOcrCanvas(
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
    throw new Error('تصویر کی جانچ کے لیے Canvas تیار نہیں ہو سکا۔');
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

  const imageData = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );

  const pixels = imageData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const gray =
      pixels[i] * 0.299 +
      pixels[i + 1] * 0.587 +
      pixels[i + 2] * 0.114;

    const contrast = Math.max(
      0,
      Math.min(255, (gray - 128) * 1.5 + 128)
    );

    pixels[i] = contrast;
    pixels[i + 1] = contrast;
    pixels[i + 2] = contrast;
  }

  context.putImageData(imageData, 0, 0);

  return canvas;
}
export default function ChatPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const conversationId = params.id;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [supportLoading, setSupportLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  const [offers, setOffers] = useState<DealOffer[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [userRole, setUserRole] = useState('');
  const [offersLoading, setOffersLoading] = useState(true);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerSending, setOfferSending] = useState(false);
  const [offerActionId, setOfferActionId] = useState('');
  const [orderOfferId, setOrderOfferId] = useState('');
  const [orderSending, setOrderSending] = useState(false);

  const [shipping, setShipping] = useState<ShippingForm>({
    quantity: '1',
    shipping_name: '',
    shipping_phone: '',
    shipping_address: '',
    shipping_city: '',
    buyer_note: '',
  });

  const messagesRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageUrlsRef = useRef<Record<string, string>>({});
  const latestMessagesRef = useRef<ChatMessage[]>([]);
  const shouldAutoScrollRef = useRef(false);

  const refreshImageUrls = useCallback(
    async (messageList: ChatMessage[], force = false) => {
      const paths = Array.from(
        new Set(messageList.flatMap((item) => item.attachments ?? []))
      );

      const pathsToLoad = paths.filter(
        (path) => force || !imageUrlsRef.current[path]
      );

      if (pathsToLoad.length === 0) return;

      const results = await Promise.all(
        pathsToLoad.map(async (path) => {
          try {
            const response = await fetch(
              `/api/conversations/${conversationId}/attachments?path=${encodeURIComponent(path)}`,
              { cache: 'no-store' }
            );

            if (!response.ok) return null;

            const result = await response.json();

            if (!result.success || !result.url) return null;

            return { path, url: result.url as string };
          } catch {
            return null;
          }
        })
      );

      const updated = { ...imageUrlsRef.current };

      for (const result of results) {
        if (result) updated[result.path] = result.url;
      }

      imageUrlsRef.current = updated;
      setImageUrls(updated);
    },
    [conversationId]
  );

  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages`,
        { cache: 'no-store' }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'گفتگو حاصل نہیں ہو سکی۔');
        return;
      }

      const loadedMessages: ChatMessage[] = result.messages ?? [];
      const previousMessages = latestMessagesRef.current;
      const messagesChanged =
        loadedMessages.length !== previousMessages.length ||
        loadedMessages.some(
          (item, index) => item.id !== previousMessages[index]?.id
        );

      if (messagesChanged) {
        const container = messagesRef.current;
        const distanceFromBottom = container
          ? container.scrollHeight - container.scrollTop - container.clientHeight
          : 0;
        const isNearBottom = !container || distanceFromBottom < 100;

        // پہلی مرتبہ چیٹ کھلے تو نیچے جائیں؛ بعد میں صرف اسی وقت
        // نیچے رہیں جب صارف پہلے ہی تازہ ترین پیغامات دیکھ رہا ہو۔
        shouldAutoScrollRef.current =
          previousMessages.length === 0 || isNearBottom;

        latestMessagesRef.current = loadedMessages;
        setMessages(loadedMessages);
      }

      await refreshImageUrls(loadedMessages);
    } catch {
      setNotice('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setLoading(false);
    }
  }, [conversationId, router, refreshImageUrls]);

  const loadOffers = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/offers`,
        { cache: 'no-store' }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'قیمت کی آفرز حاصل نہیں ہو سکیں۔');
        return;
      }

      setOffers(result.offers ?? []);
      setCurrentUserId(result.currentUserId ?? '');
      setUserRole(result.role ?? '');
    } catch {
      setNotice('قیمت کی آفرز حاصل کرنے میں مسئلہ پیش آیا۔');
    } finally {
      setOffersLoading(false);
    }
  }, [conversationId, router]);

  useEffect(() => {
    loadMessages();
    loadOffers();

    const messageInterval = setInterval(loadMessages, 5000);
    const offerInterval = setInterval(loadOffers, 5000);

    return () => {
      clearInterval(messageInterval);
      clearInterval(offerInterval);
    };
  }, [loadMessages, loadOffers]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshImageUrls(latestMessagesRef.current, true);
    }, 240000);

    return () => clearInterval(interval);
  }, [refreshImageUrls]);

  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;

    const container = messagesRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'auto',
      });
    }

    shouldAutoScrollRef.current = false;
  }, [messages]);

  const handleMessageChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setMessage(e.target.value);

    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 100)}px`;
  };

  const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const content = message.trim();

    if (!content || sending || uploadingImage) return;

    try {
      setSending(true);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'پیغام نہیں بھیجا جا سکا۔');
        return;
      }

      setMessage('');

      if (textareaRef.current) {
        textareaRef.current.style.height = '42px';
      }

      await loadMessages();
    } catch {
      setNotice('پیغام بھیجنے میں مسئلہ پیش آیا۔');
    } finally {
      setSending(false);
    }
  };

const handleImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setNotice('صرف JPG، PNG اور WebP تصاویر کی اجازت ہے۔');
      e.target.value = '';
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setNotice('تصویر خالی ہے یا 5 MB سے بڑی ہے۔');
      e.target.value = '';
      return;
    }

    let worker: any = null;
    let bitmap: ImageBitmap | null = null;

    try {
      setUploadingImage(true);
      setNotice('تصویر کا متن چیک کیا جا رہا ہے...');

      // Tesseract کو براؤزر میں ہی لوڈ کریں
      const { createWorker } = await import('tesseract.js');

      worker = await createWorker('eng', 1, {
        workerPath:
          'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js',
        corePath:
          'https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0',
        langPath:
          'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
        logger: (info: any) => {
          if (info.status) {
            const percent = Math.round(
              (info.progress || 0) * 100
            );

            setNotice(
              `تصویر کی جانچ جاری ہے: ${info.status} ${percent}%`
            );
          }
        },
      });

      // تصویر کو براؤزر میں کھولیں
      bitmap = await createImageBitmap(file);

      const width = bitmap.width;
      const height = bitmap.height;

      if (!width || !height) {
        throw new Error('تصویر پڑھی نہیں جا سکی۔');
      }

      const cropHeight = Math.ceil(height * 0.4);

      const cropStarts = [
        0,
        Math.floor(height * 0.2),
        Math.floor(height * 0.4),
        height - cropHeight,
      ];

      const recognizedTexts: string[] = [];

      // پہلے پوری اصل تصویر چیک کریں
      setNotice('پوری تصویر میں نمبر تلاش کیے جا رہے ہیں...');

      const fullResult = await worker.recognize(file, {
        tessedit_pageseg_mode: '11',
      });

      recognizedTexts.push(fullResult.data.text || '');

      // پھر تصویر کے چار بڑے حصے چیک کریں
      for (let i = 0; i < cropStarts.length; i++) {
        setNotice(
          `تصویر کے حصے ${i + 1}/4 کی جانچ جاری ہے...`
        );

        const canvas = prepareOcrCanvas(
          bitmap,
          cropStarts[i],
          cropHeight
        );

        const result = await worker.recognize(canvas, {
          tessedit_pageseg_mode: '11',
        });

        recognizedTexts.push(result.data.text || '');
      }

      // تمام نتائج میں پاکستانی موبائل نمبر تلاش کریں
      const allText = recognizedTexts.join('\n');
      const detectedNumbers = findPakistaniNumbers(allText);

      if (detectedNumbers.length > 0) {
        setNotice(
          `تصویر میں پاکستانی موبائل نمبر ملا ہے: ${detectedNumbers.join(
            '، '
          )}۔ براہِ کرم نمبر والی تصویر کے بجائے دوسری تصویر بھیجیں۔`
        );
        return;
      }

      // OCR مکمل ہونے پر Worker اور تصویر بند کریں
      await worker.terminate();
      worker = null;

      bitmap.close();
      bitmap = null;

      // نمبر نہ ملنے پر موجودہ اپ لوڈ API استعمال کریں
      setNotice('نمبر نہیں ملا۔ تصویر اپ لوڈ ہو رہی ہے...');

      const formData = new FormData();
      formData.append('file', file);
      formData.append('caption', message.trim());

      const response = await fetch(
        `/api/conversations/${conversationId}/attachments`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(
          result.error || 'تصویر اپ لوڈ نہیں ہو سکی۔'
        );
        return;
      }

      setMessage('');

      if (textareaRef.current) {
        textareaRef.current.style.height = '42px';
      }

      await loadMessages();

      setNotice('تصویر کامیابی سے بھیج دی گئی ہے۔');
    } catch (error) {
      console.error('Image OCR/upload error:', error);

      setNotice(
        'تصویر کی سکیورٹی جانچ مکمل نہیں ہو سکی۔ تصویر اپ لوڈ نہیں کی گئی، براہِ کرم دوبارہ کوشش کریں۔'
      );
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch (error) {
          console.error('OCR worker cleanup error:', error);
        }
      }

      if (bitmap) {
        bitmap.close();
      }

      setUploadingImage(false);
      e.target.value = '';
    }
  };

     const requestSupport = async () => {
    if (supportLoading) return;

    const confirmed = window.confirm(
      'کیا آپ اس گفتگو میں بازار ایڈمن سے مدد طلب کرنا چاہتے ہیں؟'
    );

    if (!confirmed) return;

    try {
      setSupportLoading(true);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/support`,
        { method: 'POST' }
      );
const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'ایڈمن سے مدد کی درخواست نہیں بھیجی جا سکی۔');
        return;
      }

      setNotice('بازار ایڈمن کو مدد کی درخواست بھیج دی گئی ہے۔');
    } catch (error) {
      console.error('Support request error:', error);
      setNotice('مدد کی درخواست بھیجنے میں مسئلہ پیش آیا۔');
    } finally {
      setSupportLoading(false);
    }
  };
     
  const createOffer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const price = Number(offerPrice);

    if (!Number.isFinite(price) || price <= 0) {
      setNotice('درست قیمت درج کریں۔');
      return;
    }

    const paisa = Math.round(price * 100);

    if (!Number.isSafeInteger(paisa) || paisa <= 0) {
      setNotice('درج کردہ قیمت درست نہیں ہے۔');
      return;
    }

    try {
      setOfferSending(true);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/offers`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_offer',
            offer_price_paisa: paisa,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'قیمت کی آفر نہیں بھیجی جا سکی۔');
        return;
      }

      setOfferPrice('');
      setNotice('قیمت کی آفر کامیابی سے بھیج دی گئی ہے۔');
      await loadOffers();
    } catch {
      setNotice('قیمت کی آفر بھیجنے میں مسئلہ پیش آیا۔');
    } finally {
      setOfferSending(false);
    }
  };

  const respondToOffer = async (
    offerId: string,
    action: 'accept_offer' | 'reject_offer'
  ) => {
    if (offerActionId) return;

    const confirmed = window.confirm(
      action === 'accept_offer'
        ? 'کیا آپ اس قیمت کو قبول کرتے ہیں؟ قبول ہونے کے بعد اسی قیمت پر آرڈر بنایا جا سکے گا۔'
        : 'کیا آپ اس قیمت کی آفر مسترد کرنا چاہتے ہیں؟'
    );

    if (!confirmed) return;

    try {
      setOfferActionId(offerId);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/offers`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            offer_id: offerId,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'آفر پر کارروائی نہیں ہو سکی۔');
        return;
      }

      setNotice(
        action === 'accept_offer'
          ? 'قیمت قبول ہو گئی ہے۔ اب آرڈر بنایا جا سکتا ہے۔'
          : 'قیمت کی آفر مسترد کر دی گئی ہے۔'
      );

      await loadOffers();
    } catch {
      setNotice('آفر پر کارروائی کرتے ہوئے مسئلہ پیش آیا۔');
    } finally {
      setOfferActionId('');
    }
  };

  const createOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const quantity = Number(shipping.quantity);

    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      setNotice('درست آرڈر مقدار درج کریں۔');
      return;
    }

    if (
      !shipping.shipping_name.trim() ||
      !shipping.shipping_phone.trim() ||
      !shipping.shipping_address.trim() ||
      !shipping.shipping_city.trim()
    ) {
      setNotice('آرڈر کے لیے تمام ضروری ڈیلیوری معلومات درج کریں۔');
      return;
    }

    try {
      setOrderSending(true);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/offers`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_order',
            offer_id: orderOfferId,
            quantity,
            shipping_name: shipping.shipping_name.trim(),
            shipping_phone: shipping.shipping_phone.trim(),
            shipping_address: shipping.shipping_address.trim(),
            shipping_city: shipping.shipping_city.trim(),
            buyer_note: shipping.buyer_note.trim(),
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'آرڈر نہیں بنایا جا سکا۔');
        return;
      }

      if (!result.orderNumber) {
        setNotice('آرڈر نمبر موصول نہیں ہوا۔ براہ کرم آرڈرز چیک کریں۔');
        return;
      }

      router.push(
        `/orders/success?number=${encodeURIComponent(result.orderNumber)}`
      );
    } catch {
      setNotice('آرڈر بناتے وقت مسئلہ پیش آیا۔');
    } finally {
      setOrderSending(false);
    }
  };

  const updateShipping = (
    field: keyof ShippingForm,
    value: string
  ) => {
    setShipping((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px',
    border: '1px solid #d5ded9',
    borderRadius: '8px',
    fontFamily: 'inherit',
    fontSize: '13px',
    background: '#fff',
  };

  return (
    <main
      dir="rtl"
      style={{
        height: '100dvh',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        background: '#f3f6f8',
        padding: 0,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '850px',
          height: '100%',
          minHeight: 0,
          boxSizing: 'border-box',
          margin: '0 auto',
          background: '#fff',
          borderRadius: 0,
          overflow: 'hidden',
          boxShadow: '0 3px 14px rgba(0,0,0,0.06)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <header
          style={{
            flexShrink: 0,
            padding: '3px 9px',
            background: '#123d32',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '14px', lineHeight: 1.25 }}>
              <MessageCircle
                size={17}
                style={{ verticalAlign: 'middle', marginLeft: '6px' }}
              />
              بازار چیٹ
            </h1>
            <small style={{ opacity: 0.85, fontSize: '8px', lineHeight: 1.2 }}>
              
              خریدار اور سیلر کی محفوظ گفتگو
            </small>
          </div>

          <Link
            href="/chat"
            style={{
              color: '#fff',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
            }}
          >
            <ArrowRight size={15} />
            تمام گفتگوئیں
          </Link>
        </header>

        <div
          style={{
            flexShrink: 0,
            padding: '2px 6px',
            background: '#ecfdf3',
            borderBottom: '1px solid #d1fae5',
          }}
        >
          <button
            type="button"
            onClick={requestSupport}
            disabled={supportLoading}
            style={{
              width: '100%',
              padding: '4px 8px',
              border: '1px solid #86c9a3',
              background: 'linear-gradient(135deg, #15803d, #166534)',
              color: '#fff',
              borderRadius: '9px',
              cursor: supportLoading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              opacity: supportLoading ? 0.7 : 1,
              textAlign: 'right',
              fontFamily: 'inherit',
            }}
          >
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Headset size={15} />
              <span>
                <strong style={{ display: 'block', fontSize: '10px', lineHeight: 1.2 }}>
                  
                  {supportLoading
                    ? 'درخواست بھیجی جا رہی ہے...'
                    : 'بازار ایڈمن سے مدد حاصل کریں'}
                </strong>
                <small style={{ fontSize: '8px', opacity: 0.9, lineHeight: 1.15 }}>
                  
                  مسئلہ یا شکایت ہو تو رابطہ کریں۔
                </small>
              </span>
            </span>

            <ChevronLeft size={17} />
          </button>
        </div>

        <div
          style={{
            flexShrink: 0,
            padding: '2px 7px',
            background: '#edf7f1',
            color: '#246044',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '8px',
            lineHeight: 1.2,
          }}
        >
          <ShieldCheck size={12} />
          گفتگو محفوظ ہے۔ رابطہ معلومات اور آف پلیٹ فارم رابطے کے فلٹر لاگو ہیں۔
        </div>

        <div
          style={{
            flexShrink: 0,
            padding: '3px 9px',
            borderBottom: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <b style={{ fontSize: '12px' }}>مکمل گفتگو</b>

          <button
            type="button"
            onClick={() => {
              loadMessages();
              loadOffers();
            }}
            style={{
              border: '1px solid #ddd',
              background: '#fff',
              padding: '4px 8px',
              borderRadius: '7px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11px',
              fontFamily: 'inherit',
            }}
          >
            <RefreshCw size={13} />
            تازہ کریں
          </button>
        </div>

        <section
          ref={messagesRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: '7px',
            background: '#efeae2',
          }}
        >
          {/* قیمت کی آفر کا نظام */}
          <div
            style={{
              background: '#fff',
              border: '1px solid #dce8df',
              borderRadius: '12px',
              padding: '12px',
              marginBottom: '14px',
            }}
          >
            <h2
              style={{
                margin: '0 0 10px',
                fontSize: '15px',
                color: '#174d36',
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <Handshake size={19} />
              قیمت پر بات چیت اور آفر
            </h2>

            {userRole === 'seller' && (
              <form onSubmit={createOffer}>
                <label
                  htmlFor="offer-price"
                  style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: 600,
                    marginBottom: '6px',
                  }}
                >
                  خریدار کو اپنی نئی قیمت پیش کریں (روپے)
                </label>

                <div
                  style={{
                    display: 'flex',
                    gap: '7px',
                    alignItems: 'center',
                  }}
                >
                  <input
                    id="offer-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    placeholder="مثلاً 1250"
                    required
                    style={{
                      ...inputStyle,
                      flex: 1,
                      minWidth: 0,
                    }}
                  />

                  <button
                    type="submit"
                    disabled={offerSending || !offerPrice.trim()}
                    style={{
                      border: 0,
                      borderRadius: '8px',
                      padding: '11px 13px',
                      background: '#176b4b',
                      color: '#fff',
                      fontFamily: 'inherit',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: offerSending ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                      opacity: offerSending ? 0.6 : 1,
                    }}
                  >
                    {offerSending ? 'بھیج رہے ہیں...' : 'قیمت بھیجیں'}
                  </button>
                </div>

                <small
                  style={{
                    display: 'block',
                    marginTop: '6px',
                    color: '#718078',
                    fontSize: '10px',
                  }}
                >
                  یہ فی یونٹ قیمت ہوگی۔ خریدار اسے قبول یا مسترد کر سکے گا۔
                </small>
              </form>
            )}

            {offersLoading ? (
              <p style={{ fontSize: '12px', color: '#777' }}>
                قیمت کی آفرز لوڈ ہو رہی ہیں...
              </p>
            ) : offers.length === 0 ? (
              <div
                style={{
                  padding: '10px',
                  background: '#f5f8f6',
                  borderRadius: '8px',
                  color: '#718078',
                  fontSize: '12px',
                  textAlign: 'center',
                  marginTop: '8px',
                }}
              >
                ابھی کوئی قیمت کی آفر موجود نہیں۔
              </div>
            ) : (
              <div style={{ marginTop: '12px' }}>
                {offers.map((offer) => {
                  const isBuyer = currentUserId === offer.buyer_id;
                  const canRespond =
                    isBuyer && offer.status === 'pending';
                  const canOrder =
                    isBuyer && offer.status === 'accepted' && !offer.order_id;

                  return (
                    <div
                      key={offer.id}
                      style={{
                        border: '1px solid #e1e9e4',
                        borderRadius: '10px',
                        padding: '11px',
                        marginTop: '9px',
                        background:
                          offer.status === 'accepted' ||
                          offer.status === 'ordered'
                            ? '#f0faf3'
                            : '#fff',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            color: '#66756c',
                          }}
                        >
                          <Tag
                            size={13}
                            style={{
                              verticalAlign: 'middle',
                              marginLeft: '4px',
                            }}
                          />
                          فی یونٹ قیمت
                        </span>

                        <strong
                          style={{
                            color: '#145c3a',
                            fontSize: '17px',
                          }}
                        >
                          {money(Number(offer.offer_price_paisa))}
                        </strong>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: '8px',
                          gap: '7px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            color: '#59665e',
                          }}
                        >
                          {isBuyer ? 'سیلر کی آفر' : 'آپ کی بھیجی ہوئی آفر'}
                        </span>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color:
                              offer.status === 'accepted' ||
                              offer.status === 'ordered'
                                ? '#15803d'
                                : offer.status === 'rejected'
                                  ? '#b42318'
                                  : '#946200',
                          }}
                        >
                          {statusLabel[offer.status] || offer.status}
                        </span>
                      </div>

                      {canRespond && (
                        <div
                          style={{
                            display: 'flex',
                            gap: '8px',
                            marginTop: '11px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              respondToOffer(offer.id, 'accept_offer')
                            }
                            disabled={!!offerActionId}
                            style={{
                              flex: 1,
                              padding: '10px 7px',
                              border: 0,
                              borderRadius: '8px',
                              background: '#15803d',
                              color: '#fff',
                              fontFamily: 'inherit',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              opacity:
                                offerActionId === offer.id ? 0.6 : 1,
                            }}
                          >
                            <CheckCircle
                              size={15}
                              style={{
                                verticalAlign: 'middle',
                                marginLeft: '4px',
                              }}
                            />
                            {offerActionId === offer.id
                              ? 'انتظار کریں...'
                              : 'قیمت قبول کریں'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              respondToOffer(offer.id, 'reject_offer')
                            }
                            disabled={!!offerActionId}
                            style={{
                              flex: 1,
                              padding: '10px 7px',
                              border: '1px solid #efb7b7',
                              borderRadius: '8px',
                              background: '#fff5f5',
                              color: '#b42318',
                              fontFamily: 'inherit',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <XCircle
                              size={15}
                              style={{
                                verticalAlign: 'middle',
                                marginLeft: '4px',
                              }}
                            />
                            مسترد کریں
                          </button>
                        </div>
                      )}

                      {canOrder && (
                        <button
                          type="button"
                          onClick={() =>
                            setOrderOfferId(
                              orderOfferId === offer.id ? '' : offer.id
                            )
                          }
                          style={{
                            width: '100%',
                            marginTop: '11px',
                            padding: '11px',
                            border: 0,
                            borderRadius: '8px',
                            background: '#176b4b',
                            color: '#fff',
                            fontFamily: 'inherit',
                            fontWeight: 700,
                            fontSize: '13px',
                            cursor: 'pointer',
                          }}
                        >
                          <ShoppingCart
                            size={16}
                            style={{
                              verticalAlign: 'middle',
                              marginLeft: '5px',
                            }}
                          />
                          {orderOfferId === offer.id
                            ? 'آرڈر فارم بند کریں'
                            : 'قبول شدہ قیمت پر آرڈر بنائیں'}
                        </button>
                      )}

                      {offer.status === 'ordered' && offer.order_id && (
                        <div
                          style={{
                            marginTop: '9px',
                            color: '#15803d',
                            fontSize: '11px',
                          }}
                        >
                          <CheckCircle
                            size={14}
                            style={{
                              verticalAlign: 'middle',
                              marginLeft: '4px',
                            }}
                          />
                          اس آفر سے آرڈر بنایا جا چکا ہے۔
                        </div>
                      )}

                      {canOrder && orderOfferId === offer.id && (
                        <form
                          onSubmit={createOrder}
                          style={{
                            marginTop: '12px',
                            padding: '11px',
                            borderRadius: '9px',
                            background: '#f4f8f5',
                            border: '1px solid #dce8df',
                          }}
                        >
                          <h3
                            style={{
                              fontSize: '13px',
                              margin: '0 0 10px',
                              color: '#174d36',
                            }}
                          >
                            آرڈر اور ڈیلیوری کی معلومات
                          </h3>

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            مقدار
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            required
                            value={shipping.quantity}
                            onChange={(e) =>
                              updateShipping('quantity', e.target.value)
                            }
                            style={{
                              ...inputStyle,
                              marginBottom: '9px',
                            }}
                          />

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            وصول کنندہ کا نام
                          </label>
                          <input
                            type="text"
                            required
                            value={shipping.shipping_name}
                            onChange={(e) =>
                              updateShipping('shipping_name', e.target.value)
                            }
                            placeholder="پورا نام"
                            style={{
                              ...inputStyle,
                              marginBottom: '9px',
                            }}
                          />

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            موبائل نمبر
                          </label>
                          <input
                            type="tel"
                            required
                            value={shipping.shipping_phone}
                            onChange={(e) =>
                              updateShipping('shipping_phone', e.target.value)
                            }
                            placeholder="03XXXXXXXXX"
                            style={{
                              ...inputStyle,
                              marginBottom: '9px',
                            }}
                          />

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            شہر
                          </label>
                          <input
                            type="text"
                            required
                            value={shipping.shipping_city}
                            onChange={(e) =>
                              updateShipping('shipping_city', e.target.value)
                            }
                            placeholder="مثلاً کراچی"
                            style={{
                              ...inputStyle,
                              marginBottom: '9px',
                            }}
                          />

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            مکمل ڈیلیوری پتہ
                          </label>
                          <textarea
                            required
                            rows={3}
                            value={shipping.shipping_address}
                            onChange={(e) =>
                              updateShipping('shipping_address', e.target.value)
                            }
                            placeholder="گھر، دکان یا گودام کا مکمل پتہ"
                            style={{
                              ...inputStyle,
                              resize: 'vertical',
                              marginBottom: '9px',
                            }}
                          />

                          <label
                            style={{
                              display: 'block',
                              fontSize: '11px',
                              marginBottom: '5px',
                            }}
                          >
                            اضافی ہدایت (اختیاری)
                          </label>
                          <textarea
                            rows={2}
                            value={shipping.buyer_note}
                            onChange={(e) =>
                              updateShipping('buyer_note', e.target.value)
                            }
                            placeholder="آرڈر کے متعلق کوئی ضروری ہدایت"
                            style={{
                              ...inputStyle,
                              resize: 'vertical',
                              marginBottom: '10px',
                            }}
                          />

                          <div
                            style={{
                              padding: '9px',
                              background: '#eaf5ed',
                              color: '#246044',
                              borderRadius: '8px',
                              fontSize: '11px',
                              lineHeight: 1.7,
                              marginBottom: '10px',
                            }}
                          >
                            قبول شدہ قیمت کو بنیادی قیمت مان کر بازار کا
                            سروس مارجن سرور پر خودکار حساب کیا جائے گا۔
                            حتمی آرڈر کی رقم آرڈر میں دکھائی جائے گی۔
                          </div>

                          <button
                            type="submit"
                            disabled={orderSending}
                            style={{
                              width: '100%',
                              padding: '12px',
                              border: 0,
                              borderRadius: '8px',
                              background: '#176b4b',
                              color: '#fff',
                              fontFamily: 'inherit',
                              fontSize: '13px',
                              fontWeight: 700,
                              cursor: orderSending ? 'not-allowed' : 'pointer',
                              opacity: orderSending ? 0.6 : 1,
                            }}
                          >
                            {orderSending
                              ? 'آرڈر بنایا جا رہا ہے...'
                              : 'آرڈر کی تصدیق اور تخلیق کریں'}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* عام چیٹ پیغامات */}
          {loading ? (
            <p style={{ textAlign: 'center', color: '#777', fontSize: '13px' }}>
              گفتگو لوڈ ہو رہی ہے...
            </p>
          ) : messages.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '25px 10px',
                color: '#777',
              }}
            >
              <MessageCircle size={34} />
              <p>ابھی کوئی پیغام موجود نہیں۔</p>
              <small>اپنا پہلا پیغام بھیج کر گفتگو شروع کریں۔</small>
            </div>
          ) : (
            messages.map((item) => {
              const isMine = item.sender_id === currentUserId;

              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    width: '100%',
                    justifyContent: isMine ? 'flex-start' : 'flex-end',
                    marginBottom: '8px',
                  }}
                >
                  <article
                    style={{
                      width: 'fit-content',
                      maxWidth: 'min(82%, 520px)',
                      minWidth: item.attachments?.length ? '180px' : '70px',
                      boxSizing: 'border-box',
                      background: isMine ? '#d9fdd3' : '#fff',
                      border: '1px solid rgba(0,0,0,0.04)',
                      borderRadius: isMine
                        ? '12px 3px 12px 12px'
                        : '3px 12px 12px 12px',
                      padding: '8px 10px 6px',
                      boxShadow: '0 1px 1px rgba(0,0,0,0.08)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {item.content && (
                      <p
                        style={{
                          margin: '0',
                          lineHeight: 1.7,
                          whiteSpace: 'pre-wrap',
                          color: '#24342c',
                          fontSize: '13px',
                        }}
                      >
                        {item.content}
                      </p>
                    )}

                    {item.attachments?.map((path) => (
                      <div
                        key={path}
                        style={{ marginTop: '7px', marginBottom: '3px' }}
                      >
                        {imageUrls[path] ? (
                          <a
                            href={imageUrls[path]}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'block',
                              width: '100%',
                              maxWidth: '360px',
                            }}
                          >
                            <img
                              src={imageUrls[path]}
                              alt="چیٹ میں بھیجی گئی پروڈکٹ تصویر"
                              loading="lazy"
                              style={{
                                display: 'block',
                                width: '100%',
                                maxWidth: '360px',
                                maxHeight: '300px',
                                height: 'auto',
                                objectFit: 'contain',
                                objectPosition: 'right center',
                                borderRadius: '8px',
                                border: '1px solid #e5e7eb',
                                background: '#fff',
                              }}
                            />
                          </a>
                        ) : (
                          <div
                            style={{
                              padding: '10px',
                              color: '#777',
                              background: '#f3f6f4',
                              borderRadius: '8px',
                              fontSize: '11px',
                            }}
                          >
                            تصویر لوڈ ہو رہی ہے...
                          </div>
                        )}
                      </div>
                    ))}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: '5px',
                        marginTop: item.content || item.attachments?.length ? '3px' : 0,
                        color: '#718078',
                        fontSize: '9px',
                        lineHeight: 1.2,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {new Date(item.created_at).toLocaleTimeString('ur-PK', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                      {isMine && (
                        <span aria-label="آپ کا پیغام" style={{ color: '#4b9b82' }}>
                          ✓✓
                        </span>
                      )}
                    </div>
                  </article>
                </div>
              );
            })
          )}
        </section>

        <form
          onSubmit={sendMessage}
          style={{
            flexShrink: 0,
            padding: '4px 7px',
            paddingBottom: 'max(4px, env(safe-area-inset-bottom))',
            borderTop: '1px solid #eee',
            background: '#fff',
          }}
        >
          <label
            htmlFor="chat-message"
            style={{
              display: 'block',
              marginBottom: '2px',
              fontWeight: 600,
              fontSize: '9px',
            }}
          >
            اپنا پیغام لکھیں
          </label>

          <textarea
            ref={textareaRef}
            id="chat-message"
            value={message}
            onChange={handleMessageChange}
            maxLength={5000}
            rows={1}
            placeholder="پروڈکٹ، قیمت یا مقدار کے متعلق بات کریں..."
            style={{
              display: 'block',
              width: '100%',
              minHeight: '34px',
              maxHeight: '58px',
              boxSizing: 'border-box',
              padding: '5px 8px',
              border: '1px solid #dce3df',
              borderRadius: '9px',
              resize: 'none',
              overflowY: 'auto',
              fontFamily: 'inherit',
              fontSize: '13px',
              lineHeight: 1.4,
            }}
          />

          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            disabled={uploadingImage || sending}
            style={{ display: 'none' }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '7px',
              marginTop: '4px',
            }}
          >
            <small style={{ color: '#888', fontSize: '9px' }}>
              
              {message.length}/5000
            </small>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage || sending}
                style={{
                  background: '#edf7f1',
                  color: '#176b4b',
                  border: '1px solid #b8d9c6',
                  borderRadius: '8px',
                  padding: '6px 8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: uploadingImage || sending ? 'not-allowed' : 'pointer',
                  opacity: uploadingImage || sending ? 0.6 : 1,
                  fontFamily: 'inherit',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
              >
                {uploadingImage ? (
                  <Loader2 size={16} />
                ) : (
                  <ImagePlus size={16} />
                )}

                {uploadingImage
                  ? 'تصویر اپ لوڈ ہو رہی ہے...'
                  : 'تصویر منتخب کریں'}
              </button>

              <button
                type="submit"
                disabled={sending || uploadingImage || !message.trim()}
                style={{
                  background: '#176b4b',
                  color: '#fff',
                  border: 0,
                  borderRadius: '8px',
                  padding: '6px 9px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor:
                    sending || uploadingImage || !message.trim()
                      ? 'not-allowed'
                      : 'pointer',
                  opacity:
                    sending || uploadingImage || !message.trim() ? 0.6 : 1,
                  fontFamily: 'inherit',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                <Send size={15} />
                {sending ? 'بھیجا جا رہا ہے...' : 'پیغام بھیجیں'}
              </button>
            </div>
          </div>

          <small
            style={{
              display: 'block',
              color: '#999',
              marginTop: '2px',
              fontSize: '8px',
            }}
          >
            JPG، PNG اور WebP تصاویر، زیادہ سے زیادہ 5 MB۔
          </small>

          {notice && (
            <div
              role="status"
              style={{
                marginTop: '7px',
                padding: '8px',
                borderRadius: '8px',
                background: '#fff5df',
                color: '#79520b',
                fontSize: '11px',
              }}
            >
              {notice}
            </div>
          )}
        </form>
      </div>
    </main>
  );
}
