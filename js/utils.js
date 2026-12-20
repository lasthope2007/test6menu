/**
 * Pure helpers shared by the menu app and the unit tests.
 * No DOM access is required for normalization or price formatting.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

export function toPersianDigits(value) {
  return String(value ?? '').replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

export function toEnglishDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_INDIC_DIGITS.indexOf(digit)));
}

/**
 * Normalize Persian/Arabic text for forgiving search:
 * - Arabic ي / ى → Persian ی, Arabic ك → Persian ک
 * - Arabic ه/ة/ۀ variants → ه, آ/أ/إ → ا, ؤ → و, ئ → ی
 * - removes diacritics, tatweel and zero-width marks (ZWNJ becomes a space)
 * - converts Persian and Arabic-Indic digits to ASCII
 * - lowercases Latin and collapses whitespace
 */
export function normalizeText(input = '') {
  return String(input ?? '')
    .normalize('NFKC')
    .replace(ARABIC_DIACRITICS, '')
    .replace(/\u0640/g, '')
    .replace(/[يىئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[\u200c\u200d\u200e\u200f\u202a-\u202e\u2066-\u2069\u00ad]/g, ' ')
    .replace(/[\u066b\u066c.,،؛;:!?؟'"«»()\[\]{}_\-–—/\\]/g, ' ')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_INDIC_DIGITS.indexOf(digit)))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactText(value = '') {
  return normalizeText(value).replace(/\s+/g, '');
}

/** Format a numeric Toman price as ۲۸۵٬۰۰۰ تومان. */
export function formatPrice(value, currency = 'تومان') {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '−' : '';
  const grouped = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return `${sign}${toPersianDigits(grouped)} ${String(currency || '').trim()}`.trim();
}

export function formatCount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return toPersianDigits(0);
  return toPersianDigits(Math.max(0, Math.trunc(amount)));
}

/** Resolve a content path against the site base, so /test6menu/ on Pages works. */
export function assetUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^(https?:)?\/\//i.test(raw) || /^(data:|blob:|mailto:|tel:)/i.test(raw)) return raw;
  const clean = raw.replace(/^\.?\//, '');
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(clean, document.baseURI).href;
  }
  return raw.startsWith('/') ? raw : `/${raw}`;
}

/**
 * Build responsive descriptors for our optimized naming convention:
 * hero:    name-640.webp / name-960.webp / name-1600.webp
 * food:    name-640.webp / name-1200.webp
 * gallery: name-640.webp / name-1200.webp
 * Any other CMS upload simply uses a single src with no srcset.
 */
export function buildSrcSet(value, kind = 'food') {
  const raw = String(value ?? '').trim();
  if (!raw || /^(https?:)?\/\//i.test(raw) || !raw.toLowerCase().endsWith('.webp')) return '';
  if (kind === 'hero' && /-1600\.webp$/i.test(raw)) {
    const base = raw.replace(/-1600\.webp$/i, '');
    return [
      `${assetUrl(`${base}-640.webp`)} 640w`,
      `${assetUrl(`${base}-960.webp`)} 960w`,
      `${assetUrl(raw)} 1600w`,
    ].join(', ');
  }
  if ((kind === 'food' || kind === 'gallery') && /-1200\.webp$/i.test(raw)) {
    const base = raw.replace(/-1200\.webp$/i, '');
    return [`${assetUrl(`${base}-640.webp`)} 640w`, `${assetUrl(raw)} 1200w`].join(', ');
  }
  return '';
}

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return character;
    }
  });
}

/** Only allow safe link protocols in CMS-managed URLs. */
export function safeUrl(value, { allowMailto = true, allowTel = true } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^mailto:/i.test(raw)) return allowMailto ? raw : '';
  if (/^tel:/i.test(raw)) return allowTel ? raw : '';
  return '';
}

export function phoneHref(value) {
  const digits = toEnglishDigits(value).replace(/[^\d+]/g, '');
  return digits.length >= 4 ? `tel:${digits}` : '';
}

export function debounce(fn, wait = 100) {
  let timer;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

/** `/menu` hash for a category slug. */
export function categoryHash(slug) {
  return !slug || slug === 'all' ? '#menu' : `#menu/${encodeURIComponent(slug)}`;
}
