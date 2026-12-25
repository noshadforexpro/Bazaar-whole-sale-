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
  const [supportLoading, setSupportLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const messagesRef = useRef<HTMLDivElement>(null);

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

      setMessages(result.messages ?? []);
    } catch {
      setNotice('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setLoading(false);
    }
  }, [conversationId, router]);

  useEffect(() => {
    loadMessages();

    const interval = setInterval(() => {
      loadMessages();
    }, 5000);

    return () => clearInterval(interval);
  }, [loadMessages]);

  // صرف پیغامات والا حصہ نیچے اسکرول ہوگا
  useEffect(() => {
    const container = messagesRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages]);

  const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const content = message.trim();

    if (!content || sending) return;

    try {
      setSending(true);
      setNotice('');

      const response = await fetch(
        `/api/conversations/${conversationId}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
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
      await loadMessages();
    } catch {
      setNotice('پیغام بھیجنے میں مسئلہ پیش آیا۔');
    } finally {
      setSending(false);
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
        setNotice(
          'سپورٹ گفتگو کی شناخت موصول نہیں ہوئی۔ دوبارہ کوشش کریں۔'
        );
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
        height: '100vh',
        height: '100dvh',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        background: '#f3f6f8',
        padding: '10px 12px',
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
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* مستقل اوپر رہنے والا ہیڈر */}
        <header
          style={{
            flexShrink: 0,
            padding: '16px 18px',
            background: '#123d32',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '21px' }}>
              <MessageCircle
                size={21}
                style={{ verticalAlign: 'middle', marginLeft: '7px' }}
              />
              بازار چیٹ
            </h1>
            <small style={{ opacity: 0.85 }}>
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
              gap: '6px',
            }}
          >
            <ArrowRight size={17} />
            تمام گفتگوئیں
          </Link>
        </header>

        {/* مستقل اوپر رہنے والا سبز ایڈمن سپورٹ بینر */}
        <div
          style={{
            flexShrink: 0,
            padding: '12px 14px',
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
              padding: '14px',
              border: '1px solid #86c9a3',
              background: 'linear-gradient(135deg, #15803d, #166534)',
              color: '#fff',
              borderRadius: '13px',
              cursor: supportLoading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              opacity: supportLoading ? 0.7 : 1,
              textAlign: 'right',
              fontFamily: 'inherit',
            }}
          >
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <span
                style={{
                  width: 44,
                  height: 44,
                  minWidth: 44,
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Headset size={25} />
              </span>

              <span>
                <strong
                  style={{
                    display: 'block',
                    fontSize: 16,
                    marginBottom: 5,
                  }}
                >
                  {supportLoading
                    ? 'درخواست بھیجی جا رہی ہے...'
                    : 'بازار ایڈمن سے مدد حاصل کریں'}
                </strong>

                <small
                  style={{
                    display: 'block',
                    fontSize: 12,
                    opacity: 0.9,
                    lineHeight: 1.6,
                  }}
                >
                  کسی مسئلے یا شکایت کی صورت میں ہم سے رابطہ کریں۔
                </small>
              </span>
            </span>

            <ChevronLeft size={23} />
          </button>
        </div>

        {/* مستقل سکیورٹی نوٹس */}
        <div
          style={{
            flexShrink: 0,
            padding: '10px 14px',
            background: '#edf7f1',
            color: '#246044',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12px',
          }}
        >
          <ShieldCheck size={18} />
          گفتگو محفوظ رکھی جاتی ہے۔ رابطہ معلومات اور آف پلیٹ فارم رابطے
          کے فلٹر لاگو ہیں۔
        </div>

        {/* گفتگو کا عنوان اور ریفریش بٹن */}
        <div
          style={{
            flexShrink: 0,
            padding: '11px 16px',
            borderBottom: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <b>مکمل گفتگو</b>

          <button
            type="button"
            onClick={loadMessages}
            style={{
              border: '1px solid #ddd',
              background: '#fff',
              padding: '8px 12px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'inherit',
            }}
          >
            <RefreshCw size={15} />
            دوبارہ تازہ کریں
          </button>
        </div>

        {/* صرف یہی حصہ اسکرول ہوگا */}
        <section
          ref={messagesRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
            padding: '16px',
            background: '#f8faf9',
          }}
        >
          {loading ? (
            <p style={{ textAlign: 'center', color: '#777' }}>
              گفتگو لوڈ ہو رہی ہے...
            </p>
          ) : messages.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '45px 10px',
                color: '#777',
              }}
            >
              <MessageCircle size={38} />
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
                  borderRadius: '12px',
                  padding: '13px',
                  marginBottom: '12px',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    color: '#718078',
                    marginBottom: '8px',
                    wordBreak: 'break-all',
                  }}
                >
                  بھیجنے والے کی شناخت: {item.sender_id}
                </div>

                {item.content && (
                  <p
                    style={{
                      margin: '0 0 9px',
                      lineHeight: 1.8,
                      whiteSpace: 'pre-wrap',
                      color: '#24342c',
                    }}
                  >
                    {item.content}
                  </p>
                )}

                {item.attachments?.length > 0 && (
                  <small style={{ color: '#667' }}>
                    اس پیغام کے ساتھ {item.attachments.length} منسلکہ فائلیں ہیں۔
                  </small>
                )}

                <div
                  style={{
                    fontSize: '11px',
                    color: '#89938d',
                    marginTop: '8px',
                  }}
                >
                  {new Date(item.created_at).toLocaleString('ur-PK')}
                </div>
              </article>
            ))
          )}
        </section>

        {/* مستقل نیچے رہنے والا میسج باکس */}
        <form
          onSubmit={sendMessage}
          style={{
            flexShrink: 0,
            padding: '12px 14px',
            paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
            borderTop: '1px solid #eee',
            background: '#fff',
          }}
        >
          <label
            htmlFor="chat-message"
            style={{
              display: 'block',
              marginBottom: '7px',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            اپنا پیغام لکھیں
          </label>

          <textarea
            id="chat-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={5000}
            rows={3}
            placeholder="سیلر سے پروڈکٹ، قیمت یا مقدار کے متعلق بات کریں..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '11px',
              border: '1px solid #dce3df',
              borderRadius: '10px',
              resize: 'none',
              fontFamily: 'inherit',
              fontSize: '14px',
              lineHeight: 1.6,
            }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginTop: '8px',
            }}
          >
            <small style={{ color: '#888' }}>
              {message.length}/5000
            </small>

            <button
              type="submit"
              disabled={sending || !message.trim()}
              style={{
                background: '#176b4b',
                color: '#fff',
                border: 0,
                borderRadius: '9px',
                padding: '11px 20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: sending || !message.trim() ? 'not-allowed' : 'pointer',
                opacity: sending || !message.trim() ? 0.6 : 1,
                fontFamily: 'inherit',
              }}
            >
              <Send size={17} />
              {sending ? 'بھیجا جا رہا ہے...' : 'پیغام بھیجیں'}
            </button>
          </div>

          {notice && (
            <div
              role="status"
              style={{
                marginTop: '9px',
                padding: '9px',
                borderRadius: '9px',
                background: '#fff5df',
                color: '#79520b',
                fontSize: '12px',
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
