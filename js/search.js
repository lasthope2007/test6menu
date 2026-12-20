import { normalizeText } from './utils.js';

/** Build the normalized search text for one dish, including its category. */
export function itemSearchText(item, category) {
  return normalizeText([
    item?.name,
    item?.description,
    ...(Array.isArray(item?.ingredients) ? item.ingredients : []),
    ...(Array.isArray(item?.dietary) ? item.dietary : []),
    category?.name,
    category?.nameEn,
  ].filter(Boolean).join(' '));
}

/**
 * Persian-aware matching. All query words must appear somewhere in the dish
 * text (in any order), or the compact query must appear without spaces, so
 * «پیش غذا»، «پیش‌غذا» and «پیشغذا» all find the same category.
 */
export function matchesQuery(item, category, query) {
  const normalized = normalizeText(query);
  if (!normalized) return true;

  const haystack = itemSearchText(item, category);
  if (haystack.includes(normalized)) return true;

  const compactHaystack = haystack.replace(/\s+/g, '');
  const compactQuery = normalized.replace(/\s+/g, '');
  if (compactQuery && compactHaystack.includes(compactQuery)) return true;

  const tokens = normalized.split(' ').filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
}

function orderValue(value) {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Return visible category sections with their matching dishes.
 * `categorySlug === 'all'` keeps every visible category.
 */
export function filterMenu({ menu = [], categories = [], categorySlug = 'all', query = '' } = {}) {
  const visibleCategories = categories
    .filter((category) => category.visible !== false)
    .slice()
    .sort((a, b) => orderValue(a.order) - orderValue(b.order) || String(a.name).localeCompare(String(b.name), 'fa'));

  const sections = [];
  for (const category of visibleCategories) {
    if (categorySlug !== 'all' && category.slug !== categorySlug) continue;
    const items = menu
      .filter((item) => item.category === category.slug)
      .filter((item) => matchesQuery(item, category, query))
      .slice()
      .sort((a, b) => orderValue(a.order) - orderValue(b.order) || String(a.name).localeCompare(String(b.name), 'fa'));
    if (items.length > 0) sections.push({ category, items });
  }
  return sections;
}

export function countItems(sections = []) {
  return sections.reduce((total, section) => total + section.items.length, 0);
}

/** Featured dishes from visible categories, in menu order. */
export function selectFeatured({ menu = [], categories = [], limit = 4 } = {}) {
  const visibleSlugs = new Set(categories.filter((category) => category.visible !== false).map((category) => category.slug));
  return menu
    .filter((item) => item.featured === true && visibleSlugs.has(item.category))
    .slice(0, limit);
}
