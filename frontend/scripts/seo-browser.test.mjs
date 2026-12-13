import assert from 'node:assert/strict';
const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engine = process.env.TEST_BROWSER || 'chromium';
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5190';
const browser = await playwright[engine].launch({ headless: true, ...(engine === 'chromium' ? { executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] } : {}), timeout: 30000 });
const paths = ['/', '/about', '/services', '/reviews', '/faq', '/contacts'];
try {
  const staticContext = await browser.newContext({ javaScriptEnabled: false });
  await staticContext.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.abort());
  const page = await staticContext.newPage();
  for (const path of paths) {
    const response = await page.goto(site + path);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://akbalans.ru' + path);
    assert(await page.locator('main').innerText());
    assert.equal(await page.locator('.entry-document main h1').count(), 1);
    assert(await page.getByRole('link', { name: 'Услуги', exact: true }).first().isVisible());
    assert.equal(await page.locator('#site-loader').isVisible(), false);
  }
  for (const [from, to] of [['/about/', '/about'], ['/reviews/index.html', '/reviews'], ['/home', '/'], ['/contact', '/contacts'], ['/index.html', '/']]) {
    const response = await page.request.get(site + from + '?utm_source=test', { maxRedirects: 0 });
    assert.equal(response.status(), 301, from);
    assert(response.headers().location.startsWith('/'), 'redirect must not expose upstream scheme/port');
    assert.equal(new URL(response.headers().location, site).pathname, to);
    assert.equal(new URL(response.headers().location, site).search, '?utm_source=test');
  }
  assert.equal((await page.request.get(site + '/missing-page')).status(), 404);
  console.log('PASS: static HTML, links, canonical, 301 normalization and 404');
  await staticContext.close();
  for (const documentScroll of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
      ...(documentScroll ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {}) });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.abort());
    for (const path of paths) {
      await page.goto(site + path);
      await page.locator('#app[data-ready="true"]').waitFor({ timeout: 15000 });
      await page.waitForTimeout(400);
      assert.equal(new URL(page.url()).pathname, path, 'direct entry must keep its address');
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://akbalans.ru' + path);
      const id = path.slice(1) || 'home';
      const entryTop = await page.locator('#' + id).evaluate(el => el.getBoundingClientRect().top);
      assert(Math.abs(entryTop) < 3, `${id} entry displaced ${entryTop}px; documentScroll=${documentScroll}`);
    }
    await page.goto(site + '/about?utm_source=test');
    await page.locator('#app[data-ready="true"]').waitFor({ timeout: 15000 });
    await page.waitForTimeout(1000);
    assert.equal(new URL(page.url()).pathname, '/about');
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://akbalans.ru/about');
    await page.getByRole('button', { name: 'Открыть меню', exact: true }).click();
    const link = page.getByRole('link', { name: 'Отзывы', exact: true });
    assert.equal(await link.getAttribute('href'), '/reviews');
    await link.click();
    await page.waitForURL('**/reviews?utm_source=test');
    await page.waitForFunction(() => Math.abs(document.getElementById('reviews').getBoundingClientRect().top) < 3);
    await page.waitForTimeout(350);
    await page.goBack();
    await page.waitForURL('**/about?utm_source=test');
    await page.waitForFunction(() => Math.abs(document.getElementById('about').getBoundingClientRect().top) < 3);
    await page.goForward();
    await page.waitForURL('**/reviews?utm_source=test');
    await page.waitForFunction(() => Math.abs(document.getElementById('reviews').getBoundingClientRect().top) < 3);
    // Native scrolling changes the URL without adding history entries.
    const before = await page.evaluate(() => history.length);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('wheel'));
      document.getElementById('services').scrollIntoView({ behavior: 'instant' });
    });
    await page.waitForURL('**/services?utm_source=test');
    assert.equal(await page.evaluate(() => history.length), before);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://akbalans.ru/services');
    await page.getByRole('button', { name: 'Открыть описание услуги: БУХГАЛТЕРСКОЕ ОБСЛУЖИВАНИЕ', exact: true }).click();
    assert(await page.getByRole('dialog', { name: 'БУХГАЛТЕРСКОЕ ОБСЛУЖИВАНИЕ', exact: true }).isVisible());
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#app[data-ready="true"]').waitFor({ timeout: 15000 });
    assert.equal(new URL(page.url()).pathname, '/services');
    assert.deepEqual(errors, []);
    console.log('PASS: direct entry, menu, Back/Forward, scrolling, metadata, service dialog, reload;', documentScroll ? 'document scroll' : 'nested scroll');
    await context.close();
  }
} finally { await browser.close(); }
