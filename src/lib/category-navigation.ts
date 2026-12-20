import type { Category } from './api';

const isFallback = (category: Category) => category.systemKey === 'FALLBACK_CATEGORY';
const fallbackLast = (a: Category, b: Category) => Number(isFallback(a)) - Number(isFallback(b));

export function visibleCategories(categories: Category[]) {
  return categories.filter(category => !category.navigationHidden &&
    (!isFallback(category) || (category.publishedItemCount ?? 0) > 0)).sort(fallbackLast);
}

export function heroCategories(categories: Category[], ids: string[] = []) {
  const available = new Map(visibleCategories(categories).map(category => [category.id, category]));
  return [...new Set(ids)].flatMap(id => available.get(id) ?? []).sort(fallbackLast);
}
