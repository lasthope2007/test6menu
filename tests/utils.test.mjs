import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assetUrl,
  buildSrcSet,
  categoryHash,
  compactText,
  escapeHTML,
  formatCount,
  formatPrice,
  normalizeText,
  phoneHref,
  safeUrl,
  toEnglishDigits,
  toPersianDigits,
} from '../js/utils.js';

test('digit conversion between Persian, Arabic-Indic and English', () => {
  assert.equal(toPersianDigits('0123456789'), '۰۱۲۳۴۵۶۷۸۹');
  assert.equal(toEnglishDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(toEnglishDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(toEnglishDigits('قیمت ۲۵ هزار'), 'قیمت 25 هزار');
});

test('normalizeText maps Arabic character variants to Persian', () => {
  assert.equal(normalizeText('كشك بادمجان'), 'کشک بادمجان');
  assert.equal(normalizeText('علي'), 'علی');
  assert.equal(normalizeText('مستى'), 'مستی');
  assert.equal(normalizeText('فَسِنجان'), 'فسنجان');
  assert.equal(normalizeText('شربت آلبالو'), normalizeText('شربت البالو'));
});

test('normalizeText handles ZWNJ, punctuation, digits and Latin case', () => {
  assert.equal(normalizeText('قورمه‌سبزی'), 'قورمه سبزی');
  assert.equal(normalizeText('  چلو   کباب  '), 'چلو کباب');
  assert.equal(normalizeText('۲۸۵٬۰۰۰'), '285 000');
  assert.equal(normalizeText('٢٨٥'), '285');
  assert.equal(normalizeText('CheLo KABAB'), 'chelo kabab');
  assert.equal(normalizeText('پیش‌غذا (خانگی)!'), 'پیش غذا خانگی');
  assert.equal(normalizeText(null), '');
  assert.equal(normalizeText(undefined), '');
});

test('compactText removes separators for forgiving matching', () => {
  assert.equal(compactText('پیش‌غذا'), 'پیشغذا');
  assert.equal(compactText('چلو کباب'), 'چلوکباب');
});

test('formatPrice formats numeric Toman prices with Persian digits and separators', () => {
  assert.equal(formatPrice(285000), '۲۸۵٬۰۰۰ تومان');
  assert.equal(formatPrice(1390000, 'تومان'), '۱٬۳۹۰٬۰۰۰ تومان');
  assert.equal(formatPrice(0), '۰ تومان');
  assert.equal(formatPrice(12500.4), '۱۲٬۵۰۰ تومان');
  assert.equal(formatPrice('85000'), '۸۵٬۰۰۰ تومان');
  assert.equal(formatPrice('not-a-number'), '');
  assert.equal(formatPrice(12000, 'ریال'), '۱۲٬۰۰۰ ریال');
});

test('formatCount returns Persian digits and clamps negatives', () => {
  assert.equal(formatCount(34), '۳۴');
  assert.equal(formatCount(-5), '۰');
  assert.equal(formatCount('bad'), '۰');
});

test('assetUrl resolves content paths relative to the site base', () => {
  assert.equal(assetUrl('/assets/images/foods/a-640.webp'), '/assets/images/foods/a-640.webp');
  assert.equal(assetUrl('assets/images/foods/a-640.webp'), '/assets/images/foods/a-640.webp');
  assert.equal(assetUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(assetUrl(''), '');
});

test('buildSrcSet returns responsive descriptors only for optimized WebP naming', () => {
  const food = buildSrcSet('/assets/images/foods/chelo-koobideh-1200.webp', 'food');
  assert.equal(
    food,
    '/assets/images/foods/chelo-koobideh-640.webp 640w, /assets/images/foods/chelo-koobideh-1200.webp 1200w',
  );

  const hero = buildSrcSet('/assets/images/brand/hero-chelo-kabab-1600.webp', 'hero');
  assert.equal(
    hero,
    '/assets/images/brand/hero-chelo-kabab-640.webp 640w, /assets/images/brand/hero-chelo-kabab-960.webp 960w, /assets/images/brand/hero-chelo-kabab-1600.webp 1600w',
  );

  assert.equal(buildSrcSet('/assets/images/foods/cms-upload-abc123.jpg', 'food'), '');
  assert.equal(buildSrcSet('https://cdn.example.com/a-1200.webp', 'food'), '');
  assert.equal(buildSrcSet('/assets/images/foods/a-1200.webp', 'gallery'), '/assets/images/foods/a-640.webp 640w, /assets/images/foods/a-1200.webp 1200w');
});

test('escapeHTML neutralizes markup from CMS content', () => {
  assert.equal(escapeHTML('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(escapeHTML("a & 'b'"), 'a &amp; &#39;b&#39;');
  assert.equal(escapeHTML(null), '');
});

test('safeUrl blocks unsafe protocols in CMS-managed links', () => {
  assert.equal(safeUrl('https://instagram.com/example'), 'https://instagram.com/example');
  assert.equal(safeUrl('http://example.com'), 'http://example.com');
  assert.equal(safeUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
  assert.equal(safeUrl('mailto:hi@example.com', { allowMailto: false }), '');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,oops'), '');
  assert.equal(safeUrl(''), '');
});

test('phoneHref builds tel links from ASCII or Persian digits', () => {
  assert.equal(phoneHref('+982191000000'), 'tel:+982191000000');
  assert.equal(phoneHref('۰۲۱-۹۱۰۰ ۰۰۰۰'), 'tel:02191000000');
  assert.equal(phoneHref('12'), '');
});

test('categoryHash produces shareable menu hashes', () => {
  assert.equal(categoryHash('all'), '#menu');
  assert.equal(categoryHash(''), '#menu');
  assert.equal(categoryHash('kababs'), '#menu/kababs');
  assert.equal(categoryHash('پیش‌غذا'), '#menu/%D9%BE%DB%8C%D8%B4%E2%80%8C%D8%BA%D8%B0%D8%A7');
});
