import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveCategory,
  nextTabIndex,
  parseLocationHash,
  renderCategoryTabs,
  resolveCategorySlug,
} from '../js/filters.js';

const categories = [
  { name: 'پیش‌غذا', slug: 'appetizers', visible: true, order: 1 },
  { name: 'کباب‌ها', slug: 'kebabs', visible: true, order: 2 },
  { name: 'مخفی', slug: 'hidden', visible: false, order: 3 },
];

test('parseLocationHash understands menu, category and dish hashes', () => {
  assert.deepEqual(parseLocationHash('#menu'), { type: 'menu', slug: 'all' });
  assert.deepEqual(parseLocationHash('#menu/'), { type: 'menu', slug: 'all' });
  assert.deepEqual(parseLocationHash('#menu/kebabs'), { type: 'menu', slug: 'kebabs' });
  assert.deepEqual(parseLocationHash('#dish/chelo-koobideh'), { type: 'dish', slug: 'chelo-koobideh' });
  assert.deepEqual(parseLocationHash('#menu/%D9%BE%DB%8C%D8%B4%E2%80%8C%D8%BA%D8%B0%D8%A7'), { type: 'menu', slug: 'پیش‌غذا' });
  assert.deepEqual(parseLocationHash(''), { type: 'other', slug: '' });
  assert.deepEqual(parseLocationHash('#gallery'), { type: 'other', slug: '' });
  assert.deepEqual(parseLocationHash('menu'), { type: 'menu', slug: 'all' });
});

test('resolveCategorySlug accepts visible slugs and falls back to all', () => {
  assert.equal(resolveCategorySlug('all', categories), 'all');
  assert.equal(resolveCategorySlug('', categories), 'all');
  assert.equal(resolveCategorySlug('kebabs', categories), 'kebabs');
  assert.equal(resolveCategorySlug('missing', categories), 'all');
  assert.equal(resolveCategorySlug('hidden', categories), 'all');
  assert.equal(resolveCategorySlug('kebabs', []), 'all');
});

test('getActiveCategory returns the selected category or null for all/hidden', () => {
  assert.equal(getActiveCategory(categories, 'all'), null);
  assert.equal(getActiveCategory(categories, 'kebabs')?.name, 'کباب‌ها');
  assert.equal(getActiveCategory(categories, 'hidden'), null);
  assert.equal(getActiveCategory(categories, 'missing'), null);
});

test('nextTabIndex implements RTL arrow navigation, Home and End', () => {
  assert.equal(nextTabIndex('ArrowLeft', 0, 3), 1);
  assert.equal(nextTabIndex('ArrowLeft', 2, 3), 0);
  assert.equal(nextTabIndex('ArrowRight', 0, 3), 2);
  assert.equal(nextTabIndex('ArrowRight', 1, 3), 0);
  assert.equal(nextTabIndex('Home', 2, 3), 0);
  assert.equal(nextTabIndex('End', 0, 3), 2);
  assert.equal(nextTabIndex('Enter', 0, 3), -1);
  assert.equal(nextTabIndex('ArrowLeft', 0, 0), -1);
});

test('renderCategoryTabs renders an "all" tab, visible tabs, and roving tabindex', () => {
  const html = renderCategoryTabs(categories, 'kebabs');
  assert.equal((html.match(/class="category-tab"/g) || []).length, 3);
  assert.equal(html.includes('data-category="all"'), true);
  assert.equal(html.includes('data-category="hidden"'), false);
  assert.equal(html.includes('data-category="kebabs" aria-pressed="true" tabindex="0"'), true);
  assert.equal(html.includes('data-category="all" aria-pressed="false" tabindex="-1"'), true);
  assert.equal(html.includes('><span>همه</span></button>'), true);
  assert.equal(html.includes('><span>کباب‌ها</span></button>'), true);
});

test('renderCategoryTabs falls back to "all" for hidden or unknown active slugs', () => {
  const html = renderCategoryTabs(categories, 'hidden');
  assert.equal(html.includes('data-category="all" aria-pressed="true" tabindex="0"'), true);
  assert.equal(html.includes('aria-pressed="true" tabindex="0"><span>پیش‌غذا'), false);
  assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
});
