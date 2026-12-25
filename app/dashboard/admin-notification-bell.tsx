'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type Notification = {
  id: string;
  supportConversationId: string;
  sourceConversationId: string;
  requesterId: string;
  type: 'new_request' | 'new_message';
  message: string;
  createdAt: string;
  lastMessageAt: string;
};

export default function AdminNotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error('نوٹیفکیشن حاصل نہیں ہو سکے۔');
      }

      const data = await response.json();

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setError('');
    } catch {
      setError('نوٹیفکیشن لوڈ نہیں ہو سکے۔');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    const interval = window.setInterval(() => {
      loadNotifications();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-block',
        direction: 'rtl',
        zIndex: 50,
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label="ایڈمن نوٹیفکیشن"
        aria-expanded={open}
        style={{
          position: 'relative',
          width: 48,
          height: 48,
          borderRadius: 14,
          border: '1px solid #d1d5db',
          background: '#ffffff',
          color: '#166534',
          fontSize: 25,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        🔔

        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: -7,
              right: -7,
              minWidth: 21,
              height: 21,
              padding: '0 5px',
              borderRadius: 20,
              background: '#dc2626',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid white',
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 58,
            left: 0,
            width: 'min(340px, calc(100vw - 32px))',
            maxHeight: 430,
            overflowY: 'auto',
            background: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: 16,
            boxShadow: '0 12px 35px rgba(0,0,0,0.15)',
            color: '#111827',
            padding: 14,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <strong style={{ fontSize: 16 }}>
              ایڈمن نوٹیفکیشن
            </strong>

            <button
              type="button"
              onClick={loadNotifications}
              style={{
                border: 'none',
                background: '#f3f4f6',
                borderRadius: 8,
                padding: '6px 10px',
                cursor: 'pointer',
                color: '#374151',
              }}
            >
              تازہ کریں
            </button>
          </div>

          {loading ? (
            <p style={{ color: '#6b7280', fontSize: 14 }}>
              نوٹیفکیشن حاصل ہو رہے ہیں...
            </p>
          ) : error ? (
            <p style={{ color: '#dc2626', fontSize: 14 }}>
              {error}
            </p>
          ) : notifications.length === 0 ? (
            <div
              style={{
                padding: '24px 10px',
                textAlign: 'center',
                color: '#6b7280',
                lineHeight: 1.8,
              }}
            >
              <div style={{ fontSize: 28 }}>🔕</div>
              فی الحال کوئی نئی سپورٹ اطلاع موجود نہیں۔
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gap: 9,
              }}
            >
              {notifications.map((notification) => (
                <Link
                  key={notification.id}
                  href={`/admin/chat/${notification.supportConversationId}`}
                  onClick={() => setOpen(false)}
                  style={{
                    display: 'block',
                    textDecoration: 'none',
                    color: '#111827',
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: 11,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: 13,
                        color: '#166534',
                      }}
                    >
                      {notification.type === 'new_request'
                        ? 'نئی سپورٹ درخواست'
                        : 'نیا سپورٹ پیغام'}
                    </strong>

                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#16a34a',
                        flexShrink: 0,
                      }}
                    />
                  </div>

                  <p
                    style={{
                      fontSize: 13,
                      lineHeight: 1.7,
                      margin: 0,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {notification.message}
                  </p>

                  <small
                    style={{
                      display: 'block',
                      color: '#6b7280',
                      marginTop: 7,
                      fontSize: 11,
                    }}
                  >
                    گفتگو کھولنے کے لیے یہاں کلک کریں
                  </small>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
