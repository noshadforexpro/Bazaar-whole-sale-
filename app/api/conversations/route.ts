import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// صارف کی گفتگوؤں کی فہرست
export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      );
    }

    const { data: conversations, error } = await supabase
      .from('conversations')
      .select(
        'id, buyer_id, seller_id, product_id, status, last_message_at, created_at'
      )
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('last_message_at', { ascending: false });

    if (error) {
      console.error('Conversation list error:', error);
      return NextResponse.json(
        { error: 'گفتگوؤں کی فہرست حاصل نہیں ہو سکی۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      conversations: conversations ?? [],
    });
  } catch (error) {
    console.error('GET conversations error:', error);
    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}

// نئی گفتگو شروع کرنا یا پہلے سے موجود گفتگو حاصل کرنا
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const productId = String(body?.product_id ?? '').trim();

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(productId)) {
      return NextResponse.json(
        { error: 'درست پروڈکٹ منتخب کریں۔' },
        { status: 400 }
      );
    }

    // صرف خریدار نئی گفتگو شروع کر سکتا ہے
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: 'صارف کا پروفائل نہیں ملا۔' },
        { status: 403 }
      );
    }

    if (profile.role !== 'buyer') {
      return NextResponse.json(
        { error: 'نئی پروڈکٹ گفتگو صرف خریدار شروع کر سکتا ہے۔' },
        { status: 403 }
      );
    }

    // پروڈکٹ کی تصدیق
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, seller_id, status')
      .eq('id', productId)
      .maybeSingle();

    if (productError || !product || product.status !== 'active') {
      return NextResponse.json(
        { error: 'یہ پروڈکٹ دستیاب نہیں ہے۔' },
        { status: 404 }
      );
    }

    if (product.seller_id === user.id) {
      return NextResponse.json(
        { error: 'آپ اپنی ہی پروڈکٹ پر گفتگو شروع نہیں کر سکتے۔' },
        { status: 400 }
      );
    }

    // سیلر کی تصدیق
    const { data: seller, error: sellerError } = await supabase
      .from('seller_profiles')
      .select('user_id, verification_status')
      .eq('user_id', product.seller_id)
      .maybeSingle();

    if (
      sellerError ||
      !seller ||
      seller.verification_status !== 'verified'
    ) {
      return NextResponse.json(
        { error: 'اس سیلر کا اکاؤنٹ ابھی تصدیق شدہ نہیں ہے۔' },
        { status: 403 }
      );
    }

    // پہلے سے موجود گفتگو تلاش کریں
    const { data: existing, error: existingError } = await supabase
      .from('conversations')
      .select('*')
      .eq('buyer_id', user.id)
      .eq('product_id', productId)
      .maybeSingle();

    if (existingError) {
      console.error('Existing conversation error:', existingError);
      return NextResponse.json(
        { error: 'گفتگو چیک کرنے میں مسئلہ پیش آیا۔' },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json({
        success: true,
        conversation: existing,
        existing: true,
      });
    }

    // نئی گفتگو بنائیں
    const { data: conversation, error: createError } = await supabase
      .from('conversations')
      .insert({
        buyer_id: user.id,
        seller_id: product.seller_id,
        product_id: product.id,
        status: 'open',
      })
      .select('*')
      .single();

    if (createError) {
      // بیک وقت درخواست آنے پر پہلے سے بنی گفتگو دوبارہ حاصل کریں
      if (createError.code === '23505') {
        const { data: duplicate } = await supabase
          .from('conversations')
          .select('*')
          .eq('buyer_id', user.id)
          .eq('product_id', productId)
          .maybeSingle();

        if (duplicate) {
          return NextResponse.json({
            success: true,
            conversation: duplicate,
            existing: true,
          });
        }
      }

      console.error('Create conversation error:', createError);
      return NextResponse.json(
        { error: 'گفتگو شروع نہیں ہو سکی۔ دوبارہ کوشش کریں۔' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        conversation,
        existing: false,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST conversations error:', error);
    return NextResponse.json(
      { error: 'سرور میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
