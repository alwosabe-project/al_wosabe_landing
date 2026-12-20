export type LocalText = { ar: string; en: string };
export const columns = ['company', 'navigation', 'branches', 'distributors', 'contact', 'links'] as const;
export type Column = (typeof columns)[number];
export type FooterLink = { label: LocalText; href: string };
export type Section = { type: Column; visible: boolean; title: LocalText; links: FooterLink[]; limit: number };
const label = (ar: string, en: string) => ({ ar, en });
export const titles = {
  company: label('عن الشركة', 'Company'),
  navigation: label('المنتجات', 'Products'),
  branches: label('الفروع', 'Branches'),
  distributors: label('شبكة الموزعين', 'Distributors'),
  contact: label('تواصل وطلب عرض سعر', 'Contact & Quote'),
  links: label('روابط سريعة', 'Quick links'),
};
export const texts = {
  description: label(
    'شركة يمنية عريقة في الاستيراد والتوزيع، تأسست منذ عام 1986، وتوفر منتجات موثوقة لقطاع المركبات والدراجات.',
    'A long-established Yemeni trading company founded in 1986, supplying reliable products for vehicles and motorcycles.',
  ),
  badge: label('منذ 1986', 'Since 1986'),
  address: label('صنعاء، الجمهورية اليمنية', "Sana'a, Yemen"),
  quote: label('طلب عرض السعر', 'Request a Quote'),
  whatsapp: label('تواصل عبر واتساب', 'Chat on WhatsApp'),
  message: label(
    'مرحباً، أريد التواصل مع الوصابي للتجارة.',
    'Hello, I would like to contact Al-Wosabe for Trading.',
  ),
  allBranches: label('استعراض كل الفروع', 'View All Branches'),
  allDistributors: label('كل الموزعين', 'All distributors'),
  rights: label('Al-Wosabe for Trading. جميع الحقوق محفوظة.', 'Al-Wosabe for Trading. All rights reserved.'),
  note: label('صُنع بعناية 🇾🇪', 'Crafted with care 🇾🇪'),
};
export const flags = { logo: true, phone: true, email: true, year: true };
export type FooterConfig = { logoId?: string; sections: Section[]; texts: typeof texts; flags: typeof flags };
export function section(type: Column): Section {
  return { type, title: { ...titles[type] }, visible: type !== 'distributors', links: [], limit: 100 };
}
export function defaultFooter(): FooterConfig {
  return {
    sections: columns.filter((k) => k !== 'links').map(section),
    texts: structuredClone(texts),
    flags: { ...flags },
  };
}
export function safeFooterLink(url: string) {
  if (!url || url.length > 512 || /[\s\\<>\u0000-\u001f]/.test(url)) return false;
  if (/^\/(?!\/)|^#[a-z]/i.test(url)) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}
