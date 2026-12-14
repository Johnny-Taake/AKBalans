import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5189';
const font = readFileSync(process.env.TEST_FONT_FILE || '/usr/share/fonts/liberation/LiberationSerif-Bold.ttf');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  for (const path of ['/', '/about']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    let stylesheet;
    const heldFonts = [];
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://fonts.googleapis.com/css2')) { stylesheet = route; return; }
      if (url === 'https://fonts.gstatic.com/test-entry.ttf') { heldFonts.push(route); return; }
      if (url.includes('fonts.cdnfonts.com/css/')) return route.fulfill({ contentType: 'text/css', body: '' });
      return url.startsWith(site) ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      window.addEventListener('site-ready', () => {
        const title = document.querySelector('.screen[data-entry] .h1');
        const rect = title.getBoundingClientRect();
        window.fontReveal = {
          status: document.fonts.status,
          faces: [...document.fonts].filter(face => face.family.includes('Cormorant')).map(face => face.status),
          width: rect.width, height: rect.height,
        };
      });
    });
    await page.goto(site + path, { waitUntil: 'domcontentloaded' });
    await page.locator('.screen[data-entry] .h1').waitFor({ state: 'attached' });
    await page.waitForTimeout(1100);
    assert(stylesheet, 'external font stylesheet requested');
    assert.equal(await page.locator('#app').getAttribute('data-ready'), null, 'font CSS must finish behind loader');
    await stylesheet.fulfill({ contentType: 'text/css', body: `@font-face {
      font-family: 'Cormorant Garamond'; font-style: normal; font-weight: 400 700;
      font-display: swap; src: url('https://fonts.gstatic.com/test-entry.ttf') format('truetype');
    }` });
    await page.waitForFunction(() => [...document.fonts].some(face => face.status === 'loading'));
    await page.waitForTimeout(700);
    assert(heldFonts.length > 0);
    assert.equal(await page.locator('#app').getAttribute('data-ready'), null, 'font file must finish behind loader');
    for (const route of heldFonts) await route.fulfill({ contentType: 'font/ttf', headers: { 'Access-Control-Allow-Origin': '*' }, body: font });
    await page.locator('#app[data-ready="true"]').waitFor({ timeout: 5000 });
    const first = await page.evaluate(() => window.fontReveal);
    assert.equal(first.status, 'loaded');
    assert.deepEqual(first.faces, ['loaded']);
    await page.waitForTimeout(500);
    const later = await page.locator('.screen[data-entry] .h1').boundingBox();
    assert.equal(later.width, first.width, 'text width must not change after loader');
    assert.equal(later.height, first.height, 'text height must not change after loader');
    console.log('PASS desktop entry waits for font CSS, font file and layout', path);
    await page.close();
  }
} finally { await browser.close(); }
