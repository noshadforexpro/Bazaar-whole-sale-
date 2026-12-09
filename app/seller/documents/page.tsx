import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { uploadVerificationDocumentAction } from '@/app/auth/actions';

const documentTypes = [
  { value: 'identity_front', label: 'شناختی کارڈ کا فرنٹ حصہ' },
  { value: 'identity_back', label: 'شناختی کارڈ کا بیک حصہ' },
  { value: 'selfie', label: 'سیلر کی اپنی تصویر (Selfie)' },
  { value: 'business_registration', label: 'کاروبار کی رجسٹریشن یا دکان کے کاغذات' },
  { value: 'shop_photo', label: 'دکان یا گودام کی تصویر' },
  { value: 'address_proof', label: 'کاروباری پتے کا ثبوت' },
  { value: 'other', label: 'دیگر دستاویز' },
];

const statusLabels: Record<string, string> = {
  pending: 'زیرِ انتظار',
  under_review: 'جانچ جاری ہے',
  approved: 'منظور شدہ',
  rejected: 'مسترد',
};

export default async function SellerDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    message?: string;
  }>;
}) {
  const params = await searchParams;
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

  if (profile?.role !== 'seller') redirect('/dashboard');

  const { data: documents, error } = await supabase
    .from('verification_documents')
    .select('id, document_type, review_status, created_at')
    .eq('seller_id', user.id)
    .order('created_at', { ascending: false });

  const labels = Object.fromEntries(
    documentTypes.map((item) => [item.value, item.label])
  );

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 text-right" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">سیلر کی تصدیق کے لیے دستاویزات</h1>
        <p className="mt-2 text-sm text-gray-600">
          اپنی شناخت اور کاروبار کی تصدیق کے لیے مطلوبہ دستاویزات الگ الگ اپ لوڈ کریں۔
          آپ کی دستاویزات نجی رہیں گی اور صرف مجاز ایڈمن جائزہ لے سکے گا۔
        </p>
      </div>

      {params.error && (
        <div className="rounded-lg bg-red-100 p-3 text-red-700">
          {params.error}
        </div>
      )}

      {params.message && (
        <div className="rounded-lg bg-green-100 p-3 text-green-700">
          {params.message}
        </div>
      )}

      <div className="space-y-4 rounded-xl border p-4">
        <h2 className="text-lg font-bold">نئی دستاویز اپ لوڈ کریں</h2>

        {documentTypes.map((item) => (
          <form
            key={item.value}
            action={uploadVerificationDocumentAction}
            className="space-y-3 rounded-lg border p-3"
          >
            <input
              type="hidden"
              name="document_type"
              value={item.value}
            />

            <label className="block font-semibold">
              {item.label}
            </label>

            <input
              type="file"
              name="document"
              accept={
                item.value === 'selfie'
                  ? 'image/jpeg,image/png'
                  : 'image/jpeg,image/png,application/pdf'
              }
              required
              className="block w-full rounded-lg border p-2 text-sm"
            />

            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white"
            >
              یہ دستاویز اپ لوڈ کریں
            </button>
          </form>
        ))}

        <p className="text-xs text-gray-500">
          فائل JPG، PNG یا PDF ہو سکتی ہے۔ زیادہ سے زیادہ سائز 5MB ہے۔
          سیلفی صرف JPG یا PNG میں اپ لوڈ کریں۔
        </p>
      </div>

      <div className="space-y-3 rounded-xl border p-4">
        <h2 className="text-lg font-bold">اپ لوڈ کی گئی دستاویزات</h2>

        {error ? (
          <p className="text-red-600">
            دستاویزات لوڈ نہیں ہو سکیں۔ دوبارہ کوشش کریں۔
          </p>
        ) : !documents || documents.length === 0 ? (
          <p className="text-gray-600">
            ابھی کوئی دستاویز اپ لوڈ نہیں کی گئی۔
          </p>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div>
                <p className="font-semibold">
                  {labels[doc.document_type] || doc.document_type}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(doc.created_at).toLocaleDateString('ur-PK')}
                </p>
              </div>

              <span className="rounded-full bg-gray-100 px-3 py-1 text-sm">
                {statusLabels[doc.review_status] || 'زیرِ جائزہ'}
              </span>
            </div>
          ))
        )}
      </div>

      <Link
        href="/dashboard"
        className="inline-block text-blue-600 underline"
      >
        ڈیش بورڈ پر واپس جائیں
      </Link>
    </main>
  );
}
