'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShieldCheck,
  Store,
  ShoppingCart,
  MapPin,
  PackageCheck,
  ChevronDown,
  Menu,
  BadgeCheck,
  ArrowLeft,
  Boxes,
  Shirt,
  Smartphone,
  Coffee,
  House,
  Sparkles,
  MessageCircle,
} from 'lucide-react';

type Product = {
  id: string;
  sellerId: string;
  name: string;
  category: string;
  city: string;
  seller: string;
  price: number;
  moq: number;
  unit: string;
  verified: boolean;
  icon: string;
  tag: string;
  imageUrl: string | null;
};

const money = (n: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(n);

export default function Home({
  products,
}: {
  products: Product[];
}) {
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('تمام مصنوعات');
  const [city, setCity] = useState('تمام شہر');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [cart, setCart] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [chatLoadingId, setChatLoadingId] = useState('');

  const categoryOptions = [
    'تمام مصنوعات',
    ...Array.from(new Set(products.map((p) => p.category))),
  ];

  const cities = [
    'تمام شہر',
    ...Array.from(
      new Set(products.map((p) => p.city).filter(Boolean))
    ),
  ];

  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          (selectedCategory === 'تمام مصنوعات' ||
            p.category === selectedCategory) &&
          (city === 'تمام شہر' || p.city === city) &&
          (!verifiedOnly || p.verified) &&
          (p.name + ' ' + p.seller + ' ' + p.category)
            .toLowerCase()
            .includes(query.toLowerCase())
      ),
    [products, query, selectedCategory, city, verifiedOnly]
  );

  const add = (id: string) => {
    setCart((old) => [...old, id]);
    setNotice(
      'پروڈکٹ ڈیمو کارٹ میں شامل ہوگئی۔ حقیقی آرڈر کا نظام اگلے مرحلے میں منسلک ہوگا۔'
    );
    setTimeout(() => setNotice(''), 4500);
  };

  // خریدار کے لیے سیلر سے گفتگو شروع کرنا
  const startConversation = async (productId: string) => {
    try {
      setChatLoadingId(productId);
      setNotice('');

      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_id: productId,
        }),
      });

      const result = await response.json();

      if (response.status === 401) {
        setNotice('گفتگو شروع کرنے کے لیے پہلے لاگ اِن کریں۔');
        router.push('/login');
        return;
      }

      if (!response.ok || !result.conversation?.id) {
        setNotice(result.error || 'گفتگو شروع نہیں ہو سکی۔');
        return;
      }

      router.push(`/chat/${result.conversation.id}`);
    } catch (error) {
      console.error('Start conversation error:', error);
      setNotice('سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔');
    } finally {
      setChatLoadingId('');
    }
  };

  return (
    <main>
      <div className="topline">
        <div className="wrap topinner">
          <span>
            <ShieldCheck size={15} /> اعتماد کے ساتھ ہول سیل خریداری
          </span>
          <span>پاکستان بھر میں کاروبار کے لیے بنایا گیا</span>
        </div>
      </div>

      <header className="header">
        <div className="wrap nav">
          <button className="mobileMenu" aria-label="مینو">
            <Menu />
          </button>

          <a className="brand" href="#">
            <span className="brandmark">
              <Boxes size={25} />
            </span>
            <span>
              <b>بازار</b>
              <small>WHOLESALE PAKISTAN</small>
            </span>
          </a>

          <div className="navlinks">
            <a href="#market">مارکیٹ پلیس</a>
            <a href="#how">طریقۂ کار</a>
            <a href="#seller">سیلر بنیں</a>
          </div>

          <div className="navactions">
            <Link className="ghost" href="/login">
              لاگ اِن
            </Link>
            <Link className="primary" href="/signup">
              اکاؤنٹ بنائیں <ArrowLeft size={16} />
            </Link>
            <button
              className="cartbtn"
              onClick={() =>
                setNotice(`ڈیمو کارٹ میں ${cart.length} آئٹم ہیں۔`)
              }
            >
              <ShoppingCart size={19} />
              <span>{cart.length}</span>
            </button>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="wrap herogrid">
          <div className="herocopy">
            <div className="eyebrow">
              <Sparkles size={15} /> پاکستان کی ہول سیل مارکیٹ، اب آن لائن
            </div>

            <h1>
              اپنے کاروبار کے لیے
              <br />
              <em>بہترین ہول سیل ریٹ</em>
              <br />
              ایک ہی جگہ
            </h1>

            <p>
              پاکستان کے مختلف شہروں کے سپلائرز تلاش کریں، قیمتوں کا موازنہ
              کریں اور تصدیق شدہ کاروباروں سے خریداری کا آغاز کریں۔
            </p>

            <div className="herobuttons">
              <a className="primary large" href="#market">
                مصنوعات دیکھیں <ArrowLeft size={18} />
              </a>
              <Link className="outline large" href="/signup">
                اپنا کاروبار رجسٹر کریں
              </Link>
            </div>

            <div className="trustrow">
              <span>
                <BadgeCheck size={17} /> تصدیق شدہ سیلرز
              </span>
              <span>
                <PackageCheck size={17} /> بلک آرڈرز
              </span>
              <span>
                <ShieldCheck size={17} /> محفوظ چیک آؤٹ کا منصوبہ
              </span>
            </div>
          </div>

          <div className="heroart">
            <div className="artcircle">
              <div className="artemoji">📦</div>

              <div className="floatcard f1">
                <span className="floaticon">✓</span>
                <div>
                  <b>ویریفائیڈ سیلر</b>
                  <small>کاروبار کی تصدیق</small>
                </div>
              </div>

              <div className="floatcard f2">
                <span className="miniemoji">🏪</span>
                <div>
                  <b>ہول سیل مارکیٹ</b>
                  <small>پاکستان بھر سے</small>
                </div>
              </div>

              <div className="artlabel">
                B2B <span>TRADE</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="stats">
        <div className="wrap statgrid">
          <div>
            <b>5 بڑے شہر</b>
            <span>ابتدائی مارکیٹ فوکس</span>
          </div>
          <div>
            <b>تمام کیٹیگریز</b>
            <span>ایک سے زیادہ کاروباری شعبے</span>
          </div>
          <div>
            <b>Verified</b>
            <span>سیلر منظوری کا نظام</span>
          </div>
          <div>
            <b>شفاف فیس</b>
            <span>آرڈر پر واضح کمیشن</span>
          </div>
        </div>
      </section>

      <section id="market" className="market section">
        <div className="wrap">
          <div className="sectionhead">
            <div>
              <span className="kicker">ہول سیل کیٹلاگ</span>
              <h2>مارکیٹ سے مصنوعات تلاش کریں</h2>
              <p>
                یہاں صرف منظور شدہ اور ویریفائیڈ سیلرز کی اصل مصنوعات دکھائی
                جائیں گی۔
              </p>
            </div>

            <button
              className="textbutton"
              onClick={() => {
                setSelectedCategory('تمام مصنوعات');
                setCity('تمام شہر');
                setQuery('');
                setVerifiedOnly(false);
              }}
            >
              تمام مصنوعات <ArrowLeft size={16} />
            </button>
          </div>

          <div className="filters">
            <label className="searchbox">
              <Search size={19} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="پروڈکٹ، برانڈ یا سیلر تلاش کریں..."
              />
            </label>

            <label className="selectbox">
              <MapPin size={17} />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>

            <button
              className={`verifyfilter ${verifiedOnly ? 'active' : ''}`}
              onClick={() => setVerifiedOnly(!verifiedOnly)}
            >
              <ShieldCheck size={17} /> صرف ویریفائیڈ
            </button>
          </div>

          <div className="categoryrow">
            {categoryOptions.map((c, i) => (
              <button
                key={c}
                className={`categorychip ${
                  selectedCategory === c ? 'selected' : ''
                }`}
                onClick={() => setSelectedCategory(c)}
              >
                {i === 0 ? (
                  <Boxes size={17} />
                ) : i === 1 ? (
                  <Shirt size={17} />
                ) : i === 2 ? (
                  <Smartphone size={17} />
                ) : i === 3 ? (
                  <House size={17} />
                ) : i === 4 ? (
                  <Coffee size={17} />
                ) : (
                  <Store size={17} />
                )}
                {c}
              </button>
            ))}
          </div>

          <div className="productgrid">
            {filtered.map((p) => (
              <article className="productcard" key={p.id}>
                <div className="productvisual">
                  <span className="producttag">{p.tag}</span>

                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                      }}
                    />
                  ) : (
                    <span className="productemoji">{p.icon}</span>
                  )}

                  <button className="heart" aria-label="پسندیدہ">
                    ♡
                  </button>
                </div>

                <div className="productinfo">
                  <span className="productcat">{p.category}</span>
                  <h3>{p.name}</h3>

                  <div className="sellerline">
                    <Store size={14} />
                    {p.seller}
                  </div>

                  <div className="sellerbottom">
                    <span className="citylabel">
                      <MapPin size={13} />
                      {p.city}
                    </span>

                    {p.verified ? (
                      <span className="verified">
                        <BadgeCheck size={14} /> ویریفائیڈ
                      </span>
                    ) : (
                      <span className="pending">تصدیق باقی</span>
                    )}
                  </div>

                  <div className="pricebox">
                    <div>
                      <strong>{money(p.price)}</strong>
                      <small>{p.unit}</small>
                    </div>
                    <span>کم از کم {p.moq} عدد</span>
                  </div>

                  <Link
                    href={`/checkout/${p.id}`}
                    className="addcart"
                  >
                    آرڈر کی تفصیل <ArrowLeft size={16} />
                  </Link>

                  <button
                    type="button"
                    className="addcart"
                    style={{
                      width: '100%',
                      marginTop: '8px',
                      cursor: 'pointer',
                    }}
                    onClick={() => startConversation(p.id)}
                    disabled={chatLoadingId === p.id}
                  >
                    <MessageCircle size={17} />
                    {chatLoadingId === p.id
                      ? 'گفتگو شروع ہو رہی ہے...'
                      : 'سیلر سے بات کریں'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="empty">
              <Search size={28} />
              <b>کوئی پروڈکٹ نہیں ملی</b>
              <span>
                فی الحال کوئی منظور شدہ پروڈکٹ موجود نہیں یا آپ کے فلٹر سے
                مطابقت نہیں رکھتی۔
              </span>
            </div>
          )}

          <div className="demoNote">
            <ShieldCheck size={18} />
            <span>
              <b>شفافیت ضروری ہے:</b> مارکیٹ میں صرف فعال مصنوعات اور
              ویریفائیڈ سیلرز کی لسٹنگ دکھائی جائے گی۔
            </span>
          </div>
        </div>
      </section>

      <section id="how" className="how section">
        <div className="wrap">
          <div className="centerhead">
            <span className="kicker">آسان کاروبار</span>
            <h2>خریداری کیسے ہوگی؟</h2>
            <p>
              خریدار کے لیے سادہ، سیلر کے لیے منظم اور ایڈمن کے لیے قابلِ
              نگرانی نظام۔
            </p>
          </div>

          <div className="steps">
            <div className="step">
              <span className="stepno">01</span>
              <div className="stepicon">🔎</div>
              <h3>مصنوعات تلاش کریں</h3>
              <p>
                شہر، کیٹیگری اور ہول سیل قیمت کے مطابق سپلائر منتخب کریں۔
              </p>
            </div>

            <div className="step">
              <span className="stepno">02</span>
              <div className="stepicon">🛡️</div>
              <h3>سیلر کی تصدیق دیکھیں</h3>
              <p>
                کاروباری پروفائل، کم از کم مقدار اور آرڈر کی شرائط پڑھیں۔
              </p>
            </div>

            <div className="step">
              <span className="stepno">03</span>
              <div className="stepicon">💳</div>
              <h3>محفوظ ادائیگی</h3>
              <p>
                منظور شدہ پیمنٹ پارٹنر کے چیک آؤٹ سے ادائیگی کریں۔
              </p>
            </div>

            <div className="step">
              <span className="stepno">04</span>
              <div className="stepicon">📦</div>
              <h3>آرڈر ٹریک کریں</h3>
              <p>
                آرڈر اسٹیٹس، رسید اور تنازع کی درخواست ایک جگہ دیکھیں۔
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="seller" className="sellercta">
        <div className="wrap ctainner">
          <div>
            <span className="kicker light">ہول سیل کاروبار کرتے ہیں؟</span>
            <h2>
              اپنی دکان کو پاکستان بھر کے خریداروں تک پہنچائیں
            </h2>
            <p>
              سیلر رجسٹریشن کے بعد دستاویزات کی جانچ اور ایڈمن منظوری کا
              مرحلہ ہوگا۔
            </p>
          </div>

          <Link className="whitebtn" href="/signup">
            سیلر بننے کا آغاز کریں <ArrowLeft size={17} />
          </Link>
        </div>
      </section>

      <footer>
        <div className="wrap footerinner">
          <a className="brand footerbrand" href="#">
            <span className="brandmark">
              <Boxes size={23} />
            </span>
            <span>
              <b>بازار</b>
              <small>WHOLESALE PAKISTAN</small>
            </span>
          </a>

          <span>© 2026 بازار — پاکستان B2B ہول سیل مارکیٹ پلیس</span>
          <span className="footlinks">رازداری · شرائط · رابطہ</span>
        </div>
      </footer>

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice('')}>×</button>
        </div>
      )}
    </main>
  );
}
