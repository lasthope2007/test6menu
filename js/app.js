import {
  assetUrl,
  buildSrcSet,
  categoryHash,
  formatCount,
  phoneHref,
} from './utils.js';
import { countItems, filterMenu, selectFeatured } from './search.js';
import {
  getActiveCategory,
  nextTabIndex,
  parseLocationHash,
  renderCategoryTabs,
  resolveCategorySlug,
  syncCategoryTabs,
} from './filters.js';
import {
  icon,
  renderEmptyState,
  renderFeaturedCards,
  renderGallery,
  renderMenuSections,
  renderOpeningHours,
  renderServices,
  renderSocials,
  renderStats,
} from './render.js';
import { ItemDialog } from './dialog.js';

const FALLBACK_IMAGE = 'assets/images/brand/placeholder.svg';
const LOGO_FALLBACK = 'assets/images/logo/mark.svg';

const state = {
  data: null,
  activeCategory: 'all',
  query: '',
  dialogSlug: null,
  isLoading: false,
};

let dom = {};
let itemDialog = null;
let revealObserver = null;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function cacheDom() {
  const byId = (id) => document.getElementById(id);
  dom = {
    header: byId('siteHeader'),
    navToggle: byId('navToggle'),
    mobileNav: byId('mobileNav'),
    navBackdrop: byId('navBackdrop'),
    heroImage: byId('heroImage'),
    storyImage: byId('storyImage'),
    storyStats: byId('storyStats'),
    featuredSection: byId('chef-picks'),
    featuredTrack: byId('featuredTrack'),
    menuSection: byId('menu'),
    categoryTabs: byId('categoryTabs'),
    menuContent: byId('menuContent'),
    menuResults: byId('menuResults'),
    searchBox: byId('searchBox'),
    searchInput: byId('menuSearch'),
    searchClear: byId('searchClear'),
    gallerySection: byId('gallery'),
    galleryGrid: byId('galleryGrid'),
    itemDialog: byId('itemDialog'),
    itemDialogContent: byId('itemDialogContent'),
    dialogClose: byId('dialogClose'),
  };

  itemDialog = new ItemDialog({
    dialog: dom.itemDialog,
    content: dom.itemDialogContent,
    closeButton: dom.dialogClose,
    onClose: () => {
      state.dialogSlug = null;
      if (parseLocationHash(location.hash).type === 'dish') {
        history.replaceState(null, '', categoryHash(state.activeCategory));
      }
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Loading and error states                                                   */
/* -------------------------------------------------------------------------- */

function skeletonMarkup() {
  const card = [
    '<div class="skeleton-card">',
    '<div class="skeleton skeleton--media"></div>',
    '<div class="skeleton-card__body">',
    '<span class="skeleton skeleton--line skeleton--short"></span>',
    '<span class="skeleton skeleton--line"></span>',
    '<span class="skeleton skeleton--line skeleton--medium"></span>',
    '<div class="skeleton-card__foot"><span class="skeleton skeleton--price"></span><span class="skeleton skeleton--pill"></span></div>',
    '</div>',
    '</div>',
  ].join('');
  return `<div class="menu-skeleton" aria-hidden="true">${card.repeat(6)}</div>`;
}

function showLoading() {
  dom.menuContent.innerHTML = skeletonMarkup();
  dom.menuResults.textContent = 'در حال بارگذاری منو…';
  dom.searchClear.hidden = true;
  dom.searchInput.disabled = true;
  dom.categoryTabs.innerHTML = '';
  dom.featuredSection.hidden = true;
  dom.gallerySection.hidden = true;
}

function showLoadError() {
  state.data = null;
  dom.menuContent.innerHTML = [
    '<div class="menu-empty menu-error" role="alert">',
    `<span class="menu-empty__icon">${icon('info', 'icon icon--lg')}</span>`,
    '<h3>بارگذاری منو ممکن نشد</h3>',
    '<p>ارتباط با فایل‌های محتوای سایت برقرار نشد. لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>',
    '<div class="menu-empty__actions"><button class="btn btn--primary" type="button" data-action="retry-load">تلاش دوباره</button></div>',
    '</div>',
  ].join('');
  dom.menuResults.textContent = 'منو در دسترس نیست';
  dom.categoryTabs.innerHTML = '';
  dom.searchInput.disabled = true;
  dom.searchClear.hidden = true;
  dom.featuredSection.hidden = true;
  dom.gallerySection.hidden = true;
}

async function loadData() {
  if (state.isLoading) return;
  state.isLoading = true;
  showLoading();

  try {
    const response = await fetch('content/bundle.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || typeof data !== 'object' || !data.settings || !Array.isArray(data.categories) || !Array.isArray(data.menu)) {
      throw new Error('ساختار بستهٔ محتوا نامعتبر است.');
    }
    state.data = {
      settings: data.settings,
      categories: data.categories,
      menu: data.menu,
      gallery: Array.isArray(data.gallery) ? data.gallery : [],
    };
    initFromData();
  } catch (error) {
    console.error('بارگذاری محتوای منو ناموفق بود:', error);
    showLoadError();
  } finally {
    state.isLoading = false;
  }
}

function initFromData() {
  const { settings, categories, menu, gallery } = state.data;
  const route = parseLocationHash(location.hash);
  state.activeCategory = route.type === 'menu' ? resolveCategorySlug(route.slug, categories) : 'all';
  state.query = dom.searchInput.value || '';
  state.dialogSlug = null;

  dom.searchInput.disabled = false;
  applySettings(settings);
  applyLists(settings);
  applyImages(settings);

  dom.categoryTabs.innerHTML = renderCategoryTabs(categories, state.activeCategory);
  syncCategoryTabs(dom.categoryTabs, state.activeCategory);
  renderTabsVisibility();
  renderFeatured();
  renderGalleryGrid(gallery);
  applyFilter();

  if (route.type === 'menu' && state.activeCategory !== 'all') {
    // Deep link such as #menu/kababs: jump straight to the menu section.
    window.requestAnimationFrame(() => {
      dom.menuSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  }

  if (route.type === 'dish') {
    const opened = openDishBySlug(route.slug, { trigger: null, push: false });
    if (!opened) history.replaceState(null, '', categoryHash(state.activeCategory));
  }

  observeReveals();
}

function renderTabsVisibility() {
  const hasCategories = state.data?.categories?.some((category) => category.visible !== false);
  dom.categoryTabs.closest('.category-bar')?.toggleAttribute('hidden', !hasCategories);
}

/* -------------------------------------------------------------------------- */
/* Settings, lists and images                                                 */
/* -------------------------------------------------------------------------- */

function setMeta(selector, attribute, value) {
  const node = document.head.querySelector(selector);
  if (node && typeof value === 'string' && value.trim()) node.setAttribute(attribute, value);
}

function applySettings(settings) {
  const title = [settings.brandName, settings.tagline].filter(Boolean).join(' | ');
  if (title) document.title = title;
  setMeta('meta[name="description"]', 'content', settings.shortDescription);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', settings.shortDescription);
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', settings.shortDescription);

  const firstHours = Array.isArray(settings.openingHours) && settings.openingHours[0]
    ? String(settings.openingHours[0].hours || '')
    : '';

  document.querySelectorAll('[data-bind]').forEach((node) => {
    const key = node.dataset.bind;
    if (key === 'heroHours') {
      node.textContent = firstHours;
      return;
    }
    const value = settings[key];
    if (typeof value === 'string') node.textContent = value;
  });

  document.querySelectorAll('[data-bind-paragraphs]').forEach((container) => {
    const key = container.dataset.bindParagraphs;
    const text = String(settings[key] || '').trim();
    container.replaceChildren();
    if (!text) return;
    text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).forEach((part) => {
      const paragraph = document.createElement('p');
      paragraph.textContent = part.replace(/\n+/g, ' ');
      container.appendChild(paragraph);
    });
  });

  document.querySelectorAll('[data-bind-href="phoneLink"]').forEach((anchor) => {
    const href = phoneHref(settings.phoneLink);
    if (href) anchor.setAttribute('href', href);
    else anchor.removeAttribute('href');
  });

  injectStructuredData(settings);
}

function applyLists(settings) {
  const hours = Array.isArray(settings.openingHours) ? settings.openingHours : [];
  document.querySelectorAll('[data-list="openingHours"]').forEach((container) => {
    container.innerHTML = renderOpeningHours(hours);
  });

  const services = Array.isArray(settings.services) ? settings.services : [];
  document.querySelectorAll('[data-list="services"]').forEach((container) => {
    container.innerHTML = renderServices(services);
    container.closest('.story__services, .visit__services')?.toggleAttribute('hidden', services.length === 0);
  });

  const socials = Array.isArray(settings.socials) ? settings.socials : [];
  document.querySelectorAll('[data-list="socials"]').forEach((container) => {
    container.innerHTML = renderSocials(socials);
    container.toggleAttribute('hidden', container.children.length === 0);
  });

  const stats = Array.isArray(settings.storyStats) ? settings.storyStats : [];
  if (dom.storyStats) {
    dom.storyStats.innerHTML = renderStats(stats);
    dom.storyStats.toggleAttribute('hidden', stats.length === 0);
  }
}

function applyImages(settings) {
  const placeholder = assetUrl(FALLBACK_IMAGE);
  const logoFallback = assetUrl(LOGO_FALLBACK);

  document.querySelectorAll('[data-bind-src="logo"]').forEach((img) => {
    img.dataset.fallback = logoFallback;
    if (settings.logo) img.src = assetUrl(settings.logo);
    img.alt = settings.brandName ? `نشان ${settings.brandName}` : '';
  });

  if (dom.heroImage) {
    dom.heroImage.dataset.fallback = placeholder;
    dom.heroImage.alt = settings.brandName ? `سفرهٔ ایرانی ${settings.brandName}` : 'سفرهٔ ایرانی';
    if (settings.heroImage) {
      const srcset = buildSrcSet(settings.heroImage, 'hero');
      dom.heroImage.src = assetUrl(settings.heroImage);
      if (srcset) {
        dom.heroImage.srcset = srcset;
        dom.heroImage.sizes = '(max-width: 900px) 100vw, 46vw';
      } else {
        dom.heroImage.removeAttribute('srcset');
        dom.heroImage.removeAttribute('sizes');
      }
    }
  }

  if (dom.storyImage) {
    dom.storyImage.dataset.fallback = placeholder;
    dom.storyImage.alt = settings.brandName ? `سفرهٔ ایرانی در ${settings.brandName}` : 'سفرهٔ ایرانی';
    if (settings.storyImage) {
      const srcset = buildSrcSet(settings.storyImage, 'food');
      dom.storyImage.src = assetUrl(settings.storyImage);
      if (srcset) {
        dom.storyImage.srcset = srcset;
        dom.storyImage.sizes = '(max-width: 900px) 100vw, 46vw';
      } else {
        dom.storyImage.removeAttribute('srcset');
        dom.storyImage.removeAttribute('sizes');
      }
      dom.storyImage.closest('figure')?.removeAttribute('hidden');
    } else {
      dom.storyImage.closest('figure')?.setAttribute('hidden', '');
    }
  }
}

function injectStructuredData(settings) {
  const canonical = document.querySelector('link[rel="canonical"]')?.href || 'https://lasthope2007.github.io/test6menu/';
  const image = settings.heroImage ? new URL(assetUrl(settings.heroImage), location.href).href : undefined;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: settings.brandName,
    alternateName: settings.brandNameEn,
    description: settings.shortDescription,
    servesCuisine: ['Persian', 'Iranian'],
    priceRange: '$$',
    url: canonical,
    hasMenu: `${canonical}#menu`,
    image,
    telephone: settings.phoneLink || undefined,
    address: settings.address ? {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
      addressLocality: 'تهران',
      addressCountry: 'IR',
    } : undefined,
  };
  Object.keys(data).forEach((key) => data[key] === undefined && delete data[key]);
  let script = document.getElementById('structuredData');
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'structuredData';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

/* -------------------------------------------------------------------------- */
/* Featured, gallery, menu rendering                                          */
/* -------------------------------------------------------------------------- */

function renderFeatured() {
  const { categories, menu, settings } = state.data;
  const items = selectFeatured({ menu, categories, limit: 4 });
  if (items.length === 0) {
    dom.featuredSection.hidden = true;
    dom.featuredTrack.innerHTML = '';
    return;
  }
  dom.featuredTrack.innerHTML = renderFeaturedCards(items, categories, settings.currency || 'تومان');
  dom.featuredSection.hidden = false;
}

function renderGalleryGrid(gallery) {
  if (!Array.isArray(gallery) || gallery.length === 0) {
    dom.gallerySection.hidden = true;
    dom.galleryGrid.innerHTML = '';
    return;
  }
  dom.galleryGrid.innerHTML = renderGallery(gallery);
  dom.gallerySection.hidden = false;
}

function updateSearchUi() {
  const hasQuery = state.query.trim().length > 0;
  dom.searchClear.hidden = !hasQuery;
  dom.searchBox.classList.toggle('has-value', hasQuery);
}

function scrollToMenu() {
  dom.menuSection.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'start',
  });
}

function scrollActiveTabIntoView() {
  const active = dom.categoryTabs.querySelector('.category-tab[aria-pressed="true"]');
  if (active) active.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
}

function applyFilter({ scroll = false } = {}) {
  if (!state.data) return;
  updateSearchUi();
  const { categories, menu, settings } = state.data;
  const currency = settings.currency || 'تومان';
  const category = getActiveCategory(categories, state.activeCategory);
  const sections = filterMenu({
    menu,
    categories,
    categorySlug: state.activeCategory,
    query: state.query,
  });
  const total = countItems(sections);

  dom.menuContent.innerHTML = total > 0
    ? renderMenuSections(sections, currency)
    : renderEmptyState({ query: state.query, category });

  const query = state.query.trim();
  if (query) {
    dom.menuResults.textContent = `${formatCount(total)} نتیجه برای «${query}»${category ? ` در ${category.name}` : ''}`;
  } else if (category) {
    dom.menuResults.textContent = `${formatCount(total)} انتخاب در ${category.name}`;
  } else {
    const visibleCount = categories.filter((entry) => entry.visible !== false).length;
    dom.menuResults.textContent = `${formatCount(total)} غذا در ${formatCount(visibleCount)} دسته‌بندی`;
  }

  if (scroll) scrollToMenu();
}

/* -------------------------------------------------------------------------- */
/* Category tabs                                                              */
/* -------------------------------------------------------------------------- */

function selectCategory(rawSlug, { source = 'user', scroll = true, push = true } = {}) {
  if (!state.data) return;
  const slug = resolveCategorySlug(rawSlug, state.data.categories);
  if (slug === state.activeCategory) {
    if (scroll && source !== 'popstate') scrollToMenu();
    return;
  }
  state.activeCategory = slug;
  if (push) history.pushState({ category: slug }, '', categoryHash(slug));
  syncCategoryTabs(dom.categoryTabs, slug);
  applyFilter({ scroll: scroll && source !== 'popstate' });
  if (source !== 'popstate') scrollActiveTabIntoView();
}

function handleCategoryClick(event) {
  const button = event.target instanceof Element ? event.target.closest('.category-tab') : null;
  if (!button || !dom.categoryTabs.contains(button)) return;
  selectCategory(button.dataset.category, { source: 'user' });
}

function handleCategoryKeydown(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = Array.from(dom.categoryTabs.querySelectorAll('.category-tab'));
  const currentIndex = tabs.indexOf(document.activeElement);
  if (currentIndex < 0) return;
  const next = nextTabIndex(event.key, currentIndex, tabs.length);
  if (next < 0) return;
  event.preventDefault();
  tabs[next].focus();
  selectCategory(tabs[next].dataset.category, { source: 'keyboard' });
}

/* -------------------------------------------------------------------------- */
/* Search                                                                     */
/* -------------------------------------------------------------------------- */

function handleSearchInput() {
  state.query = dom.searchInput.value;
  applyFilter();
}

function clearSearch({ focus = true } = {}) {
  dom.searchInput.value = '';
  state.query = '';
  applyFilter();
  if (focus) dom.searchInput.focus({ preventScroll: false });
}

/* -------------------------------------------------------------------------- */
/* Details dialog                                                             */
/* -------------------------------------------------------------------------- */

function openDishBySlug(slug, { trigger = null, push = false } = {}) {
  if (!state.data || !slug) return false;
  const item = state.data.menu.find((entry) => entry.slug === slug);
  const category = item ? state.data.categories.find((entry) => entry.slug === item.category && entry.visible !== false) : null;
  if (!item || !category) return false;

  if (itemDialog.isOpen) itemDialog.close();
  state.dialogSlug = slug;
  itemDialog.open(item, category, state.data.settings, {
    trigger,
    fallbackFocus: dom.searchInput,
  });
  if (push && parseLocationHash(location.hash).type !== 'dish') {
    history.pushState({ dish: slug }, '', `#dish/${encodeURIComponent(slug)}`);
  }
  return true;
}

function handleDishClick(event) {
  const link = event.target instanceof Element ? event.target.closest('a[data-dish]') : null;
  if (!link || event.defaultPrevented) return;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openDishBySlug(link.dataset.dish, { trigger: link, push: true });
}

/* -------------------------------------------------------------------------- */
/* Hash routing (shareable category + dish links)                             */
/* -------------------------------------------------------------------------- */

function handleLocationChange() {
  if (!state.data || state.isLoading) return;
  const route = parseLocationHash(location.hash);

  if (route.type === 'menu') {
    if (itemDialog.isOpen) itemDialog.close();
    const next = resolveCategorySlug(route.slug, state.data.categories);
    if (next !== state.activeCategory) selectCategory(next, { source: 'popstate', scroll: false, push: false });
    return;
  }

  if (route.type === 'dish') {
    if (itemDialog.isOpen && state.dialogSlug === route.slug) return;
    const opened = openDishBySlug(route.slug, { trigger: null, push: false });
    if (!opened) history.replaceState(null, '', categoryHash(state.activeCategory));
    return;
  }

  if (itemDialog.isOpen) itemDialog.close();
}

/* -------------------------------------------------------------------------- */
/* Mobile navigation                                                          */
/* -------------------------------------------------------------------------- */

function setNav(open) {
  if (!dom.mobileNav || !dom.navToggle) return;
  dom.mobileNav.classList.toggle('is-open', open);
  dom.mobileNav.inert = !open;
  dom.mobileNav.setAttribute('aria-hidden', String(!open));
  dom.navToggle.setAttribute('aria-expanded', String(open));
  dom.navToggle.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
  dom.navBackdrop.hidden = !open;
  document.documentElement.classList.toggle('nav-open', open);
  if (open) {
    const firstLink = dom.mobileNav.querySelector('a');
    if (firstLink) {
      firstLink.focus({ preventScroll: true });
      if (document.activeElement !== firstLink) {
        // The drawer just became visible; retry after the browser applies styles.
        window.requestAnimationFrame(() => {
          if (dom.navToggle.getAttribute('aria-expanded') === 'true') firstLink.focus({ preventScroll: true });
        });
      }
    }
  } else if (dom.mobileNav.contains(document.activeElement)) {
    dom.navToggle.focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------------------------- */
/* Reveal animations and failed images                                        */
/* -------------------------------------------------------------------------- */

function observeReveals(scope = document) {
  const nodes = Array.from(scope.querySelectorAll('.reveal:not(.is-visible)'));
  if (nodes.length === 0) return;

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    nodes.forEach((node) => node.classList.add('is-visible'));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
  }
  nodes.forEach((node) => revealObserver.observe(node));
}

function handleImageError(event) {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.dataset.fallbackApplied === 'true') return;
  const fallback = img.dataset.fallback || assetUrl(FALLBACK_IMAGE);
  img.dataset.fallbackApplied = 'true';
  img.removeAttribute('srcset');
  img.removeAttribute('sizes');
  img.src = fallback;
  img.classList.add('is-fallback');
}

/* -------------------------------------------------------------------------- */
/* Event bindings                                                             */
/* -------------------------------------------------------------------------- */

function bindEvents() {
  // Header shadow on scroll.
  let ticking = false;
  const updateHeader = () => {
    dom.header?.classList.toggle('is-scrolled', window.scrollY > 8);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateHeader);
  }, { passive: true });
  updateHeader();

  // Mobile navigation.
  dom.navToggle?.addEventListener('click', () => {
    setNav(dom.navToggle.getAttribute('aria-expanded') !== 'true');
  });
  dom.navBackdrop?.addEventListener('click', () => setNav(false));
  dom.mobileNav?.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (link) setNav(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && dom.navToggle?.getAttribute('aria-expanded') === 'true') setNav(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.navToggle?.getAttribute('aria-expanded') === 'true') {
      setNav(false);
    }
  });

  // Dishes, menu actions, search, category tabs.
  document.addEventListener('click', handleDishClick);
  dom.menuContent.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-action]') : null;
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'retry-load') {
      loadData();
    } else if (action === 'clear-search') {
      clearSearch();
    } else if (action === 'search-all' || action === 'show-all') {
      selectCategory('all', { source: 'user', scroll: false });
      if (action === 'search-all') dom.searchInput.focus();
      else dom.categoryTabs.querySelector('.category-tab[aria-pressed="true"]')?.focus();
    }
  });

  dom.searchInput.addEventListener('input', handleSearchInput);
  dom.searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.searchInput.value) {
      event.preventDefault();
      clearSearch();
    }
  });
  dom.searchClear.addEventListener('click', () => clearSearch());

  dom.categoryTabs.addEventListener('click', handleCategoryClick);
  dom.categoryTabs.addEventListener('keydown', handleCategoryKeydown);

  // Shareable category/dish hashes and browser back/forward.
  window.addEventListener('popstate', handleLocationChange);
  window.addEventListener('hashchange', handleLocationChange);

  // Any broken CMS image falls back gracefully (capture phase, since error does not bubble).
  document.addEventListener('error', handleImageError, true);
}

function start() {
  cacheDom();
  bindEvents();
  loadData();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
