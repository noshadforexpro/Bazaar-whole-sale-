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

  const messagesRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageUrlsRef = useRef<Record<string, string>>({});
  const latestMessagesRef = useRef<ChatMessage[]>([]);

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

      latestMessagesRef.current = loadedMessages;
      setMessages(loadedMessages);

      await refreshImageUrls(loadedMessages);
    } catch {
      setNotice('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setLoading(false);
    }
  }, [conversationId, router, refreshImageUrls]);

  useEffect(() => {
    loadMessages();

    const interval = setInterval(loadMessages, 5000);

    return () => clearInterval(interval);
  }, [loadMessages]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshImageUrls(latestMessagesRef.current, true);
    }, 240000);

    return () => clearInterval(interval);
  }, [refreshImageUrls]);

  useEffect(() => {
    const container = messagesRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }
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

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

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

    try {
      setUploadingImage(true);
      setNotice('');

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
        setNotice(result.error || 'تصویر اپ لوڈ نہیں ہو سکی۔');
        return;
      }

      setMessage('');

      if (textareaRef.current) {
        textareaRef.current.style.height = '42px';
      }

      await loadMessages();
    } catch {
      setNotice('تصویر اپ لوڈ کرنے میں مسئلہ پیش آیا۔');
    } finally {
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
        setNotice(
          result.error || 'ایڈمن سے رابطے کی درخواست نہیں بھیجی جا سکی۔'
        );
        return;
      }

      if (!result.supportConversationId) {
        setNotice('سپورٹ گفتگو کی شناخت موصول نہیں ہوئی۔');
        return;
      }

      router.push(`/support-chat/${result.supportConversationId}`);
    } catch {
      setNotice('درخواست بھیجنے میں مسئلہ پیش آیا۔');
    } finally {
      setSupportLoading(false);
    }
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
        padding: '5px',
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
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 3px 14px rgba(0,0,0,0.06)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* مختصر ہیڈر */}
        <header
          style={{
            flexShrink: 0,
            padding: '8px 13px',
            background: '#123d32',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '17px' }}>
              <MessageCircle
                size={17}
                style={{ verticalAlign: 'middle', marginLeft: '6px' }}
              />
              بازار چیٹ
            </h1>
            <small style={{ opacity: 0.85, fontSize: '10px' }}>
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
              fontSize: '12px',
            }}
          >
            <ArrowRight size={15} />
            تمام گفتگوئیں
          </Link>
        </header>

        {/* مختصر ایڈمن سپورٹ بینر */}
        <div
          style={{
            flexShrink: 0,
            padding: '5px 8px',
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
              padding: '8px 11px',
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
              <Headset size={20} />
              <span>
                <strong style={{ display: 'block', fontSize: '13px' }}>
                  {supportLoading
                    ? 'درخواست بھیجی جا رہی ہے...'
                    : 'بازار ایڈمن سے مدد حاصل کریں'}
                </strong>
                <small style={{ fontSize: '10px', opacity: 0.9 }}>
                  مسئلہ یا شکایت ہو تو رابطہ کریں۔
                </small>
              </span>
            </span>

            <ChevronLeft size={19} />
          </button>
        </div>

        {/* مختصر سکیورٹی نوٹس */}
        <div
          style={{
            flexShrink: 0,
            padding: '6px 10px',
            background: '#edf7f1',
            color: '#246044',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '10px',
          }}
        >
          <ShieldCheck size={15} />
          گفتگو محفوظ ہے۔ رابطہ معلومات اور آف پلیٹ فارم رابطے کے فلٹر لاگو ہیں۔
        </div>

        {/* گفتگو کا عنوان */}
        <div
          style={{
            flexShrink: 0,
            padding: '7px 12px',
            borderBottom: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <b style={{ fontSize: '13px' }}>مکمل گفتگو</b>

          <button
            type="button"
            onClick={loadMessages}
            style={{
              border: '1px solid #ddd',
              background: '#fff',
              padding: '5px 9px',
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

        {/* پیغامات اور بڑی تصاویر */}
        <section
          ref={messagesRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: '12px',
            background: '#f8faf9',
          }}
        >
          {loading ? (
            <p style={{ textAlign: 'center', color: '#777', fontSize: '13px' }}>
              گفتگو لوڈ ہو رہی ہے...
            </p>
          ) : messages.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '35px 10px',
                color: '#777',
              }}
            >
              <MessageCircle size={34} />
              <p>ابھی کوئی پیغام موجود نہیں۔</p>
              <small>اپنا پہلا پیغام بھیج کر گفتگو شروع کریں۔</small>
            </div>
          ) : (
            messages.map((item) => (
              <article
                key={item.id}
                style={{
                  background: '#fff',
                  border: '1px solid #e7ece9',
                  borderRadius: '11px',
                  padding: '10px',
                  marginBottom: '10px',
                }}
              >
                <div
                  style={{
                    fontSize: '10px',
                    color: '#718078',
                    marginBottom: '6px',
                    wordBreak: 'break-all',
                  }}
                >
                  بھیجنے والے کی شناخت: {item.sender_id}
                </div>

                {item.content && (
                  <p
                    style={{
                      margin: '0 0 8px',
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
                    style={{ marginTop: '8px', marginBottom: '8px' }}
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
                            borderRadius: '9px',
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
                    fontSize: '10px',
                    color: '#89938d',
                    marginTop: '6px',
                  }}
                >
                  {new Date(item.created_at).toLocaleString('ur-PK')}
                </div>
              </article>
            ))
          )}
        </section>

        {/* مختصر پیغام اور تصویر بھیجنے کا حصہ */}
        <form
          onSubmit={sendMessage}
          style={{
            flexShrink: 0,
            padding: '8px 10px',
            paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
            borderTop: '1px solid #eee',
            background: '#fff',
          }}
        >
          <label
            htmlFor="chat-message"
            style={{
              display: 'block',
              marginBottom: '5px',
              fontWeight: 600,
              fontSize: '12px',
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
              minHeight: '42px',
              maxHeight: '100px',
              boxSizing: 'border-box',
              padding: '10px',
              border: '1px solid #dce3df',
              borderRadius: '9px',
              resize: 'none',
              overflowY: 'auto',
              fontFamily: 'inherit',
              fontSize: '13px',
              lineHeight: 1.6,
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
              marginTop: '7px',
            }}
          >
            <small style={{ color: '#888', fontSize: '10px' }}>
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
                  padding: '9px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: uploadingImage || sending ? 'not-allowed' : 'pointer',
                  opacity: uploadingImage || sending ? 0.6 : 1,
                  fontFamily: 'inherit',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {uploadingImage ? (
                  <Loader2 size={16} />
                ) : (
                  <ImagePlus size={16} />
                )}
>
                {uploadingImage ? 'تصویر اپ لوڈ ہو رہی ہے...' : 'تصویر منتخب کریں'}
              </button>

              <button
                type="submit"
                disabled={sending || uploadingImage || !message.trim()}
                style={{
                  background: '#176b4b',
                  color: '#fff',
                  border: 0,
                  borderRadius: '8px',
                  padding: '9px 13px',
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
              marginTop: '5px',
              fontSize: '10px',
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
