import { escapeHTML } from './utils.js';

/** Parse `#menu`, `#menu/<slug>` and `#dish/<slug>`. */
export function parseLocationHash(hash = '') {
  let raw = String(hash || '').replace(/^#/, '');
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // Keep the raw hash if it is not valid percent-encoding.
  }
  if (raw === 'menu') return { type: 'menu', slug: 'all' };
  if (raw.startsWith('menu/')) return { type: 'menu', slug: raw.slice(5) || 'all' };
  if (raw.startsWith('dish/')) return { type: 'dish', slug: raw.slice(5) };
  return { type: 'other', slug: '' };
}

/** Return a visible category slug, or `all` when the slug is unknown/hidden. */
export function resolveCategorySlug(slug, categories = []) {
  if (!slug || slug === 'all') return 'all';
  const found = categories.find((category) => category.slug === slug && category.visible !== false);
  return found ? found.slug : 'all';
}

/**
 * Render the filter tabs once. `syncCategoryTabs` updates aria-pressed and
 * roving tabindex afterwards so keyboard focus is never destroyed.
 */
export function renderCategoryTabs(categories = [], activeSlug = 'all') {
  const visible = categories.filter((category) => category.visible !== false);
  const active = resolveCategorySlug(activeSlug, visible);
  const tabs = [{ slug: 'all', name: 'همه' }, ...visible];
  return tabs.map((category) => {
    const isActive = category.slug === active;
    return [
      `<button class="category-tab" type="button" data-category="${escapeHTML(category.slug)}"`,
      ` aria-pressed="${isActive ? 'true' : 'false'}"`,
      ` tabindex="${isActive ? '0' : '-1'}">`,
      `<span>${escapeHTML(category.name)}</span>`,
      '</button>',
    ].join('');
  }).join('');
}

/** Roving-tabindex / selected state for category tabs. */
export function syncCategoryTabs(container, activeSlug) {
  if (!container) return;
  const buttons = Array.from(container.querySelectorAll('.category-tab'));
  for (const button of buttons) {
    const isActive = button.dataset.category === activeSlug;
    button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    button.tabIndex = isActive ? 0 : -1;
  }
}

/**
 * Next category tab index for RTL horizontal keyboard navigation.
 * In RTL, ArrowLeft moves to the next item and ArrowRight to the previous.
 */
export function nextTabIndex(key, currentIndex, total) {
  if (total <= 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;
  if (key === 'ArrowLeft') return (currentIndex + 1 + total) % total;
  if (key === 'ArrowRight') return (currentIndex - 1 + total) % total;
  return -1;
}

/** Find the selected category object (or null for "all"). */
export function getActiveCategory(categories = [], activeSlug = 'all') {
  if (!activeSlug || activeSlug === 'all') return null;
  return categories.find((category) => category.slug === activeSlug && category.visible !== false) || null;
}
