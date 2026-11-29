import { requireTool, reportDirectory, chromeExecutable } from './tooling.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const { chromium } = requireTool('playwright');
const AxeBuilder = requireTool('@axe-core/playwright').default;
const base = process.argv[2] || 'http://127.0.0.1:3100';
const api = process.env.PERF_API_URL || 'http://127.0.0.1:4100';
const directory = `${reportDirectory}/light-theme`;
await fs.mkdir(directory, { recursive: true });
const browser = await chromium.launch({ executablePath: chromeExecutable, headless: true });
const results = [];
const check = async (name, run) => {
  try {
    const detail = await run();
    results.push({ name, pass: true, detail });
    console.log('PASS', name);
  } catch (error) {
    results.push({ name, pass: false, error: error.stack });
    console.log('FAIL', name, error.message);
  }
};
const get = async path => {
  const response = await fetch(api + path);
  assert(response.ok, `${response.status}: ${path}`);
  return (await response.json()).data;
};
const lightSurface = async locator => locator.evaluate(element => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d');
  context.fillStyle = getComputedStyle(element).backgroundColor;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3).every(value => value >= 225);
});
try {
  for (const locale of ['ar', 'en']) {
    const context = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await context.addInitScript(() => localStorage.setItem('aw-consent-v1', JSON.stringify({ analytics: false, ads: false, version: 1 })));
    // Browser QA must never submit to the live API.
    await context.route('**/api/v1/public/**', route => route.request().method() === 'GET'
      ? route.continue() : route.fulfill({ json: { data: { ok: true } }, headers: { 'access-control-allow-origin': '*' } }));
    const page = await context.newPage();
    for (const width of [390, 768, 1440]) {
      await check(`Light homepage ${locale} ${width}`, async () => {
        await page.setViewportSize({ width, height: 1000 });
        const response = await page.goto(`${base}/${locale}`, { waitUntil: 'networkidle' });
        assert.equal(response.status(), 200);
        assert.equal(await page.locator('html').getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr');
        assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).colorScheme), 'light');
        for (const selector of ['body', 'header', '#distribution', '#quote', 'footer']) {
          assert(await lightSurface(page.locator(selector)), `${selector} has a light surface`);
        }
        assert.equal(await page.locator('header img').getAttribute('alt'), '');
        assert((await page.locator('header img').getAttribute('src')).includes('logo.webp'));
        assert(await page.locator('#home').evaluate(el => getComputedStyle(el).backgroundImage.includes('255, 255, 255')));
        assert(await page.locator('#home h1').evaluate(el => getComputedStyle(el).color === 'rgb(31, 32, 35)'));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
        if (width < 1280) {
          await page.locator('button[aria-controls="mobile-navigation"]').click();
          assert(await lightSurface(page.locator('#mobile-navigation')));
          await page.keyboard.press('Escape');
        } else {
          const link = page.locator('header nav[aria-label="Main navigation"] a').first();
          await link.hover();
          await page.waitForTimeout(350);
          assert.equal(await link.evaluate(el => getComputedStyle(el).color), 'rgb(168, 87, 4)');
        }
        await page.screenshot({ path: `${directory}/hero-${locale}-${width}.png` });
        for (const selector of ['#products', '#brands', '#distribution', '#quote', 'footer']) {
          await page.locator(selector).scrollIntoViewIfNeeded();
          await page.waitForTimeout(150);
        }
        assert(await page.locator('#distribution svg[viewBox="0 0 100 100"]').evaluate(svg => {
          const bounds = svg.getBoundingClientRect();
          return Array.from(svg.querySelectorAll('text')).every(text => {
            const label = text.getBoundingClientRect();
            return label.left >= bounds.left - 1 && label.right <= bounds.right + 1;
          });
        }), 'Map city labels stay within the map in both writing directions');
        await page.locator('#branches button').first().click();
        assert(await lightSurface(page.getByRole('dialog')));
        await page.keyboard.press('Escape');
        await page.screenshot({ path: `${directory}/home-${locale}-${width}.png`, fullPage: true });
        if (width === 1440) {
          await page.locator('#distribution').screenshot({ path: `${directory}/map-${locale}.png` });
          await page.locator('#quote').screenshot({ path: `${directory}/quote-${locale}.png` });
        }
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(axe.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
        return { accessibilityViolations: axe.violations.length, lightWithDarkSystemPreference: true };
      });
    }
    const [categories, brands, posts, tenders] = await Promise.all([
      get(`/api/v1/public/categories?locale=${locale}`), get('/api/v1/public/brands'),
      get(`/api/v1/public/blog/posts?locale=${locale}&limit=1`), get(`/api/v1/public/completed-tenders?locale=${locale}&limit=1`),
    ]);
    const paths = ['products', 'products/qa-tire', 'quote-cart', 'blog', 'completed-tenders',
      ...categories.slice(0, 1).map(c => `categories/${encodeURIComponent(c.slug)}`),
      ...brands.slice(0, 1).map(b => `brands/${encodeURIComponent(b.slug)}`),
      ...posts.slice(0, 1).map(p => `blog/${encodeURIComponent(p.slug)}`),
      ...tenders.slice(0, 1).map(t => `completed-tenders/${encodeURIComponent(t.slug)}`)];
    for (const width of [390, 1440]) for (const path of paths) {
      await check(`Light route ${locale}/${path} ${width}`, async () => {
        await page.setViewportSize({ width, height: 1000 });
        const response = await page.goto(`${base}/${locale}/${path}`, { waitUntil: 'networkidle' });
        assert.equal(response.status(), 200);
        assert.equal(await page.locator('h1').count(), 1);
        assert(await lightSurface(page.locator('main')));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
        // CMS article HTML is unchanged; check theme contrast and form labels here.
        const axe = await new AxeBuilder({ page }).withRules(['color-contrast', 'select-name', 'label']).analyze();
        assert.deepEqual(axe.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
        await page.screenshot({ path: `${directory}/${locale}-${path.replaceAll('/', '-')}-${width}.png` });
        return { accessibilityViolations: axe.violations.length };
      });
    }
    await check(`Localized 404 ${locale}`, async () => {
      const response = await page.goto(`${base}/${locale}/products/qa-does-not-exist`, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 404);
      assert(await lightSurface(page.locator('body')));
      assert((await page.locator('meta[name="robots"]').first().getAttribute('content')).includes('noindex'));
    });
    await context.close();
  }
} finally {
  await browser.close();
  await fs.writeFile(`${directory}/summary.json`, JSON.stringify(results, null, 2));
}
if (results.some(result => !result.pass)) process.exitCode = 1;
