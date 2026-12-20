#!/usr/bin/env node
/**
 * Zero-dependency static build for KHANEH NARENJ.
 *
 * 1. Reads the CMS-managed JSON files in content/.
 * 2. Validates them and reports clear, owner-friendly errors.
 * 3. Copies the static site to dist/.
 * 4. Writes dist/content/bundle.json so Pages CMS collections can grow
 *    without the frontend needing a directory listing.
 */
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STATIC_FILES = ['index.html', 'css', 'js', 'assets', 'robots.txt', 'sitemap.xml'];
const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

async function readJson(file) {
  const rel = path.relative(ROOT, file).replaceAll('\\', '/');
  let raw;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    fail(`${rel}: فایل خوانده نشد.`);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    fail(`${rel}: JSON نامعتبر است (${error.message}).`);
    return null;
  }
}

async function jsonFilesIn(folder) {
  let entries;
  try {
    entries = await readdir(path.join(ROOT, folder), { withFileTypes: true });
  } catch {
    fail(`پوشهٔ ${folder} پیدا نشد.`);
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_'))
    .map((entry) => path.join(ROOT, folder, entry.name))
    .sort();
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function slugProblem(slug) {
  if (!isText(slug)) return 'شناسه (slug) خالی است.';
  if (!SLUG_RE.test(slug)) return `شناسهٔ «${slug}» باید فقط شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.`;
  return null;
}

async function imageExists(imagePath) {
  if (!isText(imagePath)) return false;
  if (/^https?:\/\//i.test(imagePath)) return true;
  const clean = decodeURIComponent(imagePath.split(/[?#]/)[0]).replace(/^\/+/, '');
  try {
    const info = await stat(path.join(ROOT, clean));
    return info.isFile();
  } catch {
    return false;
  }
}

async function checkImage(label, imagePath, required = false) {
  if (!isText(imagePath)) {
    if (required) fail(`${label}: مسیر تصویر خالی است.`);
    return;
  }
  if (!(await imageExists(imagePath))) {
    warn(`${label}: فایل تصویر «${imagePath}» پیدا نشد؛ سایت تصویر جایگزین نمایش می‌دهد.`);
  }
}

async function collect(folder, label) {
  const files = await jsonFilesIn(folder);
  const rows = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file).replaceAll('\\', '/');
    const data = await readJson(file);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      rows.push({ ...data, __file: rel });
    } else if (data) {
      fail(`${rel}: محتوای فایل باید یک شیء JSON باشد.`);
    }
  }
  if (rows.length === 0) warn(`${label}: هیچ فایلی در ${folder} پیدا نشد.`);
  return rows;
}

function stripPrivate(row) {
  const clean = { ...row };
  delete clean.__file;
  return clean;
}

function byOrderThenName(a, b) {
  const orderDiff = (Number.isFinite(a.order) ? a.order : 0) - (Number.isFinite(b.order) ? b.order : 0);
  if (orderDiff !== 0) return orderDiff;
  return String(a.name || a.caption || a.slug || '').localeCompare(String(b.name || b.caption || b.slug || ''), 'fa');
}

async function main() {
  // ---------- Settings ----------
  const settingsFile = path.join(ROOT, 'content/settings.json');
  const rawSettings = await readJson(settingsFile);
  const settings = rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings) ? rawSettings : null;
  if (!settings) {
    fail('content/settings.json: فایل تنظیمات وجود ندارد یا ساختار آن درست نیست.');
  } else {
    const required = ['brandName', 'brandNameEn', 'tagline', 'shortDescription', 'currency', 'footerText', 'copyright', 'heroImage'];
    for (const key of required) {
      if (!isText(settings[key])) fail(`content/settings.json: فیلد «${key}» الزامی است.`);
    }
    if (settings.currency && !isText(settings.currency)) fail('content/settings.json: واحد پول نامعتبر است.');
    for (const key of ['openingHours', 'services', 'socials', 'storyStats']) {
      if (settings[key] !== undefined && !Array.isArray(settings[key])) {
        fail(`content/settings.json: فیلد «${key}» باید یک لیست باشد.`);
      }
    }
    for (const key of ['logo', 'heroImage', 'storyImage']) {
      await checkImage(`تنظیمات (${key})`, settings[key], key === 'logo' || key === 'heroImage');
    }
    for (const [index, row] of (settings.openingHours || []).entries()) {
      if (!row || !isText(row.days) || !isText(row.hours)) {
        fail(`content/settings.json: ردیف ${index + 1} ساعت کاری باید «روزها» و «ساعت» داشته باشد.`);
      }
    }
    for (const [index, row] of (settings.socials || []).entries()) {
      if (!row || !isText(row.label) || !isText(row.url)) {
        fail(`content/settings.json: ردیف ${index + 1} شبکه‌های اجتماعی باید «عنوان» و «نشانی» داشته باشد.`);
      } else if (!/^https?:\/\//i.test(row.url) && !row.url.startsWith('mailto:')) {
        warn(`content/settings.json: نشانی «${row.url}» با http یا https شروع نمی‌شود و در سایت نمایش داده نمی‌شود.`);
      }
    }
    for (const [index, row] of (settings.storyStats || []).entries()) {
      if (!row || !isText(row.value) || !isText(row.label)) {
        fail(`content/settings.json: آمار ${index + 1} باید «مقدار» و «برچسب» داشته باشد.`);
      }
    }
  }

  // ---------- Categories ----------
  const rawCategories = await collect('content/categories', 'دسته‌بندی‌ها');
  const categories = [];
  const categorySlugs = new Set();
  for (const raw of rawCategories) {
    const rel = raw.__file;
    const name = raw.name || raw.__file;
    if (!isText(raw.name)) fail(`${rel}: نام دسته‌بندی الزامی است.`);
    const slugError = slugProblem(raw.slug);
    if (slugError) fail(`${rel}: ${slugError}`);
    if (isText(raw.slug) && categorySlugs.has(raw.slug)) fail(`${rel}: شناسهٔ «${raw.slug}» تکراری است.`);
    if (isText(raw.slug)) categorySlugs.add(raw.slug);
    if (!isText(raw.description)) fail(`${rel}: توضیح دسته‌بندی الزامی است.`);
    if (!isNumber(raw.order)) fail(`${rel}: ترتیب نمایش (order) باید عدد باشد.`);
    if (raw.visible !== undefined && typeof raw.visible !== 'boolean') fail(`${rel}: فیلد visible باید true یا false باشد.`);
    categories.push({
      name: raw.name,
      nameEn: isText(raw.nameEn) ? raw.nameEn : '',
      slug: raw.slug,
      description: raw.description,
      order: isNumber(raw.order) ? raw.order : 0,
      visible: raw.visible !== false,
    });
  }
  categories.sort(byOrderThenName);

  // ---------- Menu ----------
  const rawMenu = await collect('content/menu', 'آیتم‌های منو');
  const menu = [];
  const menuSlugs = new Set();
  for (const raw of rawMenu) {
    const rel = raw.__file;
    const label = isText(raw.name) ? raw.name : rel;
    if (!isText(raw.name)) fail(`${rel}: نام غذا الزامی است.`);
    const slugError = slugProblem(raw.slug);
    if (slugError) fail(`${rel}: ${slugError}`);
    if (isText(raw.slug) && menuSlugs.has(raw.slug)) fail(`${rel}: شناسهٔ «${raw.slug}» تکراری است.`);
    if (isText(raw.slug)) menuSlugs.add(raw.slug);
    if (!isText(raw.category)) {
      fail(`${rel}: دسته‌بندی (category) الزامی است.`);
    } else if (!categorySlugs.has(raw.category)) {
      fail(`${rel}: دسته‌بندی «${raw.category}» در content/categories وجود ندارد.`);
    }
    if (!isText(raw.description)) fail(`${rel}: توضیح کوتاه الزامی است.`);
    if (!isText(raw.fullDescription)) fail(`${rel}: توضیح کامل الزامی است.`);
    if (!isNumber(raw.price) || raw.price < 0) fail(`${rel}: قیمت باید عددی صفر یا بزرگ‌تر باشد (به تومان، بدون جداکننده).`);
    if (!Array.isArray(raw.ingredients) || raw.ingredients.some((value) => !isText(value))) {
      fail(`${rel}: مواد اولیه باید لیستی از متن‌ها باشد.`);
    }
    if (raw.available !== undefined && typeof raw.available !== 'boolean') fail(`${rel}: وضعیت موجودی (available) باید true یا false باشد.`);
    if (raw.featured !== undefined && typeof raw.featured !== 'boolean') fail(`${rel}: وضعیت پیشنهاد سرآشپز (featured) باید true یا false باشد.`);
    if (!isNumber(raw.order)) fail(`${rel}: ترتیب نمایش (order) باید عدد باشد.`);
    if (raw.dietary !== undefined && (!Array.isArray(raw.dietary) || raw.dietary.some((value) => !isText(value)))) {
      fail(`${rel}: برچسب‌های رژیمی (dietary) باید لیستی از متن‌ها باشد.`);
    }
    await checkImage(`${label} (تصویر)`, raw.image, true);
    menu.push({
      name: raw.name,
      slug: raw.slug,
      category: raw.category,
      description: raw.description,
      fullDescription: raw.fullDescription,
      price: isNumber(raw.price) ? raw.price : 0,
      image: isText(raw.image) ? raw.image : '',
      ingredients: Array.isArray(raw.ingredients) ? raw.ingredients.filter(isText) : [],
      badge: isText(raw.badge) ? raw.badge.trim() : '',
      available: raw.available !== false,
      featured: raw.featured === true,
      order: isNumber(raw.order) ? raw.order : 0,
      dietary: Array.isArray(raw.dietary) ? raw.dietary.filter(isText) : [],
    });
  }
  const categoryOrder = new Map(categories.map((category, index) => [category.slug, index]));
  menu.sort((a, b) => {
    const catDiff = (categoryOrder.get(a.category) ?? 999) - (categoryOrder.get(b.category) ?? 999);
    return catDiff !== 0 ? catDiff : byOrderThenName(a, b);
  });

  // ---------- Gallery ----------
  const rawGallery = await collect('content/gallery', 'گالری');
  const gallery = [];
  const gallerySlugs = new Set();
  for (const raw of rawGallery) {
    const rel = raw.__file;
    const slugError = slugProblem(raw.slug);
    if (slugError) fail(`${rel}: ${slugError}`);
    if (isText(raw.slug) && gallerySlugs.has(raw.slug)) fail(`${rel}: شناسهٔ «${raw.slug}» تکراری است.`);
    if (isText(raw.slug)) gallerySlugs.add(raw.slug);
    if (!isText(raw.caption)) fail(`${rel}: عنوان تصویر گالری الزامی است.`);
    if (!isNumber(raw.order)) fail(`${rel}: ترتیب نمایش گالری باید عدد باشد.`);
    await checkImage(`گالری (${raw.slug || rel})`, raw.image, true);
    gallery.push({
      slug: raw.slug,
      image: isText(raw.image) ? raw.image : '',
      caption: raw.caption,
      order: isNumber(raw.order) ? raw.order : 0,
    });
  }
  gallery.sort(byOrderThenName);

  if (errors.length > 0) {
    console.error('\nساخت سایت متوقف شد. خطاهای زیر را در فایل‌های محتوا اصلاح کنید:\n');
    for (const message of errors) console.error(`  ✗ ${message}`);
    if (warnings.length) {
      console.error('\nهشدارها:');
      for (const message of warnings) console.error(`  ! ${message}`);
    }
    process.exit(1);
  }

  // ---------- Copy static site ----------
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  for (const entry of STATIC_FILES) {
    await cp(path.join(ROOT, entry), path.join(DIST, entry), { recursive: true });
  }
  await writeFile(path.join(DIST, '.nojekyll'), '');
  await mkdir(path.join(DIST, 'content'), { recursive: true });

  const bundle = {
    generatedAt: new Date().toISOString(),
    settings,
    categories,
    menu,
    gallery,
  };
  await writeFile(path.join(DIST, 'content/bundle.json'), JSON.stringify(bundle, null, 2) + '\n', 'utf8');

  console.log(`ساخت سایت کامل شد: ${menu.length} آیتم در ${categories.length} دسته‌بندی، ${gallery.length} تصویر گالری.`);
  if (warnings.length) {
    console.log('\nهشدارها (سایت همچنان ساخته شد):');
    for (const message of warnings) console.log(`  ! ${message}`);
  }
  console.log(`خروجی: ${path.relative(process.cwd(), DIST) || 'dist'}/`);
}

main().catch((error) => {
  console.error('خطای پیش‌بینی‌نشده در ساخت سایت:', error);
  process.exit(1);
});
