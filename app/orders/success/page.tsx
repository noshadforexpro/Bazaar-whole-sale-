import Link from 'next/link';

type Props = {
  searchParams: Promise<{
    number?: string;
  }>;
};

export default async function OrderSuccessPage({
  searchParams,
}: Props) {
  const { number } = await searchParams;

  return (
    <main
      dir="rtl"
      style={{
        maxWidth: 600,
        margin: '50px auto',
        padding: 24,
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 65 }}>✅</div>

      <h1 style={{ color: '#087443' }}>
        آپ کا آرڈر کامیابی سے محفوظ ہوگیا!
      </h1>

      <p>
        آپ کا آرڈر بازار میں درج ہو چکا ہے۔
      </p>

      {number && (
        <div
          style={{
            background: '#f1f7f3',
            padding: 18,
            borderRadius: 10,
            margin: '24px 0',
          }}
        >
          <p>آپ کا آرڈر نمبر</p>
          <strong style={{ fontSize: 22 }}>
            {number}
          </strong>
        </div>
      )}

      <p>
        آرڈر کی موجودہ حالت: ادائیگی کا انتظار
      </p>

      <p style={{ color: '#666' }}>
        آن لائن ادائیگی کا نظام ابھی شامل کیا جانا باقی ہے۔
      </p>

      <Link
        href="/"
        style={{
          display: 'inline-block',
          background: '#087443',
          color: 'white',
          padding: '13px 25px',
          borderRadius: 8,
          textDecoration: 'none',
          marginTop: 15,
        }}
      >
        مارکیٹ پلیس پر واپس جائیں
      </Link>
    </main>
  );
}
