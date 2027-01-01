'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

function go(path: string, type: string, message: string): never {
  redirect(`${path}?${type}=${encodeURIComponent(message)}`);
}

function validAccuracy(value: string): number | null {
  if (!value) return null;

  const number = Number(value);

  if (!Number.isFinite(number) || number <= 0) {
    return null;
  }

  return number;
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
async function validCnicImage(
  value: FormDataEntryValue | null
): Promise<boolean> {
  if (!(value instanceof File)) return false;

  if (value.size === 0 || value.size > 5 * 1024 * 1024) {
    return false;
  }

  if (value.type !== 'image/jpeg' && value.type !== 'image/png') {
    return false;
  }

  const bytes = new Uint8Array(
    await value.slice(0, 8).arrayBuffer()
  );

  const isJpeg =
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  return value.type === 'image/jpeg' ? isJpeg : isPng;
}
export async function signUpAction(formData: FormData) {
  const captchaToken = field(formData, 'cf-turnstile-response');

  if (!captchaToken) {
    go('/signup', 'error', 'براہ کرم سیکیورٹی چیک مکمل کریں۔');
  }

  const fullName = field(formData, 'full_name');
  const phone = field(formData, 'phone');
  const email = field(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');
  const role = field(formData, 'role');
  const city = field(formData, 'city');
const referralCode = field(formData, 'referral_code').toUpperCase();
  const businessName = field(formData, 'business_name');
  const businessType = field(formData, 'business_type');
  const address = field(formData, 'address');

  const cnicNumber = field(formData, 'cnic_number').replace(/[\s-]/g, '');
  const frontFile = formData.get('cnic_front');
  const backFile = formData.get('cnic_back');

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
    !['buyer', 'seller', 'representative'].includes(role)
  ) {
    go('/signup', 'error', 'براہ کرم تمام لازمی معلومات درست درج کریں۔');
  }

  if (role === 'seller' && (!businessName || !city || !address)) {
    go('/signup', 'error', 'سیلر کے لیے کاروباری نام، شہر اور مکمل پتہ ضروری ہے۔');
  }

  if (role === 'representative') {
    if (!city || !/^[0-9]{13}$/.test(cnicNumber)) {
      go('/signup', 'error', 'نمائندے کے لیے شہر اور درست 13 ہندسوں کا شناختی کارڈ نمبر ضروری ہے۔');
    }

    if (
      !(await validCnicImage(frontFile)) ||
      !(await validCnicImage(backFile))
    ) {
      go('/signup', 'error', 'شناختی کارڈ کی سامنے اور پیچھے والی درست JPG یا PNG تصاویر، زیادہ سے زیادہ 5MB، منتخب کریں۔');
    }
  }

  if (
    role === 'seller' &&
    !validGpsPair(registrationLatitude, registrationLongitude)
  ) {
    go('/signup', 'error', 'سیلر کی رجسٹریشن لوکیشن حاصل کریں۔');
  }

  if (
    role === 'seller' &&
    !validGpsPair(businessLatitude, businessLongitude)
  ) {
    go('/signup', 'error', 'دکان یا گودام کی GPS لوکیشن حاصل کریں۔');
  }

  if (
    role === 'seller' &&
    !validGpsPair(pinLatitude, pinLongitude)
  ) {
    go('/signup', 'error', 'نقشے پر دکان یا گودام کا پن منتخب کریں۔');
  }
let referralRepresentativeId: string | null = null;

if (role === 'representative' && referralCode) {
  go('/signup', 'error', 'نمائندے کی رجسٹریشن میں ریفرل کوڈ استعمال نہیں کیا جا سکتا۔');
}

if (
  (role === 'buyer' || role === 'seller') &&
  referralCode
) {
  const referralAdmin = createAdminClient();

  const { data: representative, error: referralError } =
    await referralAdmin
      .from('representative_applications')
      .select('user_id')
      .eq('referral_code', referralCode)
      .eq('status', 'approved')
      .maybeSingle();

  if (referralError || !representative) {
    go(
      '/signup',
      'error',
      'ریفرل کوڈ درست نہیں یا نمائندہ منظور شدہ نہیں ہے۔'
    );
  }

  referralRepresentativeId = representative.user_id;
}
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      captchaToken,
      emailRedirectTo: `${process.env.APP_URL ?? 'https://bazaar-whole-sale.vercel.app'}/auth/callback?next=/dashboard`,
      data: {
        full_name: fullName,
        phone: phone || null,

        // نمائندہ منظوری تک عام Buyer رہے گا۔
        role: role === 'representative' ? 'buyer' : role,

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

  if (!data.user) {
    go('/signup', 'error', 'اکاؤنٹ نہیں بن سکا۔ دوبارہ کوشش کریں۔');
  }
// خریدار یا سیلر کا ریفرل صرف ایک مرتبہ محفوظ کریں۔
if (
  referralRepresentativeId &&
  (role === 'buyer' || role === 'seller')
) {
  const referralAdmin = createAdminClient();

  const { error: attributionError } = await referralAdmin
    .from('referral_attributions')
    .insert({
      user_id: data.user.id,
      representative_id: referralRepresentativeId,
      referred_role: role,
      referral_code: referralCode,
    });

  if (attributionError) {
    await referralAdmin.auth.admin.deleteUser(data.user.id);

    go(
      '/signup',
      'error',
      'ریفرل ریکارڈ محفوظ نہیں ہوسکا۔ براہ کرم دوبارہ کوشش کریں۔'
    );
  }
}
  // نمائندے کی درخواست اور CNIC تصاویر محفوظ کریں۔
  if (role === 'representative') {
    const admin = createAdminClient();

    const front = frontFile as File;
    const back = backFile as File;

    const frontPath =
      `${data.user.id}/cnic_front.${front.type === 'image/png' ? 'png' : 'jpg'}`;

    const backPath =
      `${data.user.id}/cnic_back.${back.type === 'image/png' ? 'png' : 'jpg'}`;

    const cleanup = async () => {
      await admin.storage
        .from('representative-verification')
        .remove([frontPath, backPath]);

      await admin.auth.admin.deleteUser(data.user!.id);
    };

    const { error: frontError } = await admin.storage
      .from('representative-verification')
      .upload(frontPath, front, {
        contentType: front.type,
        upsert: false,
      });

    if (frontError) {
      await cleanup();
      go('/signup', 'error', 'شناختی کارڈ کی سامنے والی تصویر محفوظ نہیں ہوسکی۔ دوبارہ کوشش کریں۔');
    }

    const { error: backError } = await admin.storage
      .from('representative-verification')
      .upload(backPath, back, {
        contentType: back.type,
        upsert: false,
      });

    if (backError) {
      await cleanup();
      go('/signup', 'error', 'شناختی کارڈ کی پچھلی تصویر محفوظ نہیں ہوسکی۔ دوبارہ کوشش کریں۔');
    }

    const { error: applicationError } = await admin
      .from('representative_applications')
      .insert({
        user_id: data.user.id,
        city,
        cnic_number: cnicNumber,
        cnic_front_path: frontPath,
        cnic_back_path: backPath,
        status: 'pending',
      });

    if (applicationError) {
      await cleanup();
      go('/signup', 'error', 'نمائندے کی درخواست محفوظ نہیں ہوسکی۔ دوبارہ کوشش کریں۔');
    }

    go(
      '/login',
      'message',
      'نمائندے کی درخواست جمع ہوگئی ہے۔ ای میل کی تصدیق کریں؛ ایڈمن کی منظوری کے بعد نمائندے کا اکاؤنٹ فعال ہوگا۔'
    );
  }

  // موجودہ Seller کا نظام برقرار رہے گا۔
  if (role === 'seller') {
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
export async function signOutAction() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect('/login?message=' + encodeURIComponent('آپ کامیابی سے لاگ آؤٹ ہوگئے۔'));
}

export async function reviewSellerAction(formData: FormData) {
  const sellerId = field(formData, 'seller_id');
  const decision = field(formData, 'decision');
  const reviewerNote = field(formData, 'reviewer_note');

  const allowedDecisions = [
    'verified',
    'rejected',
    'under_review',
    'suspended',
  ];

  if (!sellerId || !allowedDecisions.includes(decision)) {
    go('/admin', 'error', 'درخواست کی معلومات درست نہیں ہیں۔');
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    go('/login', 'error', 'براہ کرم دوبارہ لاگ اِن کریں۔');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'admin') {
    go('/dashboard', 'error', 'آپ کو یہ کارروائی کرنے کی اجازت نہیں ہے۔');
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { error: sellerError } = await admin
    .from('seller_profiles')
    .update({
      verification_status: decision,
      verified_at: decision === 'verified' ? now : null,
      verified_by: decision === 'verified' ? user.id : null,
    })
    .eq('user_id', sellerId);

  if (sellerError) {
    go('/admin', 'error', 'سیلر کی تصدیق کی معلومات اپ ڈیٹ نہیں ہو سکیں۔');
  }

  const { error: documentsError } = await admin
    .from('verification_documents')
    .update({
      review_status: decision,
      reviewed_by: user.id,
      reviewed_at: now,
      reviewer_note: reviewerNote || null,
    })
    .eq('seller_id', sellerId);

  if (documentsError) {
    go('/admin', 'error', 'دستاویزات کی جائزہ معلومات محفوظ نہیں ہو سکیں۔');
  }

  const { error: auditError } = await admin
    .from('audit_logs')
    .insert({
      actor_id: user.id,
      action: `seller_${decision}`,
      entity_type: 'seller',
      entity_id: sellerId,
      details: {
        decision,
        reviewer_note: reviewerNote || null,
      },
    });

  if (auditError) {
    go('/admin', 'error', 'آڈٹ ریکارڈ محفوظ نہیں ہو سکا۔');
  }

  go('/admin', 'message', 'سیلر کی درخواست پر کارروائی مکمل ہوگئی ہے۔');
}

export async function resetPasswordAction(formData: FormData) {
  const email = field(formData, 'email').toLowerCase();
  const captchaToken = field(formData, 'cf-turnstile-response');

  if (!email) {
    go('/forgot-password', 'error', 'براہ کرم اپنی ای میل درج کریں۔');
  }

  if (!captchaToken) {
    go('/forgot-password', 'error', 'براہ کرم سیکیورٹی چیک مکمل کریں۔');
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.APP_URL}/auth/callback?next=/reset-password`,
    captchaToken,
  });

  if (error) {
    go('/forgot-password', 'error', error.message);
  }

  go(
    '/forgot-password',
    'message',
    'پاس ورڈ تبدیل کرنے کا لنک آپ کی ای میل پر بھیج دیا گیا ہے۔'
  );
}


export async function updatePasswordAction(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirm_password') ?? '');

  if (password.length < 8) {
    go('/reset-password', 'error', 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے۔');
  }

  if (password !== confirmPassword) {
    go('/reset-password', 'error', 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔');
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    go('/login', 'error', 'پاس ورڈ تبدیل کرنے کے لیے دوبارہ لنک حاصل کریں۔');
  }

  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    go('/reset-password', 'error', error.message);
  }

  await supabase.auth.signOut();

  go('/login', 'message', 'آپ کا پاس ورڈ کامیابی سے تبدیل ہوگیا ہے۔');
}
export async function signInAction(formData: FormData) {
  const email = field(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');
  const captchaToken = field(formData, 'cf-turnstile-response');

  if (!email || !password) {
    go('/login', 'error', 'ای میل اور پاس ورڈ درج کریں۔');
  }

  if (!captchaToken) {
    go('/login', 'error', 'براہ کرم سیکیورٹی چیک مکمل کریں۔');
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: {
      captchaToken,
    },
  });

  if (error) {
    go('/login', 'error', 'ای میل یا پاس ورڈ درست نہیں ہے، یا سیکیورٹی چیک ناکام ہوا ہے۔');
  }

  redirect('/dashboard');
}
export async function uploadVerificationDocumentAction(formData: FormData) {
  const supabase = await createClient();

  // لاگ اِن صارف کی تصدیق
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  // صرف سیلر کو اجازت
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'seller') {
    redirect('/dashboard');
  }

  const documentType = String(
    formData.get('document_type') ?? ''
  );

  const allowedTypes = [
    'identity',
    'identity_front',
    'identity_back',
    'selfie',
    'business_registration',
    'shop_photo',
    'address_proof',
    'other',
  ];

  if (!allowedTypes.includes(documentType)) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('دستاویز کی قسم درست نہیں ہے۔'));
  }

  const file = formData.get('document');

  if (!(file instanceof File) || file.size === 0) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('براہِ کرم فائل منتخب کریں۔'));
  }

  // زیادہ سے زیادہ 5MB
  if (file.size > 5 * 1024 * 1024) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('فائل کا سائز 5MB سے زیادہ نہیں ہونا چاہیے۔'));
  }

  // فائل کی قسم کی جانچ
  const allowedMimeTypes = [
    'image/jpeg',
    'image/png',
    'application/pdf',
  ];

  if (!allowedMimeTypes.includes(file.type)) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('صرف JPG، PNG یا PDF فائل اپ لوڈ کریں۔'));
  }

  if (documentType === 'selfie' &&
      !['image/jpeg', 'image/png'].includes(file.type)) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('سیلفی صرف JPG یا PNG میں اپ لوڈ کریں۔'));
  }

  // اصل فائل فارمیٹ کی جانچ
  const bytes = new Uint8Array(
    await file.slice(0, 8).arrayBuffer()
  );

  const isJpeg =
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;

  const isPdf =
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  const validFormat =
    (file.type === 'image/jpeg' && isJpeg) ||
    (file.type === 'image/png' && isPng) ||
    (file.type === 'application/pdf' && isPdf);

  if (!validFormat) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('فائل کا اصل فارمیٹ درست نہیں ہے۔'));
  }

  // محفوظ فائل نام
  const safeName = file.name
    .split(/[\\/]/)
    .pop()!
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-100);

  const storagePath =
    `${user.id}/${Date.now()}-${safeName}`;

  // پرائیویٹ Storage میں اپ لوڈ
  const { error: uploadError } = await supabase.storage
    .from('seller-verification')
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    redirect('/seller/documents?error=' +
      encodeURIComponent('فائل اپ لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔'));
  }

  // ڈیٹابیس میں ریکارڈ محفوظ
  const { error: insertError } = await supabase
    .from('verification_documents')
    .insert({
      seller_id: user.id,
      document_type: documentType,
      storage_path: storagePath,
    });

  if (insertError) {
    // ریکارڈ محفوظ نہ ہو تو اپ لوڈ فائل بھی حذف کریں
    await supabase.storage
      .from('seller-verification')
      .remove([storagePath]);

    redirect('/seller/documents?error=' +
      encodeURIComponent('دستاویز کا ریکارڈ محفوظ نہیں ہو سکا۔'));
  }

  redirect('/seller/documents?message=' +
    encodeURIComponent('دستاویز کامیابی سے اپ لوڈ ہو گئی ہے۔'));
}
export async function reviewRepresentativeAction(formData: FormData) {
  const representativeId = field(formData, 'representative_id');
  const decision = field(formData, 'decision');
  const reviewerNote = field(formData, 'reviewer_note');

  if (
    !representativeId ||
    !['approved', 'rejected'].includes(decision)
  ) {
    go(
      '/admin/representatives',
      'error',
      'درخواست کی معلومات درست نہیں ہیں۔'
    );
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    go('/login', 'error', 'براہ کرم دوبارہ لاگ اِن کریں۔');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'admin') {
    go(
      '/dashboard',
      'error',
      'آپ کو یہ کارروائی کرنے کی اجازت نہیں ہے۔'
    );
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { data: application, error: applicationError } = await admin
    .from('representative_applications')
    .select('user_id, status, referral_code')
    .eq('user_id', representativeId)
    .maybeSingle();

  if (applicationError || !application) {
    go(
      '/admin/representatives',
      'error',
      'نمائندے کی درخواست نہیں ملی۔'
    );
  }

  if (application.status !== 'pending') {
    go(
      '/admin/representatives',
      'error',
      'اس درخواست پر پہلے ہی کارروائی ہو چکی ہے۔'
    );
  }

  const referralCode =
    decision === 'approved'
      ? `BAZ-REP-${representativeId.replace(/-/g, '').slice(0, 12).toUpperCase()}`
      : null;

  if (decision === 'approved') {
    const { error: roleError } = await admin
      .from('profiles')
      .update({ role: 'representative' })
      .eq('id', representativeId);

    if (roleError) {
      go(
        '/admin/representatives',
        'error',
        'نمائندے کا اکاؤنٹ فعال نہیں ہو سکا۔'
      );
    }
  }

  const { error: updateError } = await admin
    .from('representative_applications')
    .update({
      status: decision,
      referral_code: referralCode,
      reviewed_by: user.id,
      reviewed_at: now,
      reviewer_note: reviewerNote || null,
      updated_at: now,
    })
    .eq('user_id', representativeId)
    .eq('status', 'pending');

  if (updateError) {
    go(
      '/admin/representatives',
      'error',
      'درخواست کا اسٹیٹس محفوظ نہیں ہو سکا۔'
    );
  }

  const { error: auditError } = await admin
    .from('audit_logs')
    .insert({
      actor_id: user.id,
      action: `representative_${decision}`,
      entity_type: 'representative',
      entity_id: representativeId,
      details: {
        decision,
        reviewer_note: reviewerNote || null,
        referral_code: referralCode,
      },
    });

  if (auditError) {
    go(
      '/admin/representatives',
      'error',
      'آڈٹ ریکارڈ محفوظ نہیں ہو سکا۔'
    );
  }

  go(
    '/admin/representatives',
    'message',
    decision === 'approved'
      ? 'نمائندے کی درخواست منظور ہوگئی ہے۔ ریفرل کوڈ بھی بن گیا ہے۔'
      : 'نمائندے کی درخواست مسترد ہوگئی ہے۔'
  );
}
