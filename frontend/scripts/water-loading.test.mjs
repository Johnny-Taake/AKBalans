// Run against the production build with WebGL enabled.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5189';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  for (const path of ['/', '/hero']) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const water = /\/assets\/water-[\w-]+\.js$/;
    const requested = page.waitForRequest(water, { timeout: 12000 });
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (!url.startsWith(site)) return route.abort();
      if (water.test(url)) await gate;
      return route.continue();
    });
    await page.addInitScript(() => {
      window.addEventListener('site-ready', () => {
        window.waterAtReveal = !!document.querySelector('#hero [data-settled="true"] canvas')?.checkVisibility({ visibilityProperty: true });
      });
    });
    await page.goto(site + path, { waitUntil: 'domcontentloaded' });
    if (path === '/') {
      await page.waitForSelector('#app[data-ready]');
      await page.evaluate(() => {
        const pages = document.querySelector('.pages');
        window.travel = setInterval(() => { pages.scrollTop = pages.scrollTop >= 400 ? 200 : pages.scrollTop + 5; }, 40);
      });
    }
    await requested;
    if (path === '/hero') {
      await page.waitForTimeout(900);
      assert.equal(await page.locator('#site-loader').count(), 1);
      assert.equal(await page.locator('#app[data-ready]').count(), 0);
    }
    release();
    await page.waitForSelector('#hero [data-water-mode="live"][data-settled="true"] canvas');
    if (path === '/') {
      assert(await page.evaluate(() => {
        clearInterval(window.travel);
        return document.querySelector('#hero').getBoundingClientRect().top > innerHeight;
      }));
    } else {
      await page.waitForSelector('#app[data-ready]');
      assert.equal(await page.evaluate(() => window.waterAtReveal), true);
    }
    console.log('PASS water ready', path === '/' ? 'during offscreen scrolling' : 'before direct entry reveal');
    await page.close();
  }
} finally { await browser.close(); }
