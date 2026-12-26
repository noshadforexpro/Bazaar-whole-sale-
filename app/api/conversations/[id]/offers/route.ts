import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getConversation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  conversationId: string
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { error: 'براہ کرم پہلے لاگ اِن کریں۔' },
        { status: 401 }
      ),
    };
  }

  const { data: conversation, error } = await supabase
    .from('conversations')
    .select('id, buyer_id, seller_id, product_id, status')
    .eq('id', conversationId)
    .maybeSingle();

  if (error || !conversation) {
    return {
      error: NextResponse.json(
        { error: 'گفتگو دستیاب نہیں ہے۔' },
        { status: 404 }
      ),
    };
  }

  if (
    user.id !== conversation.buyer_id &&
    user.id !== conversation.seller_id
  ) {
    return {
      error: NextResponse.json(
        { error: 'آپ کو اس گفتگو تک رسائی حاصل نہیں ہے۔' },
        { status: 403 }
      ),
    };
  }

  return { user, conversation };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: 'گفتگو کی شناخت درست نہیں ہے۔' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const access = await getConversation(supabase, id);

    if (access.error) return access.error;

    const { user, conversation } = access;

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const { data: offers, error } = await supabase
      .from('deal_offers')
      .select(
        'id, conversation_id, product_id, buyer_id, seller_id, offer_price_paisa, status, accepted_at, order_id, created_at, updated_at'
      )
      .eq('conversation_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: 'قیمت کی پیشکشیں حاصل نہیں ہو سکیں۔' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      offers: offers ?? [],
      currentUserId: user.id,
      role: profile?.role ?? null,
      conversation,
    });
  } catch {
    return NextResponse.json(
      { error: 'سرور سے رابطے میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: 'گفتگو کی شناخت درست نہیں ہے۔' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const access = await getConversation(supabase, id);

    if (access.error) return access.error;

    const { conversation } = access;

    if (conversation.status === 'closed') {
      return NextResponse.json(
        { error: 'یہ گفتگو بند ہو چکی ہے۔' },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'درخواست کا ڈیٹا درست نہیں ہے۔' },
        { status: 400 }
      );
    }

    const action = body.action;

    if (action === 'create_offer') {
      const price = Number(body.offer_price_paisa);

      if (!Number.isSafeInteger(price) || price <= 0) {
        return NextResponse.json(
          { error: 'درست قیمت درج کریں۔' },
          { status: 400 }
        );
      }

      const { data, error } = await supabase.rpc(
        'create_deal_offer',
        {
          p_conversation_id: id,
          p_offer_price_paisa: price,
        }
      );

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        offerId: data,
        message: 'قیمت کی پیشکش بھیج دی گئی ہے۔',
      });
    }

    if (action === 'accept_offer' || action === 'reject_offer') {
      const offerId = String(body.offer_id ?? '');

      if (!UUID_PATTERN.test(offerId)) {
        return NextResponse.json(
          { error: 'پیشکش کی شناخت درست نہیں ہے۔' },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc(
        'respond_to_deal_offer',
        {
          p_offer_id: offerId,
          p_accept: action === 'accept_offer',
        }
      );

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message:
          action === 'accept_offer'
            ? 'قیمت کی پیشکش قبول ہو گئی ہے۔'
            : 'قیمت کی پیشکش مسترد کر دی گئی ہے۔',
      });
    }

    if (action === 'create_order') {
      const offerId = String(body.offer_id ?? '');
      const quantity = Number(body.quantity);

      if (!UUID_PATTERN.test(offerId)) {
        return NextResponse.json(
          { error: 'پیشکش کی شناخت درست نہیں ہے۔' },
          { status: 400 }
        );
      }

      if (
        !Number.isSafeInteger(quantity) ||
        quantity <= 0
      ) {
        return NextResponse.json(
          { error: 'درست آرڈر کی مقدار درج کریں۔' },
          { status: 400 }
        );
      }

      const shippingName = String(body.shipping_name ?? '');
      const shippingPhone = String(body.shipping_phone ?? '');
      const shippingAddress = String(body.shipping_address ?? '');
      const shippingCity = String(body.shipping_city ?? '');
      const buyerNote = String(body.buyer_note ?? '');

      const { data, error } = await supabase.rpc(
        'create_order_from_accepted_offer',
        {
          p_offer_id: offerId,
          p_quantity: quantity,
          p_shipping_name: shippingName,
          p_shipping_phone: shippingPhone,
          p_shipping_address: shippingAddress,
          p_shipping_city: shippingCity,
          p_buyer_note: buyerNote,
        }
      );

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      const order = Array.isArray(data) ? data[0] : data;

      if (!order?.order_id || !order?.order_number) {
        return NextResponse.json(
          { error: 'آرڈر بنانے کی تصدیق موصول نہیں ہوئی۔' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        orderId: order.order_id,
        orderNumber: order.order_number,
      });
    }

    return NextResponse.json(
      { error: 'درخواست کی کارروائی درست نہیں ہے۔' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: 'سرور سے رابطے میں مسئلہ پیش آیا۔' },
      { status: 500 }
    );
  }
}
