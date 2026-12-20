import { visibleCategories, heroCategories } from '@/lib/category-navigation';
import { notFound } from "next/navigation";
import { connection } from 'next/server';
import { LandingPage } from "@/components/sections/LandingPage";
import { isLocale, type Locale } from "@/lib/locales";
import { safeData, safeList, getSettings, type BlogPost, type Brand, type Category, type Product } from "@/lib/api";
import {getBranches,getDistributors,getAbout} from "@/lib/website-data";
import {BranchLocatorProvider} from "@/components/branches/BranchLocator";
import { company } from "@/data/site";

import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import {getSeoSettings,pageMetadata,languagePaths,localized} from '@/lib/seo';
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {
  await connection();
  const {locale}=await params;if(!isLocale(locale))notFound();const s=await getSeoSettings();
  const metadata=await pageMetadata({locale,path:`/${locale}`,title:localized(s.homeTitleAr,s.homeTitleEn,locale),description:localized(s.homeDescriptionAr,s.homeDescriptionEn,locale),languages:languagePaths(locale,`/${locale}`)});
  if(metadata.openGraph){metadata.openGraph.title=localized(s.ogTitleAr,s.ogTitleEn,locale)||metadata.title as string;metadata.openGraph.description=localized(s.ogDescriptionAr,s.ogDescriptionEn,locale)||metadata.description||undefined;}
  if(metadata.twitter){metadata.twitter.title=localized(s.twitterTitleAr,s.twitterTitleEn,locale)||metadata.title as string;metadata.twitter.description=localized(s.twitterDescriptionAr,s.twitterDescriptionEn,locale)||metadata.description||undefined;}
  return metadata;
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams:Promise<Record<string,string|undefined>> }) {
  await connection();
  const { locale: rawLocale } = await params;

  if (!isLocale(rawLocale)) {
    notFound();
  }

  const locale = rawLocale as Locale;
  const query = await searchParams;
  const [categories, brands, featured, posts, settings, directory, distributors, aboutPage] = await Promise.all([
    safeData<Category>(`/api/v1/public/categories?locale=${locale}`, ["categories"]),
    safeData<Brand>(`/api/v1/public/brands?locale=${locale}`, ["brands"]),
    safeList<Product>(`/api/v1/public/products/featured?locale=${locale}&limit=6`, ["products"]),
    safeList<BlogPost>(`/api/v1/public/blog/posts?locale=${locale}&limit=3`, ["blog-posts"]),
    getSettings(),
    getBranches(locale), getDistributors(locale),
    getAbout(locale),
  ]);
  const whatsappNumber = settings.whatsapp || company.whatsappNumber;
  return (
    <BranchLocatorProvider key={query.city||""} initialCity={query.city} locale={locale} directory={directory}>
      <Header locale={locale} />
      <LandingPage distributorCity={query.distributorCity} distributors={distributors} directory={directory} aboutPage={aboutPage} locale={locale} whatsappNumber={whatsappNumber} home={{ categories: visibleCategories(categories), heroCategories: heroCategories(categories, settings.heroCategoryIds), brands, featured: settings.showFeaturedProducts === false ? [] : featured.data, posts: settings.showLatestPosts === false ? [] : posts.data }} />
      <Footer locale={locale} />
    </BranchLocatorProvider>
  );
}
