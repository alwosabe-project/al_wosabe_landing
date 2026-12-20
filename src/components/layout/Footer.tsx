import Image from 'next/image';
import { Mail, MapPin, Phone, MessageSquare, ArrowUpRight } from 'lucide-react';
import { defaultFooter, safeFooterLink, type FooterConfig } from '@/lib/footer-config';
import { company } from '@/data/site';
import type { Locale } from '@/lib/locales';
import { Container } from '@/components/ui/Container';
import { phoneHref, whatsappHref } from '@/lib/utils';
import { apiGet, getSettings } from '@/lib/api';
import { getNavigation, getBranches, getDistributors } from '@/lib/website-data';
import { navigationLabel, navigationHref } from '@/lib/website';
import { CityLink } from '@/components/branches/BranchLocator';
import { PrivacySettingsButton } from '@/components/marketing/MarketingProvider';

export async function Footer({ locale }: { locale: Locale }) {
  const [settings, navigation, directory, network, footer] = await Promise.all([
    getSettings(),
    getNavigation(),
    getBranches(locale),
    getDistributors(locale),
    apiGet<{ data: FooterConfig; meta?: { logoUrl?: string } }>('/api/v1/public/footer', ['footer']).catch(() => ({
      data: defaultFooter(),
      meta: { logoUrl: '' },
    })),
  ]);
  const config = footer.data;
  const { flags, texts } = config;
  const text = (key: keyof typeof texts) => texts[key][locale];
  const whatsappNumber = settings.whatsapp || company.whatsappNumber;
  const phone = settings.phone || whatsappNumber;

  const year = new Date().getFullYear();
  const isAr = locale === 'ar';

  const productLinks = navigation.items
    .filter((item) => item.visibleInFooter && item.key !== 'branches')
    .map((item) => [navigationLabel(item.key, locale), navigationHref(item.key, locale)]);
  const branchLinks = navigation.items.find((item) => item.key === 'branches')?.visibleInFooter
    ? directory.cities
    : [];

  return (
    <footer
      id="contact"
      className="relative overflow-hidden border-t border-outline bg-surface-alt py-16 text-content"
    >
      <div className="blueprint-grid pointer-events-none absolute inset-0 z-0 opacity-40" />

      {/* Top hairline accent */}
      <div className="absolute inset-x-0 top-0 z-[1] h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent" />

      <Container className="relative z-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {config.sections.map((s, index) => {
            if (!s.visible) return null;
            const title = s.title[locale];
            const links = s.links
              .filter((l) => safeFooterLink(l.href))
              .map((l) => [
                l.label[locale],
                l.href.startsWith('/') && !/^\/(ar|en)(\/|$)/.test(l.href) ? '/' + locale + l.href : l.href,
              ]);
            if (s.type === 'company')
              return (
                <div
                  key={index}
                  className="flex min-w-0 flex-col items-center break-words text-center sm:items-start sm:text-start"
                >
                  {flags.logo && (
                    <Image
                      src={footer.meta?.logoUrl || '/logo.webp'}
                      alt={isAr ? 'شعار الوصابي للتجارة' : 'Al-Wosabe for Trading logo'}
                      width={260}
                      height={70}
                      sizes="(max-width: 1280px) 175px, 195px"
                      className="h-11 w-auto object-contain xl:h-12"
                    />
                  )}
                  {text('description') && (
                    <p className="mt-6 max-w-sm text-sm leading-8 text-content-muted">{text('description')}</p>
                  )}
                  {/* Social-proof badge */}
                  {text('badge') && (
                    <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-outline bg-surface px-4 py-2 text-xs font-bold text-content-muted">
                      <span className="inline-block h-2 w-2 rounded-full bg-brand" />
                      <span className="text-brand-text">{text('badge')}</span>
                    </div>
                  )}
                </div>
              );
            if (s.type === 'links' || s.type === 'navigation')
              return (
                <div
                  key={index}
                  className="flex min-w-0 flex-col items-center break-words text-center sm:items-start sm:text-start"
                >
                  <h3 className="font-display mb-5 w-full text-base font-bold text-content">{title}</h3>
                  <div className="grid justify-items-center gap-2.5 text-sm text-content-muted sm:justify-items-start">
                    {(s.type === 'links' ? links : productLinks).map(([label, href], i) => (
                      <a
                        key={i}
                        href={href.startsWith('#') ? `/${locale}${href}` : href}
                        className="animated-underline w-fit transition-colors duration-300 hover:text-brand-text"
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              );
            if (s.type === 'branches' || s.type === 'distributors') {
              const distributor = s.type === 'distributors';
              const cities = (distributor ? network.cities : branchLinks).slice(0, s.limit);
              const all = text(distributor ? 'allDistributors' : 'allBranches');
              if (!cities.length) return null;
              return (
                <div
                  key={index}
                  className="flex min-w-0 flex-col items-center break-words text-center sm:items-start sm:text-start"
                >
                  <h3 className="font-display mb-5 w-full text-base font-bold text-content">{title}</h3>
                  <div className="flex w-full flex-wrap justify-center gap-x-4 gap-y-2.5 text-sm text-content-muted sm:grid sm:gap-2.5">
                    {cities.map((city) =>
                      distributor ? (
                        <a
                          key={city.id}
                          className="animated-underline focus-ring"
                          href={`/${locale}?distributorCity=${encodeURIComponent(city.key)}#distribution`}
                        >
                          {city.name}
                        </a>
                      ) : (
                        <CityLink
                          key={city.id}
                          locale={locale}
                          cityKey={city.key}
                          className="animated-underline focus-ring w-fit transition-colors duration-300 hover:text-brand-text"
                        >
                          {city.name}
                        </CityLink>
                      ),
                    )}
                    {all && (
                      <a
                        href={`/${locale}#${distributor ? 'distribution' : 'branches'}`}
                        className="mt-2 flex w-full items-center justify-center gap-1 text-xs font-bold text-brand-text transition-colors hover:text-brand-text sm:w-auto sm:justify-start"
                      >
                        <span>{all}</span>
                        <ArrowUpRight size={14} className="rtl:-scale-x-100" />
                      </a>
                    )}
                  </div>
                </div>
              );
            }
            return (
              <div
                key={index}
                className="flex min-w-0 flex-col items-center break-words text-center sm:items-start sm:text-start"
              >
                <h3 className="font-display mb-5 w-full text-base font-bold text-content">{title}</h3>
                <div className="grid w-full justify-items-center gap-3 text-sm text-content-muted sm:justify-items-start">
                  {/* Main Phone */}
                  {flags.phone && (
                    <a
                      href={phoneHref(phone)}
                      className="flex items-center gap-3 transition-colors duration-300 hover:text-brand-text"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                        <Phone size={15} aria-hidden="true" />
                      </span>
                      <span dir="ltr" className="font-bold">
                        +{phone.replace(/^\+/, '')}
                      </span>
                    </a>
                  )}

                  {flags.email && settings.email && (
                    <a href={`mailto:${settings.email}`} className="flex items-center gap-3 hover:text-brand-text">
                      <Mail size={15} aria-hidden="true" />
                      <span dir="ltr">{settings.email}</span>
                    </a>
                  )}
                  {/* Main Office Location */}
                  {text('address') && (
                    <span className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                        <MapPin size={15} aria-hidden="true" />
                      </span>
                      <span>{text('address')}</span>
                    </span>
                  )}

                  {/* Quote Request Form link */}
                  {text('quote') && (
                    <a
                      href={`/${locale}#quote`}
                      className="flex items-center gap-3 transition-colors duration-300 hover:text-brand-text"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-brand text-brand-text">
                        <Mail size={15} aria-hidden="true" />
                      </span>
                      <span>{text('quote')}</span>
                    </a>
                  )}

                  {/* WhatsApp Button */}
                  {text('whatsapp') && (
                    <div className="mt-3 w-full max-w-[280px] sm:max-w-none">
                      <a
                        href={whatsappHref(whatsappNumber, text('message'))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="focus-ring flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-all duration-300 hover:bg-emerald-700 hover:scale-[1.02] active:scale-[0.98] w-full"
                      >
                        <MessageSquare size={16} />
                        <span>{text('whatsapp')}</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom copyright footer */}
        <div className="mt-12 border-t border-outline pt-6">
          <div className="flex flex-col items-center justify-between gap-3 text-sm text-content-muted sm:flex-row">
            <span>
              {flags.year && `© ${year} `}
              {text('rights')}
            </span>
            <PrivacySettingsButton locale={locale} />
            <span className="text-xs text-content-muted">{text('note')}</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
