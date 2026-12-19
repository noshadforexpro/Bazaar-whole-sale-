import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { reviewRepresentativeAction } from '@/app/auth/actions';

export const dynamic = 'force-dynamic';

export default async function RepresentativesAdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    redirect('/dashboard');
  }

  const admin = createAdminClient();

  const { data: applications, error } = await admin
    .from('representative_applications')
    .select(`
      user_id,
      city,
      cnic_number,
      cnic_front_path,
      cnic_back_path,
      status,
      reviewer_note,
      created_at
    `)
    .order('created_at', { ascending: false });

  if (error) {
    return (
      <main dir="rtl" style={{
        maxWidth: 1000,
        margin: '30px auto',
        padding: 20
      }}>
        <h1>نمائندوں کی ویری فکیشن</h1>
        <p style={{ color: 'red' }}>
          درخواستیں لوڈ نہیں ہو سکیں۔ دوبارہ کوشش کریں۔
        </p>
        <Link href="/admin">ایڈمن پینل واپس جائیں</Link>
      </main>
    );
  }

const userIds = (applications ?? []).map(
  (application) => application.user_id
);

const { data: profiles } = userIds.length
  ? await admin
      .from('profiles')
      .select('id, full_name, phone')
      .in('id', userIds)
  : { data: [] };

const savedProfiles = new Map(
  (profiles ?? []).map((item) => [item.id, item])
);

const people = await Promise.all(
  userIds.map(async (id) => {
    const { data } = await admin.auth.admin.getUserById(id);

    const metadata = data.user?.user_metadata ?? {};
    const saved = savedProfiles.get(id);

    return [
      id,
      {
        full_name: metadata.full_name || saved?.full_name || '',
        phone: metadata.phone || saved?.phone || '',
      },
    ] as const;
  })
);

const profileMap = new Map(people); 

  const pendingCount = (applications ?? []).filter(
    (item) => item.status === 'pending'
  ).length;

  const reviewedCount = (applications ?? []).filter(
    (item) => item.status !== 'pending'
  ).length;

  const records = await Promise.all(
    (applications ?? []).map(async (application) => {
      const [frontResult, backResult] = await Promise.all([
        admin.storage
          .from('representative-verification')
          .createSignedUrl(application.cnic_front_path, 1800),

        admin.storage
          .from('representative-verification')
          .createSignedUrl(application.cnic_back_path, 1800),
      ]);

      return {
        ...application,
        person: profileMap.get(application.user_id),
        frontUrl: frontResult.data?.signedUrl ?? null,
        backUrl: backResult.data?.signedUrl ?? null,
      };
    })
  );

  return (
    <main dir="rtl" style={{
      maxWidth: 1100,
      margin: '25px auto',
      padding: 16,
      fontFamily: 'Arial, sans-serif'
    }}>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <h1>نمائندوں کی ویری فکیشن</h1>

        <Link href="/admin" style={{
          padding: '10px 16px',
          background: '#e8eef5',
          borderRadius: 8,
          color: '#123',
          textDecoration: 'none'
        }}>
          واپس ایڈمن پینل
        </Link>
      </div>

      <div style={{
        display: 'flex',
        gap: 12,
        flexWrap: 'wrap',
        margin: '20px 0'
      }}>
        <div style={{
          flex: 1,
          minWidth: 140,
          padding: 18,
          background: '#fff7e6',
          borderRadius: 12
        }}>
          <h3>زیرِ التوا درخواستیں</h3>
          <strong style={{ fontSize: 26 }}>
            {pendingCount}
          </strong>
        </div>

        <div style={{
          flex: 1,
          minWidth: 140,
          padding: 18,
          background: '#eaf5ee',
          borderRadius: 12
        }}>
          <h3>زیرِ جائزہ مکمل درخواستیں</h3>
          <strong style={{ fontSize: 26 }}>
            {reviewedCount}
          </strong>
        </div>
      </div>

      {!records.length && (
        <div style={{
          padding: 25,
          background: '#f3f4f6',
          borderRadius: 12,
          textAlign: 'center'
        }}>
          ابھی تک کسی نمائندے کی درخواست موصول نہیں ہوئی۔
        </div>
      )}

      {records.map((application) => {
        const person = application.person;
        const pending = application.status === 'pending';

        return (
          <section
            key={application.user_id}
            style={{
              border: '1px solid #ddd',
              borderRadius: 14,
              padding: 18,
              marginBottom: 22,
              background: '#fff'
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              {person?.full_name || 'نام دستیاب نہیں'}
            </h2>

            <p>
              <strong>فون:</strong>{' '}
              {person?.phone || 'دستیاب نہیں'}
            </p>

            <p>
              <strong>شہر:</strong> {application.city}
            </p>

            <p>
              <strong>شناختی کارڈ نمبر:</strong>{' '}
              {application.cnic_number}
            </p>

            <p>
              <strong>درخواست کی تاریخ:</strong>{' '}
              {new Date(application.created_at).toLocaleString('ur-PK', {
                timeZone: 'Asia/Karachi'
              })}
            </p>

            <p>
              <strong>درخواست کا اسٹیٹس:</strong>{' '}
              <span style={{
                color: pending ? '#b7791f' :
                  application.status === 'approved' ? 'green' : 'red',
                fontWeight: 'bold'
              }}>
                {application.status === 'pending'
                  ? 'زیرِ التوا'
                  : application.status === 'approved'
                    ? 'منظور شدہ'
                    : application.status === 'rejected'
                      ? 'مسترد'
                      : 'معطل'}
              </span>
            </p>

            <h3>شناختی کارڈ کی تصاویر</h3>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 16
            }}>
              <div>
                <p><strong>سامنے والی تصویر</strong></p>
                {application.frontUrl ? (
                  <a
                    href={application.frontUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={application.frontUrl}
                      alt="شناختی کارڈ سامنے"
                      style={{
                        width: '100%',
                        maxWidth: 350,
                        borderRadius: 10,
                        border: '1px solid #ddd'
                      }}
                    />
                  </a>
                ) : (
                  <p>تصویر دستیاب نہیں۔</p>
                )}
              </div>

              <div>
                <p><strong>پیچھے والی تصویر</strong></p>
                {application.backUrl ? (
                  <a
                    href={application.backUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={application.backUrl}
                      alt="شناختی کارڈ پیچھے"
                      style={{
                        width: '100%',
                        maxWidth: 350,
                        borderRadius: 10,
                        border: '1px solid #ddd'
                      }}
                    />
                  </a>
                ) : (
                  <p>تصویر دستیاب نہیں۔</p>
                )}
              </div>
            </div>

            {application.reviewer_note && (
              <p>
                <strong>ایڈمن کا نوٹ:</strong>{' '}
                {application.reviewer_note}
              </p>
            )}

            {pending && (
              <form
                action={reviewRepresentativeAction}
                style={{
                  marginTop: 22,
                  padding: 16,
                  background: '#f7f8fa',
                  borderRadius: 10
                }}
              >
                <input
                  type="hidden"
                  name="representative_id"
                  value={application.user_id}
                />

                <label
                  htmlFor={`note-${application.user_id}`}
                  style={{ display: 'block', marginBottom: 8 }}
                >
                  ایڈمن کا نوٹ
                </label>

                <textarea
                  id={`note-${application.user_id}`}
                  name="reviewer_note"
                  rows={3}
                  placeholder="درخواست کے بارے میں نوٹ لکھیں (اختیاری)"
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #ccc',
                    marginBottom: 14,
                    boxSizing: 'border-box'
                  }}
                />

                <div style={{
                  display: 'flex',
                  gap: 12,
                  flexWrap: 'wrap'
                }}>
                  <button
                    type="submit"
                    name="decision"
                    value="approved"
                    style={{
                      padding: '12px 22px',
                      background: '#16803c',
                      color: 'white',
                      border: 0,
                      borderRadius: 8,
                      cursor: 'pointer'
                    }}
                  >
                    درخواست منظور کریں
                  </button>

                  <button
                    type="submit"
                    name="decision"
                    value="rejected"
                    style={{
                      padding: '12px 22px',
                      background: '#c62828',
                      color: 'white',
                      border: 0,
                      borderRadius: 8,
                      cursor: 'pointer'
                    }}
                  >
                    درخواست مسترد کریں
                  </button>
                </div>
              </form>
            )}
          </section>
        );
      })}
    </main>
  );
}
