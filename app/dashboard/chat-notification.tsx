'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';

export default function ChatNotification() {
  const [unread, setUnread] = useState(0);

  const loadUnread = useCallback(async () => {
    try {
      const response = await fetch('/api/conversations/unread', {
        cache: 'no-store',
      });

      if (!response.ok) return;

      const result = await response.json();

      if (result.success) {
        setUnread(Number(result.totalUnread) || 0);
      }
    } catch (error) {
      console.error('Chat notification error:', error);
    }
  }, []);

  useEffect(() => {
    loadUnread();

    const interval = setInterval(loadUnread, 15000);

    return () => clearInterval(interval);
  }, [loadUnread]);

  return (
    <Link
      href="/chat"
      className="primary"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        position: 'relative',
        textDecoration: 'none',
      }}
    >
      <MessageCircle size={19} />
      <span>میرا چیٹ اِن باکس</span>

      {unread > 0 && (
        <span
          style={{
            background: '#d62828',
            color: '#fff',
            minWidth: 23,
            height: 23,
            borderRadius: 20,
            padding: '0 6px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
