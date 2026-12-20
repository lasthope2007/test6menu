import test from 'node:test';
import assert from 'node:assert/strict';
import { countItems, filterMenu, itemSearchText, matchesQuery, selectFeatured } from '../js/search.js';

const categories = [
  { name: 'پیش‌غذا', nameEn: 'Appetizers', slug: 'appetizers', order: 1, visible: true },
  { name: 'کباب‌ها', nameEn: 'Kebabs', slug: 'kebabs', order: 2, visible: true },
  { name: 'غذاهای اصیل ایرانی', nameEn: 'Traditional', slug: 'traditional', order: 3, visible: true },
  { name: 'پلو و چلو', nameEn: 'Rice', slug: 'rice', order: 4, visible: true },
  { name: 'دسر و شیرینی', nameEn: 'Desserts', slug: 'desserts', order: 5, visible: false },
];

const menu = [
  {
    name: 'کشک بادمجان',
    slug: 'kashk-bademjan',
    category: 'appetizers',
    description: 'بادمجان کبابی با کشک محلی و نعنا داغ',
    fullDescription: 'توضیح کامل',
    ingredients: ['بادمجان', 'کشک', 'نعنا داغ'],
    featured: false,
    available: true,
    order: 2,
  },
  {
    name: 'میرزا قاسمی',
    slug: 'mirza-ghasemi',
    category: 'appetizers',
    description: 'املت بادمجان با سیر و گوجه',
    ingredients: ['بادمجان', 'سیر', 'گوجه'],
    featured: false,
    available: true,
    order: 1,
  },
  {
    name: 'چلوکباب کوبیده',
    slug: 'chelo-koobideh',
    category: 'kebabs',
    description: 'دو سیخ کباب کوبیده با برنج ایرانی',
    ingredients: ['گوشت گوسفندی', 'برنج ایرانی', 'کره'],
    featured: true,
    available: true,
    order: 1,
  },
  {
    name: 'جوجه کباب زعفرانی',
    slug: 'chelo-joojeh',
    category: 'kebabs',
    description: 'سینه مرغ مزه‌دار شده با زعفران',
    ingredients: ['مرغ', 'زعفران', 'ماست'],
    featured: false,
    available: false,
    order: 2,
  },
  {
    name: 'قورمه‌سبزی',
    slug: 'ghormeh-sabzi',
    category: 'traditional',
    description: 'خورشت سبزی با لپه و لیمو عمانی',
    ingredients: ['سبزی خوردن', 'لپه', 'گوشت'],
    featured: true,
    available: true,
    order: 1,
  },
  {
    name: 'فَسِنجان',
    slug: 'fesenjan',
    category: 'traditional',
    description: 'خورشت گردو و انار',
    ingredients: ['گردو', 'رب انار', 'مرغ'],
    featured: false,
    available: true,
    order: 2,
  },
  {
    name: 'باقالی پلو با ماهیچه',
    slug: 'baghali-polo',
    category: 'rice',
    description: 'برنج ایرانی با باقالی و ماهیچه گوسفندی',
    ingredients: ['برنج', 'باقالی', 'ماهیچه'],
    featured: true,
    available: true,
    order: 1,
  },
  {
    name: 'خوراک ۲ نفره',
    slug: 'two-person',
    category: 'rice',
    description: 'سینی مخصوص دو نفر',
    ingredients: ['برنج', 'کباب'],
    featured: false,
    available: true,
    order: 2,
  },
  {
    name: 'شله زرد',
    slug: 'sholeh-zard',
    category: 'desserts',
    description: 'دسر سنتی با زعفران',
    ingredients: ['برنج', 'زعفران', 'شکر'],
    featured: true,
    available: true,
    order: 1,
  },
];

const categoryOf = (item) => categories.find((category) => category.slug === item.category);

test('matchesQuery ignores Arabic/Persian letter variants', () => {
  const kashk = menu[0];
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'كشك بادمجان'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'کشک'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'بادمجان'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'فسنجان'), false);
});

test('matchesQuery ignores ZWNJ and spacing differences', () => {
  const ghormeh = menu[4];
  assert.equal(matchesQuery(ghormeh, categoryOf(ghormeh), 'قورمه سبزی'), true);
  assert.equal(matchesQuery(ghormeh, categoryOf(ghormeh), 'قورمه‌سبزی'), true);
  assert.equal(matchesQuery(ghormeh, categoryOf(ghormeh), 'قورمهسبزی'), true);

  const koobideh = menu[2];
  assert.equal(matchesQuery(koobideh, categoryOf(koobideh), 'چلوکباب'), true);
  assert.equal(matchesQuery(koobideh, categoryOf(koobideh), 'چلو کباب کوبیده'), true);
});

test('matchesQuery searches ingredients, category names and Latin names', () => {
  const kashk = menu[0];
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'نعنا داغ'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'پیش غذا'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'پیشغذا'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'appetizers'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'APP'), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), 'فسنجان'), false);
});

test('matchesQuery requires every query word to match (any order)', () => {
  const koobideh = menu[2];
  assert.equal(matchesQuery(koobideh, categoryOf(koobideh), 'برنج کوبیده'), true);
  assert.equal(matchesQuery(koobideh, categoryOf(koobideh), 'کوبیده برنج'), true);
  assert.equal(matchesQuery(koobideh, categoryOf(koobideh), 'کوبیده فسنجان'), false);
});

test('matchesQuery normalizes Persian and English numerals', () => {
  const twoPerson = menu[7];
  assert.equal(matchesQuery(twoPerson, categoryOf(twoPerson), 'خوراک 2 نفره'), true);
  assert.equal(matchesQuery(twoPerson, categoryOf(twoPerson), 'خوراک ۲ نفره'), true);
  assert.equal(matchesQuery(twoPerson, categoryOf(twoPerson), 'خوراک ٢ نفره'), true);
  assert.equal(matchesQuery(twoPerson, categoryOf(twoPerson), 'خوراک ۳ نفره'), false);
});

test('matchesQuery treats empty and whitespace queries as match-all', () => {
  const kashk = menu[0];
  assert.equal(matchesQuery(kashk, categoryOf(kashk), ''), true);
  assert.equal(matchesQuery(kashk, categoryOf(kashk), '   '), true);
});

test('itemSearchText removes diacritics from the haystack', () => {
  const fesenjan = menu[5];
  const text = itemSearchText(fesenjan, categoryOf(fesenjan));
  assert.equal(text.includes('فسنجان'), true);
  assert.equal(text.includes('غذاهای اصیل ایرانی'), true);
});

test('filterMenu returns visible categories in order with sorted items', () => {
  const sections = filterMenu({ menu, categories });
  assert.deepEqual(
    sections.map((section) => section.category.slug),
    ['appetizers', 'kebabs', 'traditional', 'rice'],
  );
  assert.deepEqual(
    sections[0].items.map((item) => item.slug),
    ['mirza-ghasemi', 'kashk-bademjan'],
  );
  assert.deepEqual(
    sections[1].items.map((item) => item.slug),
    ['chelo-koobideh', 'chelo-joojeh'],
  );
  assert.equal(countItems(sections), 8);
  assert.equal(sections.some((section) => section.category.slug === 'desserts'), false);
});

test('filterMenu applies category and query filters together', () => {
  const kebabs = filterMenu({ menu, categories, categorySlug: 'kebabs' });
  assert.deepEqual(kebabs.map((section) => section.category.slug), ['kebabs']);
  assert.equal(kebabs[0].items.length, 2);

  const bademjan = filterMenu({ menu, categories, query: 'بادمجان' });
  assert.deepEqual(bademjan.map((section) => section.category.slug), ['appetizers']);
  assert.equal(bademjan[0].items.length, 2);

  const bademjanKebabs = filterMenu({ menu, categories, categorySlug: 'kebabs', query: 'بادمجان' });
  assert.deepEqual(bademjanKebabs, []);

  const hidden = filterMenu({ menu, categories, categorySlug: 'desserts' });
  assert.deepEqual(hidden, []);

  const unknown = filterMenu({ menu, categories, categorySlug: 'no-such-category' });
  assert.deepEqual(unknown, []);
});

test('filterMenu returns no sections for a query without matches', () => {
  assert.deepEqual(filterMenu({ menu, categories, query: 'پیتزا مخصوص' }), []);
  assert.equal(countItems([]), 0);
});

test('selectFeatured returns featured items from visible categories only', () => {
  const featured = selectFeatured({ menu, categories });
  assert.deepEqual(
    featured.map((item) => item.slug),
    ['chelo-koobideh', 'ghormeh-sabzi', 'baghali-polo'],
  );
  assert.deepEqual(
    selectFeatured({ menu, categories, limit: 2 }).map((item) => item.slug),
    ['chelo-koobideh', 'ghormeh-sabzi'],
  );
  assert.deepEqual(selectFeatured({ menu: [], categories }), []);
});
