import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function AdminChatPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') redirect('/dashboard');

  const admin = createAdminClient();

  // صرف الگ ایڈمن سپورٹ گفتگوئیں حاصل کریں
  const { data: conversations, error } = await admin
    .from('support_conversations')
    .select(
      'id, source_conversation_id, requester_id, status, admin_requested_at, last_message_at, created_at'
    )
    .order('admin_requested_at', { ascending: false });

  const supportIds = (conversations ?? []).map((item) => item.id);

  const requesterIds = Array.from(
    new Set((conversations ?? []).map((item) => item.requester_id))
  );

  const sourceIds = Array.from(
    new Set(
      (conversations ?? []).map(
        (item) => item.source_conversation_id
      )
    )
  );

  const [profilesResult, sourceResult, messagesResult] =
    supportIds.length
      ? await Promise.all([
          admin
            .from('profiles')
            .select('id, full_name')
            .in('id', requesterIds),

          admin
            .from('conversations')
            .select('id, buyer_id, seller_id, product_id')
            .in('id', sourceIds),

          admin
            .from('support_messages')
            .select(
              'id, support_conversation_id, sender_id, content, created_at'
            )
            .in('support_conversation_id', supportIds)
            .order('created_at', { ascending: false }),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ];

  const sourceConversations = sourceResult.data ?? [];

  const relatedUserIds = Array.from(
    new Set(
      sourceConversations.flatMap((item) => [
        item.buyer_id,
        item.seller_id,
      ])
    )
  );

  const productIds = Array.from(
    new Set(
      sourceConversations
        .map((item) => item.product_id)
        .filter(Boolean)
    )
  );

  const [relatedProfilesResult, productsResult] =
    sourceConversations.length
      ? await Promise.all([
          admin
            .from('profiles')
            .select('id, full_name')
            .in('id', relatedUserIds),

          productIds.length
            ? admin
                .from('products')
                .select('id, name')
                .in('id', productIds)
            : Promise.resolve({ data: [], error: null }),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
        ];

  const profileMap = new Map<string, string>();

  for (const item of [
    ...(profilesResult.data ?? []),
    ...(relatedProfilesResult.data ?? []),
  ]) {
    profileMap.set(item.id, item.full_name || 'نام دستیاب نہیں');
  }

  const sourceMap = new Map(
    sourceConversations.map((item) => [item.id, item])
  );

  const productMap = new Map(
    (productsResult.data ?? []).map((item) => [
      item.id,
      item.name,
    ])
  );

  const latestMessageMap = new Map<
    string,
    { content: string; sender_id: string; created_at: string }
  >();

  for (const message of messagesResult.data ?? []) {
    if (!latestMessageMap.has(message.support_conversation_id)) {
      latestMessageMap.set(
        message.support_conversation_id,
        message
      );
    }
  }

  return (
    <main className="wrap" style={{ padding: '35px 0 70px' }}>
      <section
        style={{
          background: '#fff',
          border: '1px solid var(--line)',
          borderRadius: 18,
          padding: 24,
        }}
      >
        <Link href="/admin" style={{ color: 'var(--green)' }}>
          ← ایڈمن پینل واپس جائیں
        </Link>

        <h1 style={{ fontSize: 28, marginTop: 18 }}>
          بازار ایڈمن سپورٹ ان باکس
        </h1>

        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          یہاں خریداروں اور سیلرز کی الگ ایڈمن سپورٹ گفتگوئیں دکھائی جائیں گی۔
          ان کے اصل خریدار اور سیلر چیٹ پیغامات اس ان باکس میں شامل نہیں ہوں گے۔
        </p>

        {error && (
          <p style={{ color: 'red' }}>
            سپورٹ گفتگوئیں حاصل کرنے میں مسئلہ: {error.message}
          </p>
        )}

        {profilesResult.error && (
          <p style={{ color: 'red' }}>
            درخواست گزاروں کی معلومات حاصل نہیں ہو سکیں۔
          </p>
        )}

        {sourceResult.error && (
          <p style={{ color: 'red' }}>
            اصل گفتگو کی معلومات حاصل نہیں ہو سکیں۔
          </p>
        )}

        {productsResult.error && (
          <p style={{ color: 'red' }}>
            پروڈکٹ کی معلومات حاصل نہیں ہو سکیں۔
          </p>
        )}

        {messagesResult.error && (
          <p style={{ color: 'red' }}>
            سپورٹ پیغامات حاصل نہیں ہو سکے۔
          </p>
        )}

        {!conversations?.length && !error && (
          <div
            style={{
              padding: 20,
              background: '#f7f8f7',
              borderRadius: 12,
              marginTop: 20,
            }}
          >
            فی الحال ایڈمن سے مدد کی کوئی درخواست موجود نہیں۔
          </div>
        )}

        <div style={{ display: 'grid', gap: 14, marginTop: 20 }}>
          {conversations?.map((conversation) => {
            const source = sourceMap.get(
              conversation.source_conversation_id
            );

            const latest = latestMessageMap.get(conversation.id);

            return (
              <article
                key={conversation.id}
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <h2 style={{ fontSize: 18 }}>
                  {source?.product_id
                    ? productMap.get(source.product_id) ||
                      'پروڈکٹ کی معلومات دستیاب نہیں'
                    : 'پروڈکٹ کی معلومات دستیاب نہیں'}
                </h2>

                <p>
                  درخواست گزار:{' '}
                  {profileMap.get(conversation.requester_id) ||
                    'نام دستیاب نہیں'}
                </p>

                <p>
                  خریدار:{' '}
                  {source
                    ? profileMap.get(source.buyer_id) ||
                      'نام دستیاب نہیں'
                    : 'معلومات دستیاب نہیں'}
                </p>

                <p>
                  سیلر:{' '}
                  {source
                    ? profileMap.get(source.seller_id) ||
                      'نام دستیاب نہیں'
                    : 'معلومات دستیاب نہیں'}
                </p>

                <p style={{ fontSize: 12, color: 'var(--muted)' }}>
                  درخواست:{' '}
                  {conversation.admin_requested_at
                    ? new Date(
                        conversation.admin_requested_at
                      ).toLocaleString('ur-PK')
                    : 'وقت دستیاب نہیں'}
                </p>

                <div
                  style={{
                    background: '#f7f8f7',
                    borderRadius: 8,
                    padding: 12,
                    marginTop: 10,
                  }}
                >
                  <b>آخری سپورٹ پیغام:</b>
                  <p style={{ marginBottom: 0 }}>
                    {latest?.content ||
                      'ابھی سپورٹ چیٹ میں کوئی پیغام موجود نہیں۔'}
                  </p>
                </div>

                <p
                  style={{
                    fontSize: 11,
                    color: 'var(--muted)',
                    wordBreak: 'break-all',
                  }}
                >
                  Support Conversation ID: {conversation.id}
                </p>

                <p
                  style={{
                    color:
                      conversation.status === 'open'
                        ? '#9a6700'
                        : 'var(--muted)',
                    fontWeight: 700,
                  }}
                >
                  {conversation.status === 'open'
                    ? 'ایڈمن کی مدد جاری ہے'
                    : 'یہ سپورٹ گفتگو بند ہے'}
                </p>

                <Link
                  href={`/admin/chat/${conversation.id}`}
                  className="primary"
                  style={{
                    display: 'inline-block',
                    marginTop: 8,
                    textDecoration: 'none',
                  }}
                >
                  سپورٹ گفتگو کھولیں اور جواب دیں
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
