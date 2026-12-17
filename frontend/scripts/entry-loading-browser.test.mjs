import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5193';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({ javaScriptEnabled });
    await context.route('**/*', route => {
      const request = route.request();
      return !request.url().startsWith(site) || request.resourceType() === 'script'
        ? route.abort() : route.continue();
    });
    const page = await context.newPage();
    for (const path of ['/', '/about', '/services', '/reviews', '/faq', '/contacts']) {
      await page.goto(site + path);
      const state = () => page.evaluate(() => ({
        opacity: getComputedStyle(document.getElementById('app')).opacity,
        text: document.querySelector('.entry-document main').textContent,
      }));
      assert((await state()).text.trim());
      assert.equal((await state()).opacity, javaScriptEnabled ? '0' : '1', path);
      if (javaScriptEnabled) {
        await page.evaluate(() => window.dispatchEvent(new Event('site-load-error')));
        assert.equal((await state()).opacity, '1');
      }
      assert.equal(await page.locator('#site-loader').isVisible(), false);
    }
    if (javaScriptEnabled) {
      await page.goto(site + '/about');
      await page.waitForFunction(() => !document.documentElement.classList.contains('app-loading'), { timeout: 25000 });
      assert.equal(await page.locator('#site-loader').isVisible(), false);
      assert.equal(await page.locator('#app').evaluate(el => getComputedStyle(el).opacity), '1');
    }
    await context.close();
  }
  const page = await browser.newPage();
  await page.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.abort());
  for (const reload of [false, true]) {
    if (reload) await page.reload(); else await page.goto(site + '/about');
    await page.locator('#app[data-ready="true"]').waitFor({ timeout: 25000 });
    assert.equal(await page.locator('.entry-document').count(), 0);
    assert.equal(await page.locator('html').evaluate(el => el.classList.contains('app-loading')), false);
  }
  console.log('PASS: no-JS content, suppressed loading flash, error/timeout recovery, successful mount and reload');
} finally { await browser.close(); }
