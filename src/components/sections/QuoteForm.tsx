import { Button } from '@/components/ui/Button';
import type { Locale } from '@/lib/locales';

// All quote submissions use the cart checkout; keep the existing section props.
export function QuoteForm({ locale }: { locale: Locale; labels?: unknown; categories?: unknown; whatsappNumber?: string }) {
  const ar = locale === 'ar';
  return (
    <div className="rounded-2xl border border-outline bg-surface p-7 text-content shadow-[var(--shadow-elev-1)]">
      <h3 className="text-2xl font-bold">{ar ? 'جهّز طلب عرض السعر' : 'Prepare your quote request'}</h3>
      <p className="mt-4 leading-8 text-content-muted">{ar ? 'أضف المنتجات التي تحتاجها إلى السلة، وحدد الكميات، ثم أرسل اسمك ورقمك ومدينتك. يمكنك إضافة الشركة والبريد وملاحظة.' : 'Add products to your cart, select quantities, and send your name, phone and city. Company, email and a note are optional.'}</p>
      <div className="mt-6 flex flex-wrap gap-4">
        <Button href={`/${locale}/products`}>{ar ? 'اختيار المنتجات' : 'Choose products'}</Button>
        <Button href={`/${locale}/quote-cart`} variant="secondary">{ar ? 'عرض السلة وإرسال الطلب' : 'Review cart and send'}</Button>
      </div>
    </div>
  );
}
