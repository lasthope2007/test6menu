import test from 'node:test';
import assert from 'node:assert/strict';
import {
  renderDishCard,
  renderEmptyState,
  renderGallery,
  renderItemDialog,
  renderMenuSections,
  renderSocials,
} from '../js/render.js';

const category = { name: 'کباب‌ها', nameEn: 'Kebabs', slug: 'kebabs', description: 'کباب‌های زغالی', order: 2 };
const item = {
  name: 'چلوکباب کوبیده',
  slug: 'chelo-koobideh',
  category: 'kebabs',
  description: 'دو سیخ کباب کوبیده با برنج ایرانی',
  fullDescription: 'پاراگراف اول.\n\nپاراگراف دوم.',
  price: 285000,
  image: '/assets/images/foods/chelo-koobideh-1200.webp',
  ingredients: ['گوشت گوسفندی', 'برنج ایرانی', 'کره'],
  badge: 'پرفروش',
  available: true,
  featured: true,
  order: 1,
  dietary: ['بدون گلوتن'],
};

test('renderDishCard includes image srcset, badge, price, category and details link', () => {
  const html = renderDishCard(item, category);
  assert.equal(html.includes('class="dish-card"'), true);
  assert.equal(html.includes('data-dish="chelo-koobideh"'), true);
  assert.equal(html.includes('href="#dish/chelo-koobideh"'), true);
  assert.equal(html.includes('aria-haspopup="dialog"'), true);
  assert.equal(html.includes('chelo-koobideh-640.webp 640w'), true);
  assert.equal(html.includes('chelo-koobideh-1200.webp 1200w'), true);
  assert.equal(html.includes('loading="lazy"'), true);
  assert.equal(html.includes('width="640" height="480"'), true);
  assert.equal(html.includes('>پرفروش</span>'), true);
  assert.equal(html.includes('>۲۸۵٬۰۰۰ تومان</span>'), true);
  assert.equal(html.includes('>کباب‌ها</span>'), true);
  assert.equal(html.includes('alt="چلوکباب کوبیده — کباب‌ها"'), true);
  assert.equal(html.includes('is-unavailable'), false);
  assert.equal(html.includes('امروز موجود نیست'), false);
});

test('renderDishCard marks unavailable dishes and uses the fallback image', () => {
  const html = renderDishCard({ ...item, available: false, image: '', badge: '' }, category);
  assert.equal(html.includes('class="dish-card is-unavailable"'), true);
  assert.equal(html.includes('امروز موجود نیست'), true);
  assert.equal(html.includes('href="#dish/chelo-koobideh"'), true);
  assert.equal(html.includes('placeholder.svg'), true);
  assert.equal(html.includes('srcset='), false);
  assert.equal(html.includes('data-fallback='), true);
});

test('renderDishCard escapes HTML in CMS fields and attributes', () => {
  const html = renderDishCard({
    ...item,
    name: 'غذای <script>alert(1)</script>',
    slug: 'x" onmouseover="alert(1)',
    description: '<b>توضیح</b>',
  }, category);
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('<b>توضیح</b>'), false);
  assert.equal(html.includes('&lt;script&gt;'), true);
  assert.equal(html.includes('onmouseover="alert(1)"'), false);
});

test('renderMenuSections renders one section per category with counts', () => {
  const html = renderMenuSections([{ category, items: [item, { ...item, slug: 'chelo-joojeh', name: 'جوجه کباب' }] }]);
  assert.equal((html.match(/class="menu-group"/g) || []).length, 1);
  assert.equal(html.includes('id="category-kebabs"'), true);
  assert.equal(html.includes('aria-labelledby="category-title-kebabs"'), true);
  assert.equal(html.includes('lang="en" dir="ltr">Kebabs</span>'), true);
  assert.equal(html.includes('>۲ انتخاب</span>'), true);
  assert.equal((html.match(/class="dish-card"/g) || []).length, 2);
});

test('renderItemDialog renders full details, price, status, ingredients and dietary labels', () => {
  const html = renderItemDialog(item, category, { currency: 'تومان', menuNotice: 'قیمت‌ها نمونه است.' });
  assert.equal(html.includes('id="itemDialogTitle">چلوکباب کوبیده</h2>'), true);
  assert.equal(html.includes('class="item-dialog__price">۲۸۵٬۰۰۰ تومان</strong>'), true);
  assert.equal(html.includes('status--available'), true);
  assert.equal(html.includes('امروز موجود است'), true);
  assert.equal(html.includes('<p>پاراگراف اول.</p><p>پاراگراف دوم.</p>'), true);
  assert.equal((html.match(/class="ingredient-list"/g) || []).length, 1);
  assert.equal(html.includes('>گوشت گوسفندی</li>'), true);
  assert.equal(html.includes('>بدون گلوتن</li>'), true);
  assert.equal(html.includes('قیمت‌ها نمونه است.'), true);
  assert.equal(html.includes('chelo-koobideh-640.webp 640w'), true);
});

test('renderItemDialog shows unavailable status', () => {
  const html = renderItemDialog({ ...item, available: false, dietary: [] }, category, {});
  assert.equal(html.includes('status--unavailable'), true);
  assert.equal(html.includes('امروز موجود نیست'), true);
  assert.equal(html.includes('ویژگی‌های غذایی'), false);
});

test('renderEmptyState offers clearing search and searching all categories', () => {
  const html = renderEmptyState({ query: 'پیتزا', category: { name: 'کباب‌ها' } });
  assert.equal(html.includes('class="menu-empty"'), true);
  assert.equal(html.includes('چیزی پیدا نشد'), true);
  assert.equal(html.includes('data-action="clear-search"'), true);
  assert.equal(html.includes('data-action="search-all"'), true);
  assert.equal(html.includes('در دستهٔ «کباب‌ها»'), true);
  assert.equal(html.includes('<script>'), false);

  const noCategory = renderEmptyState({ query: 'پیتزا', category: null });
  assert.equal(noCategory.includes('data-action="search-all"'), false);

  const noItems = renderEmptyState({ query: '', category: null });
  assert.equal(noItems.includes('هنوز غذایی در این بخش نیست'), true);
  assert.equal(noItems.includes('data-action="show-all"'), true);
});

test('renderGallery sorts entries, numbers captions and uses the first item as the large tile', () => {
  const html = renderGallery([
    { image: '/assets/images/gallery/b-1200.webp', caption: 'تصویر دوم', order: 2 },
    { image: '/assets/images/gallery/a-1200.webp', caption: 'تصویر اول', order: 1 },
    { image: '', caption: 'بدون تصویر', order: 3 },
  ]);
  assert.equal((html.match(/class="gallery-item"/g) || []).length, 3);
  assert.equal(html.indexOf('تصویر اول') < html.indexOf('تصویر دوم'), true);
  assert.equal(html.includes('gallery-item__index">۰۱</span>تصویر اول'), true);
  assert.equal(html.includes('gallery-item__index">۰۲</span>تصویر دوم'), true);
  assert.equal(html.includes('gallery/b-640.webp 640w'), true);
  assert.equal(html.includes('sizes="(max-width: 700px) 100vw, 50vw"'), true);
  assert.equal(html.indexOf('placeholder.svg') < html.indexOf('بدون تصویر'), true);
});

test('renderSocials only emits safe links and maps icons', () => {
  const html = renderSocials([
    { label: 'اینستاگرام', url: 'https://instagram.com/example', icon: 'instagram' },
    { label: 'خطرناک', url: 'javascript:alert(1)', icon: 'website' },
    { label: 'وب‌سایت', url: 'https://example.com', icon: 'unknown' },
  ]);
  assert.equal((html.match(/class="social-link"/g) || []).length, 2);
  assert.equal(html.includes('javascript:'), false);
  assert.equal(html.includes('rel="noopener noreferrer"'), true);
  assert.equal(html.includes('aria-label="اینستاگرام"'), true);
  assert.equal(html.includes('<circle cx="12" cy="12" r="9"/>'), true);
});
