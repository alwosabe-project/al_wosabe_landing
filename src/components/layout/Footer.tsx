import Image from "next/image";
import { Mail, MapPin, Phone, MessageSquare, ArrowUpRight } from "lucide-react";
import { branches, company, content } from "@/data/site";
import type { Locale } from "@/lib/locales";
import { Container } from "@/components/ui/Container";
import { phoneHref, whatsappHref } from "@/lib/utils";
import { getSettings } from "@/lib/api";
import {PrivacySettingsButton} from '@/components/marketing/MarketingProvider';

export async function Footer({ locale }: { locale: Locale }) {
  const settings = await getSettings();
  const whatsappNumber = settings.whatsapp || company.whatsappNumber;
  const phone = settings.phone || whatsappNumber;
  const labels = content[locale];
  const year = new Date().getFullYear();
  const isAr = locale === "ar";

  const productLinks = isAr
    ? [
      ["كتالوج المنتجات", `/${locale}/products`],
      ["المدونة", `/${locale}/blog`],
      ["المناقصات المنفذة", `/${locale}/completed-tenders`],
    ]
    : [
      ["Product Catalog", `/${locale}/products`],
      ["Blog", `/${locale}/blog`],
      ["Completed Tenders", `/${locale}/completed-tenders`],
    ];

  const branchLinks = isAr
    ? [
      ["فرع صنعاء", "#branches"],
      ["فرع الحديدة", "#branches"],
      ["فرع المكلا", "#branches"],
      ["فرع عدن", "#branches"],
      ["فرع تعز", "#branches"],
    ]
    : [
      ["Sana'a Branch", "#branches"],
      ["Hodeidah Branch", "#branches"],
      ["Mukalla Branch", "#branches"],
      ["Aden Branch", "#branches"],
      ["Taiz Branch", "#branches"],
    ];

  const directMessage = isAr
    ? "مرحباً، أريد التواصل مع الوصابي للتجارة."
    : "Hello, I would like to contact Al-Wosabe for Trading.";

  return (
    <footer id="contact" className="relative overflow-hidden border-t border-outline bg-surface-alt py-16 text-content">
      <div className="blueprint-grid pointer-events-none absolute inset-0 z-0 opacity-40" />

      {/* Top hairline accent */}
      <div className="absolute inset-x-0 top-0 z-[1] h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent" />

      <Container className="relative z-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.9fr_0.9fr_1.1fr]">
          {/* Column 1: Info */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-start">
            <Image
              src="/logo.webp"
              alt={isAr ? "شعار الوصابي للتجارة" : "Al-Wosabe for Trading logo"}
              width={260}
              height={70}
              sizes="(max-width: 1280px) 175px, 195px"
              className="h-11 w-auto object-contain xl:h-12"
            />
            <p className="mt-6 max-w-sm text-sm leading-8 text-content-muted">{labels.footer.description}</p>
            {/* Social-proof badge */}
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-4 py-2 text-xs font-bold text-content-muted">
              <span className="inline-block h-2 w-2 rounded-full bg-brand" />
              <span className="text-brand-text">{isAr ? "منذ 1986" : "Since 1986"}</span>
            </div>
          </div>

          {/* Column 2: Products */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-start">
            <h3 className="font-display mb-5 w-full text-base font-bold text-content">{isAr ? "المنتجات" : "Products"}</h3>
            <div className="grid justify-items-center gap-2.5 text-sm text-content-muted sm:justify-items-start">
              {productLinks.map(([label, href]) => (
                <a
                  key={label}
                  href={href.startsWith('#') ? `/${locale}${href}` : href}
                  className="animated-underline w-fit transition-colors duration-300 hover:text-brand-text"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          {/* Column 3: Branches */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-start">
            <h3 className="font-display mb-5 w-full text-base font-bold text-content">{isAr ? "الفروع" : "Branches"}</h3>
            <div className="flex w-full flex-wrap justify-center gap-x-4 gap-y-2.5 text-sm text-content-muted sm:grid sm:gap-2.5">
              {branchLinks.map(([label, href]) => (
                <a
                  key={label}
                  href={href.startsWith('#') ? `/${locale}${href}` : href}
                  className="animated-underline w-fit transition-colors duration-300 hover:text-brand-text"
                >
                  {label}
                </a>
              ))}
              <a
                href={`/${locale}#branches`}
                className="mt-2 flex w-full items-center justify-center gap-1 text-xs font-bold text-brand-text transition-colors hover:text-brand-text sm:w-auto sm:justify-start"
              >
                <span>{isAr ? "استعراض كل الفروع" : "View All Branches"}</span>
                <ArrowUpRight size={14} className="rtl:-scale-x-100" />
              </a>
            </div>
          </div>

          {/* Column 4: Contact & Quote */}
          <div className="flex flex-col items-center text-center sm:items-start sm:text-start">
            <h3 className="font-display mb-5 w-full text-base font-bold text-content">{isAr ? "تواصل وطلب عرض سعر" : "Contact & Quote"}</h3>
            <div className="grid w-full justify-items-center gap-3 text-sm text-content-muted sm:justify-items-start">
              {/* Main Phone */}
              <a
                href={phoneHref(phone)}
                className="flex items-center gap-3 transition-colors duration-300 hover:text-brand-text"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                  <Phone size={15} aria-hidden="true" />
                </span>
                <span dir="ltr" className="font-bold">+{phone.replace(/^\+/, '')}</span>
              </a>

              {settings.email && <a href={`mailto:${settings.email}`} className="flex items-center gap-3 hover:text-brand-text"><Mail size={15} aria-hidden="true"/><span dir="ltr">{settings.email}</span></a>}
              {/* Main Office Location */}
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                  <MapPin size={15} aria-hidden="true" />
                </span>
                <span>{isAr ? "صنعاء، الجمهورية اليمنية" : "Sana'a, Yemen"}</span>
              </span>

              {/* Quote Request Form link */}
              <a
                href={`/${locale}#quote`}
                className="flex items-center gap-3 transition-colors duration-300 hover:text-brand-text"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                  <Mail size={15} aria-hidden="true" />
                </span>
                <span>{isAr ? "طلب عرض السعر" : "Request a Quote"}</span>
              </a>

              {/* WhatsApp Button */}
              <div className="mt-3 w-full max-w-[280px] sm:max-w-none">
                <a
                  href={whatsappHref(whatsappNumber, directMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-all duration-300 hover:bg-emerald-700 hover:scale-[1.02] active:scale-[0.98] w-full"
                >
                  <MessageSquare size={16} />
                  <span>{isAr ? "تواصل عبر واتساب" : "Chat on WhatsApp"}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom copyright footer */}
        <div className="mt-12 border-t border-outline pt-6">
          <div className="flex flex-col items-center justify-between gap-3 text-sm text-content-muted sm:flex-row">
            <span>© {year} Al-Wosabe for Trading. {labels.footer.rights}</span>
            <PrivacySettingsButton locale={locale}/>
            <span className="text-xs text-content-muted">{isAr ? "صُنع بعناية 🇾🇪" : "Crafted with care 🇾🇪"}</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
