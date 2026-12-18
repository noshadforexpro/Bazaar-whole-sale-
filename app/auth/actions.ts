'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

function field(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function go(
  path: string,
  key: 'error' | 'message',
  text: string
): never {
  redirect(`${path}?${key}=${encodeURIComponent(text)}`);
}

function validGpsPair(latitude: string, longitude: string): boolean {
  if (!latitude || !longitude) return false;

  const lat = Number(latitude);
  const lng = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function validAccuracy(value: string) {
  if (!value) return '';
  const number = Number(value);

  if (!Number.isFinite(number) || number < 0 || number > 100000) {
    return '';
  }

  return String(number);
}
async function validCnicImage(file: unknown): Promise<boolean> {
  if (
    !(file instanceof File) ||
    file.size === 0 ||
    file.size > 5 * 1024 * 1024
  ) {
    return false;
  }

  const bytes = new Uint8Array(
    await file.slice(0, 8).arrayBuffer()
  );

  const isJpeg =
    file.type === 'image/jpeg' &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const isPng =
    file.type === 'image/png' &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  return isJpeg || isPng;
}
export async function signUpAction(formData: FormData) {
  const fullName = field(formData, 'full_name');
  const phone = field(formData, 'phone');
  const email = field(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');
  const role = field(formData, 'role');
  const city = field(formData, 'city');
  const businessName = field(formData, 'business_name');
  const businessType = field(formData, 'business_type');
  const address = field(formData, 'address');

  const registrationLatitude = field(formData, 'registration_latitude');
  const registrationLongitude = field(formData, 'registration_longitude');
  const registrationAccuracy = validAccuracy(
    field(formData, 'registration_accuracy_m')
  );

  const businessLatitude = field(formData, 'business_latitude');
  const businessLongitude = field(formData, 'business_longitude');
  const businessAccuracy = validAccuracy(
    field(formData, 'business_accuracy_m')
  );

  const pinLatitude = field(formData, 'business_pin_latitude');
  const pinLongitude = field(formData, 'business_pin_longitude');

  if (
    !fullName ||
    !email ||
    password.length < 8 ||
    !['buyer', 'seller'].includes(role)
  ) {
    go(
      '/signup',
      'error',
      'براہ کرم تمام لازمی معلومات درست درج کریں؛ پاس ورڈ کم از کم 8 حروف کا ہو۔'
    );
  }

  if (role === 'seller' && (!businessName || !city || !address)) {
    go(
      '/signup',
      'error',
      'سیلر کے لیے کاروباری نام، شہر اور مکمل پتہ ضروری ہے۔'
    );
  }

  if (
    role === 'seller' &&
    !validGpsPair(registrationLatitude, registrationLongitude)
  ) {
    go(
      '/signup',
      'error',
      'سیلر کی رجسٹریشن لوکیشن حاصل کریں، پھر دوبارہ اکاؤنٹ بنائیں۔'
    );
  }

  if (
    role === 'seller' &&
    !validGpsPair(businessLatitude, businessLongitude)
  ) {
    go(
      '/signup',
      'error',
      'دکان یا گودام پر موجود ہو کر اس کی GPS لوکیشن حاصل کریں۔'
    );
  }

  if (
    role === 'seller' &&
    !validGpsPair(pinLatitude, pinLongitude)
  ) {
    go(
      '/signup',
      'error',
      'نقشے پر اپنی دکان یا گودام کا پن منتخب کریں۔'
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.APP_URL ?? 'https://bazaar-whole-sale.vercel.app'}/auth/callback?next=/dashboard`,
      data: {
        full_name: fullName,
        phone: phone || null,
        role,
        city,
        business_name: businessName,
        business_type: businessType,
        address,

        registration_latitude:
          role === 'seller' ? registrationLatitude : null,
        registration_longitude:
          role === 'seller' ? registrationLongitude : null,
        registration_accuracy_m:
          role === 'seller' ? registrationAccuracy : null,

        business_latitude:
          role === 'seller' ? businessLatitude : null,
        business_longitude:
          role === 'seller' ? businessLongitude : null,
        business_accuracy_m:
          role === 'seller' ? businessAccuracy : null,
      },
    },
  });

  if (error) go('/signup', 'error', error.message);

  if (role === 'seller' && data.user) {
    const admin = createAdminClient();

    const { error: locationError } = await admin
      .from('seller_locations')
      .upsert(
        {
          seller_id: data.user.id,
          business_pin_latitude: Number(pinLatitude),
          business_pin_longitude: Number(pinLongitude),
        },
        { onConflict: 'seller_id' }
      );

    if (locationError) {
      go(
        '/login',
        'message',
        'اکاؤنٹ بن گیا ہے، لیکن نقشے کا پن محفوظ نہیں ہوسکا۔ براہ کرم ایڈمن سے رابطہ کریں۔'
      );
    }
  }

  go(
    '/login',
    'message',
    'اکاؤنٹ کی تصدیق کے لیے اپنی ای میل چیک کریں۔'
  );
}

export async function signInAction(formData: FormData) {
  const email = field(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    go('/login', 'error', 'ای میل یا پاس ورڈ درست نہیں۔');
  }

  redirect('/dashboard');
}

export async function signOutAction() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  go('/login', 'message', 'آپ کامیابی سے لاگ آؤٹ ہوگئے۔');
}

export async function reviewSellerAction(formData: FormData) {
  const sellerId = field(formData, 'seller_id');
  const decision = field(formData, 'decision');
  const note = field(formData, 'note');

  if (
    !sellerId ||
    !['verified', 'rejected', 'under_review', 'suspended'].includes(decision)
  ) {
    go('/admin', 'error', 'درخواست درست نہیں۔');
  }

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

  if (profile?.role !== 'admin') {
    go('/dashboard', 'error', 'آپ کو ایڈمن کی اجازت حاصل نہیں۔');
  }

  const admin = createAdminClient();

  const { data: updatedSeller, error: sellerError } = await admin
    .from('seller_profiles')
    .update({
      verification_status: decision,
      verified_at:
        decision === 'verified' ? new Date().toISOString() : null,
      verified_by: user.id,
    })
    .eq('user_id', sellerId)
    .select('user_id')
    .maybeSingle();

  if (sellerError) {
    go(
      '/admin',
      'error',
      'سیلر کا اسٹیٹس اپ ڈیٹ نہیں ہوا: ' + sellerError.message
    );
  }

  if (!updatedSeller) {
    go('/admin', 'error', 'اس سیلر کا ریکارڈ نہیں ملا۔');
  }

  const { error: docsError } = await admin
    .from('verification_documents')
    .update({
      review_status: decision,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      reviewer_note: note || null,
    })
    .eq('seller_id', sellerId);

  if (docsError) {
    go(
      '/admin',
      'error',
      'سیلر کا اسٹیٹس اپ ڈیٹ ہوگیا، لیکن دستاویزات کا جائزہ محفوظ نہیں ہوا: ' +
        docsError.message
    );
  }

  const { error: auditError } = await admin
    .from('audit_logs')
    .insert({
      actor_id: user.id,
      action: 'seller_' + decision,
      entity_type: 'seller_profile',
      entity_id: sellerId,
      details: { note },
    });

  if (auditError) {
    go(
      '/admin',
      'error',
      'اسٹیٹس اپ ڈیٹ ہوگیا، لیکن Audit Log محفوظ نہیں ہوا: ' +
        auditError.message
    );
  }

  const successMessages: Record<string, string> = {
    verified: 'الحمدللہ! سیلر کامیابی سے ویریفائی ہوگیا۔',
    rejected: 'سیلر کی درخواست مسترد کردی گئی۔',
    under_review: 'سیلر کی درخواست مزید جانچ کے لیے بھیج دی گئی۔',
    suspended: 'سیلر کا اکاؤنٹ معطل کردیا گیا۔',
  };

  go(
    '/admin',
    'message',
    successMessages[decision] || 'سیلر کی درخواست اپ ڈیٹ ہوگئی۔'
  );
}

export async function uploadVerificationDocumentAction(
  formData: FormData
) {
  const documentType = field(formData, 'document_type');
  const file = formData.get('document');

 if (
    ![
      'identity_front',
      'identity_back',
      'selfie',
      'business_registration',
      'shop_photo',
      'address_proof',
      'other',
    ].includes(documentType) ||
    !(file instanceof File) ||
    file.size === 0
  ) {
    go(
      '/seller/documents',
      'error',
      'دستاویز کی قسم اور فائل منتخب کریں۔'
    );
  }

  if (
    file.size > 5 * 1024 * 1024 ||
    !['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)
  ) {
    go(
      '/seller/documents',
      'error',
      'صرف JPG، PNG یا PDF فائل، زیادہ سے زیادہ 5MB، اپ لوڈ کریں۔'
    );
  }
if (
    documentType === 'selfie' &&
    !['image/jpeg', 'image/png'].includes(file.type)
  ) {
    go(
      '/seller/documents',
      'error',
      'سیلفی کے لیے صرف JPG یا PNG تصویر اپ لوڈ کریں۔'
    );
  }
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

  if (profile?.role !== 'seller') {
    go('/dashboard', 'error', 'یہ سہولت صرف سیلر کے لیے ہے۔');
  }

  const safeName =
    file.name.replace(/[^a-zA-Z0-9.-]/g, '').slice(-90) || 'document';

  const path = `${user.id}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from('seller-verification')
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
if (uploadError) {
    go(
      '/seller/documents',
      'error',
   'فائل اپ لوڈ نہیں ہوسکی: ' + uploadError.message 
    );
  }
 

  const { error: recordError } = await supabase
    .from('verification_documents')
    .insert({
      seller_id: user.id,
      document_type: documentType,
      storage_path: path,
    });
if (recordError) {
    await supabase.storage
      .from('seller-verification')
      .remove([path]);

    go(
      '/seller/documents',
      'error',
   'دستاویز کا ریکارڈ محفوظ نہیں ہوسکا: ' + recordError.message 
    );
  }
 

  go(
    '/seller/documents',
    'message',
    'دستاویز محفوظ ہوگئی؛ ایڈمن جائزہ لے گا۔'
  );
}

export async function resetPasswordAction(formData: FormData) {
  const email = field(formData, 'email').toLowerCase();

  if (!email) {
    go('/forgot-password', 'error', 'براہ کرم ای میل درج کریں۔');
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo:
      'https://bazaar-whole-sale.vercel.app/auth/callback?next=/reset-password',
  });

  if (error) {
    go(
      '/forgot-password',
      'error',
      'Reset Email نہیں بھیجی جا سکی۔ دوبارہ کوشش کریں۔'
    );
  }

  go(
    '/forgot-password',
    'message',
    'اگر یہ اکاؤنٹ موجود ہے تو Password Reset کا لنک آپ کی ای میل پر بھیج دیا گیا ہے۔'
  );
}

export async function updatePasswordAction(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(
    formData.get('confirm_password') ?? ''
  );

  if (password.length < 8) {
    go(
      '/reset-password',
      'error',
      'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔'
    );
  }

  if (password !== confirmPassword) {
    go(
      '/reset-password',
      'error',
      'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔'
    );
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    go(
      '/login',
      'error',
      'Reset Link ختم ہو گیا ہے۔ نیا لنک حاصل کریں۔'
    );
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    go(
      '/reset-password',
      'error',
      'نیا پاس ورڈ محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔'
    );
  }

  await supabase.auth.signOut();

  go(
    '/login',
    'message',
    'آپ کا پاس ورڈ کامیابی سے تبدیل ہوگیا۔ اب نئے پاس ورڈ سے لاگ اِن کریں۔'
  );
}
