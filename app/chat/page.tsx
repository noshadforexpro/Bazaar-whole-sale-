'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  MessageCircle,
  Headset,
  RefreshCw,
  ShieldCheck,
  ArrowLeft,
  Send,
} from 'lucide-react';

type Conversation = {
  id: string;
  buyer_id: string;
  seller_id: string;
  product_id: string;
  status: string;
  last_message_at: string | null;
  created_at: string;
};

export default function ChatInboxPage() {
  const router = useRouter();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportError, setSupportError] = useState('');

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/conversations', {
        cache: 'no-store',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'گفتگوئیں حاصل نہیں ہو سکیں۔');
      }

      const list: Conversation[] = result.conversations || [];

      setConversations(list);

      setSelectedId((current) => {
        if (current && list.some((item) => item.id === current)) {
          return current;
        }
        return list[0]?.id || '';
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'گفتگوئیں حاصل کرنے میں مسئلہ پیش آیا۔'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const requestSupport = async () => {
    if (!selectedId) {
      setSupportError('براہ کرم پہلے ایک گفتگو منتخب کریں۔');
      return;
    }

    try {
      setSupportLoading(true);
      setSupportError('');

      const response = await fetch(
        `/api/conversations/${selectedId}/support`,
        {
          method: 'POST',
        }
      );

      const result = await response.json();

      if (!response.ok || !result.supportConversationId) {
        throw new Error(
          result.error || 'ایڈمن سپورٹ درخواست نہیں بھیجی جا سکی۔'
        );
      }

      router.push(`/support-chat/${result.supportConversationId}`);
    } catch (err) {
      setSupportError(
        err instanceof Error
          ? err.message
          : 'ایڈمن سے رابطہ کرنے میں مسئلہ پیش آیا۔'
      );
    } finally {
      setSupportLoading(false);
    }
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'ابھی تک کوئی تاریخ نہیں';

    return new Date(date).toLocaleString('ur-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  return (
    <main
      dir="rtl"
      style={{
        minHeight: '100vh',
        background: '#f3f6f4',
        padding: '20px 14px 40px',
        color: '#183326',
      }}
    >
      <div style={{ maxWidth: 850, margin: '0 auto' }}>
        {/* Header */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 20,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 style={{ fontSize: 25, margin: 0, fontWeight: 800 }}>
              بازار چیٹ اِن باکس
            </h1>
            <p style={{ color: '#64756b', margin: '7px 0 0' }}>
              خریداروں اور سیلرز کی تمام گفتگوئیں
            </p>
          </div>

          <button
            onClick={loadConversations}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              border: '1px solid #d5e2d9',
              background: '#fff',
              color: '#24583a',
              borderRadius: 10,
              padding: '10px 14px',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            <RefreshCw size={17} />
            تازہ کریں
          </button>
        </header>

        {/* Green Admin Support Banner */}
        <section
          style={{
            background:
              'linear-gradient(120deg, #087a42 0%, #16a05a 100%)',
            borderRadius: 18,
            padding: '21px 18px',
            color: '#fff',
            marginBottom: 20,
            boxShadow: '0 7px 20px rgba(8, 122, 66, 0.18)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                background: 'rgba(255,255,255,0.18)',
                borderRadius: 13,
                width: 46,
                height: 46,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Headset size={27} />
            </div>

            <div>
              <h2 style={{ fontSize: 19, margin: 0, fontWeight: 800 }}>
                بازار ایڈمن سے مدد حاصل کریں
              </h2>
              <p
                style={{
                  fontSize: 13,
                  margin: '5px 0 0',
                  color: '#e5fff0',
                }}
              >
                کسی مسئلے یا شکایت کی صورت میں ہم سے رابطہ کریں۔
              </p>
            </div>
          </div>

          <label
            htmlFor="support-conversation"
            style={{
              display: 'block',
              fontSize: 13,
              marginBottom: 7,
              fontWeight: 700,
            }}
          >
            متعلقہ گفتگو منتخب کریں
          </label>

          <select
            id="support-conversation"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={conversations.length === 0 || supportLoading}
            style={{
              width: '100%',
              padding: 12,
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.5)',
              background: '#fff',
              color: '#183326',
              fontSize: 14,
              marginBottom: 12,
            }}
          >
            {conversations.length === 0 ? (
              <option value="">ابھی کوئی گفتگو موجود نہیں</option>
            ) : (
              conversations.map((conversation, index) => (
                <option key={conversation.id} value={conversation.id}>
                  گفتگو نمبر {index + 1} — {conversation.id.slice(0, 8)}
                </option>
              ))
            )}
          </select>

          <button
            onClick={requestSupport}
            disabled={supportLoading || conversations.length === 0}
            style={{
              width: '100%',
              border: 'none',
              borderRadius: 10,
              padding: 13,
              background: '#fff',
              color: '#087a42',
              fontSize: 15,
              fontWeight: 800,
              cursor:
                supportLoading || conversations.length === 0
                  ? 'not-allowed'
                  : 'pointer',
              opacity:
                supportLoading || conversations.length === 0 ? 0.7 : 1,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Send size={18} />
            {supportLoading
              ? 'درخواست بھیجی جا رہی ہے...'
              : 'ایڈمن سے مدد طلب کریں'}
          </button>

          {supportError && (
            <p
              style={{
                color: '#fff',
                background: 'rgba(120,0,0,0.2)',
                padding: 9,
                borderRadius: 8,
                margin: '10px 0 0',
                fontSize: 13,
              }}
            >
              {supportError}
            </p>
          )}
        </section>

        {/* Security Notice */}
        <div
          style={{
            background: '#e8f4ed',
            border: '1px solid #d4e8da',
            borderRadius: 12,
            padding: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            marginBottom: 20,
            color: '#356448',
            fontSize: 13,
          }}
        >
          <ShieldCheck size={20} />
          آپ کی گفتگوئیں بازار میں محفوظ رہتی ہیں۔
        </div>

        {/* Conversation List */}
        <section>
          <h2
            style={{
              fontSize: 19,
              fontWeight: 800,
              margin: '0 0 13px',
            }}
          >
            آپ کی تمام گفتگوئیں ({conversations.length})
          </h2>

          {loading ? (
            <div
              style={{
                background: '#fff',
                padding: 35,
                borderRadius: 14,
                textAlign: 'center',
                color: '#64756b',
              }}
            >
              گفتگوئیں حاصل کی جا رہی ہیں...
            </div>
          ) : error ? (
            <div
              style={{
                background: '#fff',
                border: '1px solid #f0caca',
                color: '#a52d2d',
                padding: 20,
                borderRadius: 14,
                textAlign: 'center',
              }}
            >
              {error}
              <div style={{ marginTop: 12 }}>
                <button
                  onClick={loadConversations}
                  style={{
                    background: '#087a42',
                    color: '#fff',
                    border: 0,
                    padding: '9px 16px',
                    borderRadius: 8,
                    cursor: 'pointer',
                  }}
                >
                  دوبارہ کوشش کریں
                </button>
              </div>
            </div>
          ) : conversations.length === 0 ? (
            <div
              style={{
                background: '#fff',
                borderRadius: 14,
                padding: 35,
                textAlign: 'center',
                color: '#64756b',
              }}
            >
              <MessageCircle
                size={40}
                style={{ margin: '0 auto 12px', color: '#8ba696' }}
              />
              <h3 style={{ margin: '0 0 8px', color: '#294b37' }}>
                ابھی کوئی گفتگو موجود نہیں
              </h3>
              <p style={{ margin: 0, fontSize: 14 }}>
                کسی پروڈکٹ کے ذریعے سیلر سے گفتگو شروع کریں۔
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {conversations.map((conversation, index) => (
                <article
                  key={conversation.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #e1e9e3',
                    borderRadius: 14,
                    padding: 16,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.025)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        width: 43,
                        height: 43,
                        borderRadius: 12,
                        background: '#e9f5ed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#16834b',
                      }}
                    >
                      <MessageCircle size={22} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: 'block' }}>
                        گفتگو نمبر {index + 1}
                      </strong>
                      <span
                        style={{
                          fontSize: 12,
                          color: '#748278',
                          direction: 'ltr',
                          display: 'block',
                          textAlign: 'right',
                        }}
                      >
                        {formatDate(
                          conversation.last_message_at ||
                            conversation.created_at
                        )}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: 12,
                      color: '#718077',
                      marginBottom: 12,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    پروڈکٹ شناخت: {conversation.product_id}
                  </div>

                  <button
                    onClick={() => router.push(`/chat/${conversation.id}`)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: 8,
                      background: '#087a42',
                      color: '#fff',
                      border: 0,
                      borderRadius: 9,
                      padding: 12,
                      fontSize: 14,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    گفتگو کھولیں
                    <ArrowLeft size={17} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
