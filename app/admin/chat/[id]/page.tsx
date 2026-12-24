'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  attachments: string[];
  moderation_status: string;
  created_at: string;
};

export default function AdminConversationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMessages = useCallback(async () => {
    try {
      setError('');

      const response = await fetch(
        `/api/conversations/${id}/messages`,
        { cache: 'no-store' }
      );

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/login');
          return;
        }

        if (response.status === 403) {
          setError('آپ کو اس گفتگو تک ایڈمن رسائی حاصل نہیں ہے۔');
          return;
        }

        setError(result.error || 'پیغامات حاصل نہیں ہو سکے۔');
        return;
      }

      setMessages(result.messages ?? []);
    } catch {
      setError('سرور سے رابطہ نہیں ہو سکا۔');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // نجی تصاویر کے عارضی لنکس حاصل کریں
  useEffect(() => {
    let cancelled = false;

    async function loadImages() {
      const paths = Array.from(
        new Set(
          messages.flatMap((message) => message.attachments ?? [])
        )
      );

      const results = await Promise.all(
        paths.map(async (path) => {
          try {
            const response = await fetch(
              `/api/conversations/${id}/attachments?path=${encodeURIComponent(path)}`,
              { cache: 'no-store' }
            );

            const result = await response.json();

            if (response.ok && result.url) {
              return [path, result.url] as const;
            }
          } catch {
            // تصویر کا لنک دستی طور پر دوبارہ حاصل کیا جا سکتا ہے
          }

          return null;
        })
      );

      if (cancelled) return;

      const nextUrls: Record<string, string> = {};

      for (const item of results) {
        if (item) {
          nextUrls[item[0]] = item[1];
        }
      }

      setImageUrls(nextUrls);
    }

    if (messages.length) {
      loadImages();
    }

    return () => {
      cancelled = true;
    };
  }, [messages, id]);

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = content.trim();

    if (!text || sending) return;

    setSending(true);
    setError('');
    setNotice('');

    try {
      const response = await fetch(
        `/api/conversations/${id}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: text }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || 'جواب محفوظ نہیں ہو سکا۔');
        return;
      }

      setContent('');
      setNotice('آپ کا جواب کامیابی سے محفوظ ہو گیا ہے۔');

      await loadMessages();
    } catch {
      setError('سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔');
    } finally {
      setSending(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="wrap"
      style={{ padding: '30px 0 70px' }}
    >
      <section
        style={{
          background: '#fff',
          border: '1px solid var(--line)',
          borderRadius: 18,
          padding: 22,
        }}
      >
        <Link
          href="/admin/chat"
          style={{ color: 'var(--green)' }}
        >
          ← چیٹ ان باکس واپس جائیں
        </Link>

        <h1 style={{ fontSize: 25, marginTop: 20 }}>
          بازار ایڈمن چیٹ
        </h1>

        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          اس گفتگو کے تمام پیغامات یہاں محفوظ رہیں گے۔
          ایڈمن ضرورت کے مطابق جواب دے سکتا ہے۔
        </p>

        <div
          style={{
            background: '#f3f7f4',
            padding: 12,
            borderRadius: 10,
            marginTop: 15,
            wordBreak: 'break-all',
            fontSize: 12,
          }}
        >
          Conversation ID: {id}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginTop: 24,
            flexWrap: 'wrap',
          }}
        >
          <h2 style={{ fontSize: 20, margin: 0 }}>
            مکمل گفتگو
          </h2>

          <button
            type="button"
            onClick={loadMessages}
            disabled={loading}
            style={{
              border: '1px solid var(--line)',
              background: '#fff',
              borderRadius: 8,
              padding: '9px 15px',
              cursor: 'pointer',
            }}
          >
            دوبارہ تازہ کریں
          </button>
        </div>

        {loading && (
          <p style={{ padding: 20 }}>پیغامات لوڈ ہو رہے ہیں...</p>
        )}

        {error && (
          <div
            style={{
              color: '#b42318',
              background: '#fff1f0',
              padding: 12,
              borderRadius: 8,
              marginTop: 15,
            }}
          >
            {error}
          </div>
        )}

        {!loading && !error && messages.length === 0 && (
          <div
            style={{
              padding: 20,
              background: '#f7f8f7',
              borderRadius: 10,
              marginTop: 15,
            }}
          >
            اس گفتگو میں ابھی کوئی پیغام موجود نہیں۔
          </div>
        )}

        <div style={{ display: 'grid', gap: 14, marginTop: 18 }}>
          {messages.map((message) => (
            <article
              key={message.id}
              style={{
                border: '1px solid var(--line)',
                borderRadius: 12,
                padding: 14,
                background: '#fff',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--muted)',
                  wordBreak: 'break-all',
                }}
              >
                بھیجنے والے کی شناخت: {message.sender_id}
              </div>

              <p
                style={{
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.9,
                  margin: '12px 0',
                }}
              >
                {message.content}
              </p>

              {(message.attachments ?? []).map((path) => (
                <div key={path} style={{ marginTop: 12 }}>
                  {imageUrls[path] ? (
                    <a
                      href={imageUrls[path]}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={imageUrls[path]}
                        alt="گفتگو میں بھیجی گئی تصویر"
                        style={{
                          maxWidth: '100%',
                          maxHeight: 320,
                          objectFit: 'contain',
                          borderRadius: 10,
                          border: '1px solid var(--line)',
                        }}
                      />
                    </a>
                  ) : (
                    <p style={{ color: 'var(--muted)' }}>
                      تصویر لوڈ ہو رہی ہے یا دستیاب نہیں۔
                    </p>
                  )}
                </div>
              ))}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  borderTop: '1px solid var(--line)',
                  paddingTop: 10,
                  marginTop: 12,
                  fontSize: 11,
                  color: 'var(--muted)',
                }}
              >
                <span>
                  {new Date(message.created_at).toLocaleString('ur-PK')}
                </span>

                <span>
                  اسٹیٹس: {message.moderation_status}
                </span>
              </div>
            </article>
          ))}
        </div>

        <div
          style={{
            borderTop: '2px solid var(--line)',
            marginTop: 30,
            paddingTop: 22,
          }}
        >
          <h2 style={{ fontSize: 20 }}>
            ایڈمن کا جواب
          </h2>

          <form onSubmit={sendMessage}>
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="اپنا جواب یہاں لکھیں..."
              maxLength={5000}
              rows={5}
              required
              style={{
                width: '100%',
                padding: 14,
                border: '1px solid var(--line)',
                borderRadius: 10,
                fontSize: 16,
                lineHeight: 1.8,
                resize: 'vertical',
                boxSizing: 'border-box',
              }}
            />

            <p
              style={{
                fontSize: 12,
                color: 'var(--muted)',
                textAlign: 'left',
              }}
            >
              {content.length}/5000
            </p>

            {notice && (
              <p style={{ color: 'green' }}>
                {notice}
              </p>
            )}

            {error && (
              <p style={{ color: '#b42318' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={sending || !content.trim()}
              style={{
                background: 'var(--green)',
                color: '#fff',
                border: 0,
                borderRadius: 9,
                padding: '12px 25px',
                fontSize: 16,
                cursor: sending ? 'wait' : 'pointer',
                opacity: sending || !content.trim() ? 0.6 : 1,
              }}
            >
              {sending ? 'جواب بھیجا جا رہا ہے...' : 'جواب بھیجیں'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
