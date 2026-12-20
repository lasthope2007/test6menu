import {
  assetUrl,
  buildSrcSet,
  escapeHTML,
  formatCount,
  formatPrice,
  safeUrl,
} from './utils.js';

const FALLBACK_IMAGE = 'assets/images/brand/placeholder.svg';
const CARD_SIZES = '(max-width: 640px) calc(100vw - 40px), (max-width: 1024px) 46vw, 390px';

const ICONS = {
  'search': '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/>',
  'close': '<path d="M6 6l12 12M18 6 6 18"/>',
  'arrow': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
  'phone': '<path d="M21 16.5v2.6a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 3.3 2 2 0 0 1 3.1 1h2.6a2 2 0 0 1 2 1.7c.13 1 .36 1.97.7 2.9a2 2 0 0 1-.45 2.1L6.8 8.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.45c.93.34 1.9.57 2.9.7a2 2 0 0 1 1.7 2.05Z"/>',
  'pin': '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  'star': '<path d="M12 2.5c.8 5 2.7 6.9 7.7 7.7-5 .8-6.9 2.7-7.7 7.7-.8-5-2.7-6.9-7.7-7.7 5-.8 6.9-2.7 7.7-7.7Z"/><path d="M18.5 15.5c.3 1.6 1 2.3 2.6 2.6-1.6.3-2.3 1-2.6 2.6-.3-1.6-1-2.3-2.6-2.6 1.6-.3 2.3-1 2.6-2.6Z"/>',
  'leaf': '<path d="M20 4c-8 0-14 4-14 11a4 4 0 0 0 4 4c7 0 10-6 10-15Z"/><path d="M4 21c2-5 6-8 11-10"/>',
  'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  'check': '<path d="m5 12 4.2 4.2L19 6.5"/>',
  'instagram': '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/>',
  'telegram': '<path d="m21 4-3 15-5.2-4-2.8 2.5V13L5 10.5 21 4Z"/><path d="m10 13 8.5-6.5"/>',
  'whatsapp': '<path d="M20.5 11.6A8.5 8.5 0 0 1 7.8 19l-4.3 1.3 1.3-4.2A8.5 8.5 0 1 1 20.5 11.6Z"/><path d="M8.7 8.3c.3-.4.6-.4.9-.4h.4c.2 0 .4.1.5.5l.6 1.5c.1.3 0 .5-.1.7l-.5.6c.7 1.3 1.7 2.3 3 3l.6-.5c.2-.2.4-.2.7-.1l1.5.6c.3.1.5.3.5.5 0 .3 0 1.1-.5 1.6-.4.5-1.2.8-2 .7-1.2-.1-3.4-1-5-2.5-1.6-1.6-2.4-3.5-2.5-4.6-.1-.9.2-1.8.9-2.5Z"/>',
  'website': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
};

/** Small inline SVG icon set (no emoji, no icon font). */
export function icon(name, className = 'icon') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="${className}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

function sortedCopy(rows = []) {
  return rows.slice().sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
}

function cardImage(item, alt, sizes = CARD_SIZES) {
  const fallback = assetUrl(FALLBACK_IMAGE);
  const src = item.image ? assetUrl(item.image) : fallback;
  const srcset = item.image ? buildSrcSet(item.image, 'food') : '';
  return [
    `<img src="${escapeHTML(src)}"`,
    srcset ? ` srcset="${escapeHTML(srcset)}" sizes="${sizes}"` : '',
    ' width="640" height="480" loading="lazy" decoding="async"',
    ` alt="${escapeHTML(alt)}" data-fallback="${escapeHTML(fallback)}">`,
  ].join('');
}

/** One dish card. Badge, availability and price all come from the JSON content. */
export function renderDishCard(item, category, { currency = 'تومان' } = {}) {
  const categoryName = category?.name || '';
  const unavailable = item.available === false;
  const price = formatPrice(item.price, currency);
  const alt = `${item.name}${categoryName ? ` — ${categoryName}` : ''}`;
  const srcset = item.image ? buildSrcSet(item.image, 'food') : '';
  const src = item.image ? assetUrl(item.image) : assetUrl(FALLBACK_IMAGE);
  const fallback = assetUrl(FALLBACK_IMAGE);
  const label = `${item.name}${unavailable ? ' — امروز موجود نیست' : ''}، مشاهدهٔ جزئیات و قیمت ${price}`;

  return [
    `<article class="dish-card${unavailable ? ' is-unavailable' : ''}">`,
    `<a class="dish-card__link" href="#dish/${encodeURIComponent(item.slug)}" data-dish="${escapeHTML(item.slug)}"`,
    ` aria-haspopup="dialog" aria-label="${escapeHTML(label)}">`,
    '<div class="dish-card__media">',
    `<img src="${escapeHTML(src)}"${srcset ? ` srcset="${escapeHTML(srcset)}" sizes="${CARD_SIZES}"` : ''}`,
    ' width="640" height="480" loading="lazy" decoding="async"',
    ` alt="${escapeHTML(alt)}" data-fallback="${escapeHTML(fallback)}">`,
    item.badge ? `<span class="dish-card__badge">${escapeHTML(item.badge)}</span>` : '',
    unavailable ? '<span class="dish-card__availability">امروز موجود نیست</span>' : '',
    '</div>',
    '<div class="dish-card__body">',
    `<span class="dish-card__category">${escapeHTML(categoryName)}</span>`,
    `<h3 class="dish-card__title">${escapeHTML(item.name)}</h3>`,
    `<p class="dish-card__desc">${escapeHTML(item.description)}</p>`,
    '<div class="dish-card__footer">',
    `<p class="price"><span class="price__value">${escapeHTML(price)}</span></p>`,
    `<span class="dish-card__action">مشاهدهٔ جزئیات ${icon('arrow', 'icon icon--sm')}</span>`,
    '</div>',
    '</div>',
    '</a>',
    '</article>',
  ].join('');
}

/** All filtered category sections, each with a heading and a card grid. */
export function renderMenuSections(sections = [], currency = 'تومان') {
  return sections.map(({ category, items }) => {
    const slug = escapeHTML(category.slug);
    const cards = items.map((item) => renderDishCard(item, category, { currency })).join('');
    return [
      `<section class="menu-group" id="category-${slug}" data-category-group="${slug}" aria-labelledby="category-title-${slug}">`,
      '<header class="menu-group__head">',
      '<div class="menu-group__heading">',
      category.nameEn ? `<span class="menu-group__en" lang="en" dir="ltr">${escapeHTML(category.nameEn)}</span>` : '',
      `<h3 id="category-title-${slug}">${escapeHTML(category.name)}</h3>`,
      category.description ? `<p class="menu-group__desc">${escapeHTML(category.description)}</p>` : '',
      '</div>',
      `<span class="menu-group__count">${formatCount(items.length)} انتخاب</span>`,
      '</header>',
      `<div class="dish-grid">${cards}</div>`,
      '</section>',
    ].join('');
  }).join('');
}

/** Featured dishes for the chef's picks strip. */
export function renderFeaturedCards(items = [], categories = [], currency = 'تومان') {
  const map = new Map(categories.map((category) => [category.slug, category]));
  return items
    .filter((item) => map.has(item.category))
    .map((item) => renderDishCard(item, map.get(item.category), { currency }))
    .join('');
}

/** Gallery mosaic. The first two items receive wider CSS spans. */
export function renderGallery(gallery = []) {
  const fallback = assetUrl(FALLBACK_IMAGE);
  return sortedCopy(gallery).map((entry, index) => {
    const src = entry.image ? assetUrl(entry.image) : fallback;
    const srcset = entry.image ? buildSrcSet(entry.image, 'gallery') : '';
    const sizes = index === 0
      ? '(max-width: 700px) 100vw, 50vw'
      : '(max-width: 700px) 100vw, (max-width: 1024px) 50vw, 25vw';
    return [
      '<figure class="gallery-item">',
      `<img src="${escapeHTML(src)}"${srcset ? ` srcset="${escapeHTML(srcset)}" sizes="${sizes}"` : ''}`,
      ' width="640" height="427" loading="lazy" decoding="async"',
      ` alt="${escapeHTML(entry.caption)}" data-fallback="${escapeHTML(fallback)}">`,
      `<figcaption><span class="gallery-item__index">${formatCount(index + 1).padStart(2, '۰')}</span>${escapeHTML(entry.caption)}</figcaption>`,
      '</figure>',
    ].join('');
  }).join('');
}

export function renderOpeningHours(rows = []) {
  return rows.map((row) => `<li><span>${escapeHTML(row.days)}</span><strong>${escapeHTML(row.hours)}</strong></li>`).join('');
}

export function renderServices(services = []) {
  return services.map((service) => `<li class="chip">${escapeHTML(service)}</li>`).join('');
}

export function renderSocials(socials = []) {
  return socials.map((social) => {
    const href = safeUrl(social.url, { allowTel: false });
    if (!href) return '';
    const iconName = ['instagram', 'telegram', 'whatsapp', 'website'].includes(social.icon) ? social.icon : 'website';
    return [
      '<li>',
      `<a class="social-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHTML(social.label)}">`,
      icon(iconName),
      `<span class="sr-only">${escapeHTML(social.label)}</span>`,
      '</a>',
      '</li>',
    ].join('');
  }).join('');
}

export function renderStats(stats = []) {
  return stats.map((stat) => [
    '<div class="stat">',
    `<strong class="stat__value">${escapeHTML(stat.value)}</strong>`,
    `<span class="stat__label">${escapeHTML(stat.label)}</span>`,
    '</div>',
  ].join('')).join('');
}

/** Empty / no-results state for the menu. */
export function renderEmptyState({ query = '', category = null } = {}) {
  const trimmed = String(query || '').trim();
  if (trimmed) {
    const where = category ? ` در دستهٔ «${escapeHTML(category.name)}»` : '';
    return [
      '<div class="menu-empty">',
      `<span class="menu-empty__icon">${icon('search', 'icon icon--lg')}</span>`,
      '<h3>چیزی پیدا نشد</h3>',
      `<p>برای «${escapeHTML(trimmed)}»${where} نتیجه‌ای پیدا نکردیم. عبارت دیگری را امتحان کنید یا دسته‌بندی را تغییر دهید.</p>`,
      '<div class="menu-empty__actions">',
      `<button class="btn btn--primary" type="button" data-action="clear-search">پاک کردن جست‌وجو</button>`,
      category ? '<button class="btn btn--outline" type="button" data-action="search-all">جست‌وجو در همهٔ دسته‌ها</button>' : '',
      '</div>',
      '</div>',
    ].join('');
  }
  return [
    '<div class="menu-empty">',
    `<span class="menu-empty__icon">${icon('info', 'icon icon--lg')}</span>`,
    '<h3>هنوز غذایی در این بخش نیست</h3>',
    '<p>به‌زودی غذاهای جدیدی به این دسته اضافه می‌شود. می‌توانید بقیهٔ منو را ببینید.</p>',
    '<div class="menu-empty__actions">',
    '<button class="btn btn--primary" type="button" data-action="show-all">مشاهدهٔ همهٔ غذاها</button>',
    '</div>',
    '</div>',
  ].join('');
}

/** Content for the native <dialog> item details view. */
export function renderItemDialog(item, category, settings = {}) {
  const currency = settings.currency || 'تومان';
  const unavailable = item.available === false;
  const fallback = assetUrl(FALLBACK_IMAGE);
  const src = item.image ? assetUrl(item.image) : fallback;
  const srcset = item.image ? buildSrcSet(item.image, 'food') : '';
  const fullParagraphs = String(item.fullDescription || item.description || '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`)
    .join('');
  const ingredients = (item.ingredients || []).map((ingredient) => `<li>${escapeHTML(ingredient)}</li>`).join('');
  const dietary = (item.dietary || []).map((label) => `<li class="chip chip--diet">${escapeHTML(label)}</li>`).join('');
  const status = unavailable
    ? `<span class="status status--unavailable"><span class="status__dot" aria-hidden="true"></span>امروز موجود نیست</span>`
    : `<span class="status status--available"><span class="status__dot" aria-hidden="true"></span>امروز موجود است</span>`;

  return [
    '<div class="item-dialog__grid">',
    '<div class="item-dialog__media">',
    `<img src="${escapeHTML(src)}"${srcset ? ` srcset="${escapeHTML(srcset)}" sizes="(max-width: 760px) 100vw, 430px"` : ''}`,
    ' width="1200" height="900" decoding="async"',
    ` alt="${escapeHTML(`${item.name}${category?.name ? ` — ${category.name}` : ''}`)}" data-fallback="${escapeHTML(fallback)}">`,
    item.badge ? `<span class="item-dialog__badge">${escapeHTML(item.badge)}</span>` : '',
    '</div>',
    '<div class="item-dialog__body">',
    category?.nameEn ? `<span class="item-dialog__en" lang="en" dir="ltr">${escapeHTML(category.nameEn)}</span>` : '',
    `<span class="item-dialog__category">${escapeHTML(category?.name || '')}</span>`,
    `<h2 id="itemDialogTitle">${escapeHTML(item.name)}</h2>`,
    `<p class="item-dialog__lead">${escapeHTML(item.description)}</p>`,
    '<div class="item-dialog__facts">',
    `<div class="item-dialog__fact"><span class="item-dialog__fact-label">قیمت</span><strong class="item-dialog__price">${escapeHTML(formatPrice(item.price, currency))}</strong></div>`,
    `<div class="item-dialog__fact"><span class="item-dialog__fact-label">وضعیت</span>${status}</div>`,
    '</div>',
    '<div class="item-dialog__section">',
    '<h3>دربارهٔ این غذا</h3>',
    `<div class="item-dialog__text">${fullParagraphs}</div>`,
    '</div>',
    ingredients ? `<div class="item-dialog__section"><h3>مواد اولیه</h3><ul class="ingredient-list">${ingredients}</ul></div>` : '',
    dietary ? `<div class="item-dialog__section"><h3>ویژگی‌های غذایی</h3><ul class="chip-list">${dietary}</ul></div>` : '',
    settings.menuNotice ? `<p class="item-dialog__note">${icon('info', 'icon icon--sm')}<span>${escapeHTML(settings.menuNotice)}</span></p>` : '',
    '</div>',
    '</div>',
  ].join('');
}
