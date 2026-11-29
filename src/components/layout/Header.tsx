"use client";

import { CartLink } from '@/components/catalog/QuoteCart';
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { quoteCta, navigation } from "@/data/site";
import type { Locale } from "@/lib/locales";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function Header({ locale, alternatePaths }: { locale: Locale; alternatePaths?: Record<string, string> }) {
  const menuButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("home");
  const otherLocale = locale === "ar" ? "en" : "ar";
  const cta = quoteCta[locale];
  const links = navigation[locale];
  const pathname = usePathname();
  const isHome = pathname.replace(/\/$/, '') === `/${locale}`;
  const pageLinks = [
    { path: 'products', label: locale === 'ar' ? 'الكتالوج' : 'Catalog', active: new RegExp(`^/${locale}/(products|categories)(/|$)`).test(pathname) },
    { path: 'blog', label: locale === 'ar' ? 'المدونة' : 'Blog', active: pathname.startsWith(`/${locale}/blog`) },
    { path: 'completed-tenders', label: locale === 'ar' ? 'المناقصات المنفذة' : 'Completed Tenders', active: pathname.startsWith(`/${locale}/completed-tenders`) },
  ];
  const sectionActive = (id: string) => isHome ? activeSection === id : pathname.startsWith(`/${locale}/${id}`);


  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const sectionIds = links.map(([, id]) => id);

    const handleIntersection = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    };

    const observer = new IntersectionObserver(handleIntersection, {
      rootMargin: "-30% 0px -50% 0px",
      threshold: 0.1,
    });

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    const handleScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 50) {
        const lastId = sectionIds[sectionIds.length - 1];
        if (lastId) {
          setActiveSection(lastId);
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [links, isHome, pathname]);

  return (
    <header
      onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); menuButton.current?.focus(); } }}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled
          ? "border-b border-outline bg-surface/95 shadow-[var(--shadow-elev-1)] backdrop-blur-2xl"
          : "border-b border-outline/80 bg-surface/95 backdrop-blur-xl",
      )}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Link
          href={`/${locale}#home`}
          className="focus-ring group flex items-center"
          aria-label={locale === "ar" ? "الوصابي للتجارة" : "Al-Wosabe for Trading"}
        >
          <Image
            src="/logo.webp"
            alt=""
            width={220}
            height={55}
            sizes="(max-width: 640px) 110px, (max-width: 1280px) 147px, 162px"
            priority
            className="h-8 w-auto max-w-[110px] object-contain transition-opacity duration-300 group-hover:opacity-90 sm:h-10 sm:max-w-none xl:h-11"
          />
        </Link>

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main navigation">
          {pageLinks.map(link => <Link key={link.path} href={`/${locale}/${link.path}`} aria-current={link.active ? 'page' : undefined} className={cn("animated-underline focus-ring rounded-md px-3.5 py-2 text-sm font-bold", link.active ? "active text-brand-text" : "text-content-muted hover:text-brand-text")}>{link.label}</Link>)}
          {links.filter(([, id]) => !['products', 'quote'].includes(id)).map(([label, id]) => {
            const isActive = sectionActive(id);
            return (
              <a
                key={id}
                href={`/${locale}#${id}`}
                aria-current={isActive ? (isHome && id !== 'home' ? 'location' : 'page') : undefined}
                className={cn(
                  "animated-underline focus-ring relative rounded-md px-3.5 py-2 text-sm font-bold transition-colors duration-300",
                  isActive ? "active text-brand-text" : "text-content-muted hover:text-brand-text",
                )}
              >
                {label}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 xl:flex"><CartLink locale={locale} />
          <Link
            href={alternatePaths?.[otherLocale] || `/${otherLocale}`}
            className="focus-ring group flex h-11 w-11 items-center justify-center rounded-full border border-outline bg-surface text-content transition-all duration-300 hover:border-brand/50 hover:bg-brand/10"
            aria-label={locale === "ar" ? "تغيير اللغة إلى الإنجليزية" : "Switch language to English"}
          >
            <Globe className="h-5 w-5 text-content-muted transition-transform duration-500 group-hover:rotate-12 group-hover:text-brand-text" />
          </Link>
          <Button href={`/${locale}/quote-cart`} className="min-h-11 px-4 py-2">
            {cta}
          </Button>
        </div>

        <div className="flex items-center gap-3 xl:hidden"><CartLink locale={locale} />
          <Link
            href={alternatePaths?.[otherLocale] || `/${otherLocale}`}
            className="focus-ring group flex h-11 w-11 items-center justify-center rounded-full border border-outline bg-surface text-content transition-all duration-300 hover:border-brand/50 hover:bg-brand/10"
            aria-label={locale === "ar" ? "تغيير اللغة إلى الإنجليزية" : "Switch language to English"}
          >
            <Globe className="h-5 w-5 text-content-muted transition-transform duration-500 group-hover:rotate-12 group-hover:text-brand-text" />
          </Link>

          <button
            ref={menuButton}
            type="button"
            className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-md border border-outline bg-surface text-content transition-all duration-300 hover:border-brand/50 hover:bg-brand/10 hover:text-brand-text"
            aria-label={locale === "ar" ? (open ? "إغلاق القائمة" : "فتح القائمة") : (open ? "Close menu" : "Open menu")}
            aria-controls="mobile-navigation"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation"
        inert={!open}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        className={cn(
          "grid border-t border-outline bg-surface backdrop-blur-2xl transition-[grid-template-rows] duration-300 xl:hidden",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <nav className="grid gap-1 px-5 py-5" aria-label="Mobile navigation">
            {pageLinks.map(link => <Link key={link.path} href={`/${locale}/${link.path}`} onClick={() => setOpen(false)} aria-current={link.active ? 'page' : undefined} className={cn("focus-ring rounded-md px-3 py-3 text-base font-bold hover:bg-brand/10", link.active ? "text-brand-text" : "text-content-muted hover:text-brand-text")}>{link.label}</Link>)}
            {links.filter(([, id]) => !['products', 'quote'].includes(id)).map(([label, id]) => {
              const isActive = sectionActive(id);
              return (
                <a
                  key={id}
                  href={`/${locale}#${id}`}
                aria-current={isActive ? (isHome && id !== 'home' ? 'location' : 'page') : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "focus-ring rounded-md px-3 py-3 text-base font-bold transition-colors duration-300 hover:bg-brand/10",
                    isActive ? "text-brand-text" : "text-content-muted hover:text-brand-text",
                  )}
                >
                  {label}
                </a>
              );
            })}
            <div className="mt-3">
              <a
                href={`/${locale}/quote-cart`}
                onClick={() => setOpen(false)}
                className="focus-ring flex min-h-12 items-center justify-center rounded-lg bg-[image:var(--grad-brand)] text-sm font-bold text-ink-950 shadow-[var(--shadow-elev-2)] transition-all duration-300 hover:brightness-[1.04]"
              >
                {cta}
              </a>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}
