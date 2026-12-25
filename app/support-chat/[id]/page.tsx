'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Send,
  RefreshCw,
  ShieldCheck,
  Headset,
} from 'lucide-react';

type SupportMessage = {
  id: string;
  support_conversation_id: string;
  sender_id: string;
  content: string;
  attachments: string[];
  moderation_status: string;
  created_at: string;
};

export default function SupportChatPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const supportConversationId = params.id;

  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const messagesRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/support-conversations/${supportConversationId}/messages`,
        { cache: 'no-store' }
      );

      const result = await response.json();

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        setNotice(result.error || 'سپورٹ گفتگو حاصل نہیں ہو سکی۔');
        return;
      }

      setMessages(result.messages ?? []);
      setNotice('');
    } catch {
      setNotice('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setLoading(false);
    }
  }, [supportConversationId, router]);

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
        `/api/support-conversations/${supportConversationId}/messages`,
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

  return (
    <main
      dir="rtl"
      style={{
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
        {/* مستقل اوپر رہنے والا ایڈمن ہیڈر */}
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
              <Headset
                size={22}
                style={{ verticalAlign: 'middle', marginLeft: '7px' }}
              />
              بازار ایڈمن سپورٹ
            </h1>
            <small style={{ opacity: 0.85 }}>
              ایڈمن کے ساتھ الگ اور محفوظ گفتگو
            </small>
          </div>

          <Link
            href="/dashboard"
            style={{
              color: '#fff',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ArrowRight size={17} />
            ڈیش بورڈ
          </Link>
        </header>

        {/* مستقل رہنے والا سبز سکیورٹی بینر */}
        <div
          style={{
            flexShrink: 0,
            padding: '12px 15px',
            background: '#edf7f1',
            color: '#246044',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            lineHeight: 1.8,
            borderBottom: '1px solid #dcebe1',
          }}
        >
          <ShieldCheck size={19} style={{ flexShrink: 0 }} />
          یہ گفتگو بازار ایڈمن کے ساتھ الگ محفوظ ہوتی ہے۔ آپ کی خریدار
          اور سیلر والی اصل گفتگو اس سے الگ رہے گی۔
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
          <b>ایڈمن کے ساتھ مکمل گفتگو</b>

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

        {/* صرف یہی درمیانی حصہ اسکرول ہوگا */}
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
              سپورٹ گفتگو لوڈ ہو رہی ہے...
            </p>
          ) : messages.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '45px 10px',
                color: '#777',
              }}
            >
              <Headset size={40} />
              <p>ابھی کوئی پیغام موجود نہیں۔</p>
              <small>
                اپنا مسئلہ لکھیں، بازار ایڈمن آپ کی مدد کرے گا۔
              </small>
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

        {/* غلطی کا پیغام نیچے مستقل حصے میں */}
        {notice && (
          <div
            role="status"
            style={{
              flexShrink: 0,
              margin: '8px 12px 0',
              padding: '10px',
              borderRadius: '9px',
              background: '#fff5df',
              color: '#79520b',
              fontSize: '13px',
            }}
          >
            {notice}
          </div>
        )}

        {/* مستقل نیچے رہنے والا پیغام لکھنے کا باکس */}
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
            htmlFor="support-message"
            style={{
              display: 'block',
              marginBottom: '7px',
              fontWeight: 600,
              fontSize: '14px',
            }}
          >
            ایڈمن کے لیے اپنا پیغام لکھیں
          </label>

          <textarea
            id="support-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={5000}
            rows={3}
            placeholder="اپنا مسئلہ یا سوال یہاں لکھیں..."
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
                cursor:
                  sending || !message.trim()
                    ? 'not-allowed'
                    : 'pointer',
                opacity: sending || !message.trim() ? 0.6 : 1,
                fontFamily: 'inherit',
              }}
            >
              <Send size={17} />
              {sending ? 'بھیجا جا رہا ہے...' : 'ایڈمن کو پیغام بھیجیں'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
