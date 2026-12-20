import type { Category } from './api';

export function visibleCategories(categories: Category[]) {
  return categories.filter(category => !category.navigationHidden);
}

export function heroCategories(categories: Category[], ids: string[] = []) {
  const available = new Map(visibleCategories(categories).map(category => [category.id, category]));
  return [...new Set(ids)].flatMap(id => available.get(id) ?? []);
}
