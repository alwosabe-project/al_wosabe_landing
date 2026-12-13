import type {Product} from './api';

export function productDescription(product: Product, locale: string) {
  if (product.seoDescription?.trim()) return product.seoDescription;
  for (const source of [product.shortDescription, product.description]) {
    const text = source?.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (text) return text.length <= 180 ? text : text.slice(0, 179).replace(/\s+\S*$/, '') + '…';
  }
  const facts = [product.name, product.primaryCategory?.name, product.brand?.name].filter(Boolean).join(' · ');
  return locale === 'ar' ? `تعرف على ${facts} لدى الوصابي للتجارة.` : `Explore ${facts} at Al-Wosabe for Trading.`;
}
