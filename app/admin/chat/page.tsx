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

  const { data: conversations, error } = await admin
    .from('conversations')
    .select(
      'id, buyer_id, seller_id, product_id, status, admin_requested_at, last_message_at, created_at'
    )
    .eq('status', 'admin_requested')
    .order('admin_requested_at', { ascending: false });

  const conversationIds = (conversations ?? []).map((item) => item.id);

  const userIds = Array.from(
    new Set(
      (conversations ?? []).flatMap((item) => [
        item.buyer_id,
        item.seller_id,
      ])
    )
  );

  const productIds = Array.from(
    new Set((conversations ?? []).map((item) => item.product_id))
  );

  const [profilesResult, productsResult, messagesResult] =
    conversationIds.length
      ? await Promise.all([
          admin
            .from('profiles')
            .select('id, full_name')
            .in('id', userIds),

          admin
            .from('products')
            .select('id, name')
            .in('id', productIds),

          admin
            .from('messages')
            .select('id, conversation_id, sender_id, content, created_at')
            .in('conversation_id', conversationIds)
            .order('created_at', { ascending: false }),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ];

  const profileMap = new Map(
    (profilesResult.data ?? []).map((item) => [
      item.id,
      item.full_name,
    ])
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
    if (!latestMessageMap.has(message.conversation_id)) {
      latestMessageMap.set(message.conversation_id, message);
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
          بازار چیٹ ان باکس
        </h1>

        <p style={{ color: 'var(--muted)', lineHeight: 1.9 }}>
          یہاں ان خریداروں اور سیلرز کی گفتگوئیں دکھائی جائیں گی
          جنہوں نے بازار ایڈمن سے مدد کی درخواست کی ہے۔
        </p>

        {error && (
          <p style={{ color: 'red' }}>
            گفتگوئیں حاصل کرنے میں مسئلہ: {error.message}
          </p>
        )}

        {profilesResult.error && (
          <p style={{ color: 'red' }}>
            صارفین کی معلومات حاصل نہیں ہو سکیں۔
          </p>
        )}

        {productsResult.error && (
          <p style={{ color: 'red' }}>
            پروڈکٹ کی معلومات حاصل نہیں ہو سکیں۔
          </p>
        )}

        {messagesResult.error && (
          <p style={{ color: 'red' }}>
            پیغامات حاصل نہیں ہو سکے۔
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
                  {productMap.get(conversation.product_id) ||
                    'پروڈکٹ کی معلومات دستیاب نہیں'}
                </h2>

                <p>
                  خریدار:{' '}
                  {profileMap.get(conversation.buyer_id) || 'نام دستیاب نہیں'}
                </p>

                <p>
                  سیلر:{' '}
                  {profileMap.get(conversation.seller_id) || 'نام دستیاب نہیں'}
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
                  <b>آخری پیغام:</b>
                  <p style={{ marginBottom: 0 }}>
                    {latest?.content || 'ابھی کوئی پیغام موجود نہیں۔'}
                  </p>
                </div>

                <p
                  style={{
                    fontSize: 11,
                    color: 'var(--muted)',
                    wordBreak: 'break-all',
                  }}
                >
                  Conversation ID: {conversation.id}
                </p>

                <p style={{ color: '#9a6700', fontWeight: 700 }}>
                  ایڈمن کی مدد کا انتظار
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
                  گفتگو کھولیں اور جواب دیں
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
