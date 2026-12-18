import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5189';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
try {
  for (const path of ['/', '/contact', '/contacts']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.addInitScript(() => {
      window.addEventListener('site-ready', () => {
        const full = document.querySelector('#home .recorded-top__full');
        const preview = document.querySelector('#home .recorded-top__preview');
        const backdrop = document.querySelector('#home .progressive-background__full');
        window.entryReveal = full ? {
          full: getComputedStyle(full).opacity,
          preview: getComputedStyle(preview).opacity,
          backdrop: getComputedStyle(backdrop).opacity,
        } : null;
      });
    });
    const held = [];
    const requests = [];
    await page.route('**/*', route => {
      const url = route.request().url(); requests.push(url);
      if (path === '/' && /\/top-[^/]+\.webp$/.test(url)) { held.push(route); return; }
      if (url.includes('api-maps.yandex.ru')) {
        if (path === '/') return route.abort();
        held.push(route); return;
      }
      if (url.endsWith('/test-map-tile.gif')) { held.push(route); return; }
      return url.startsWith(site) ? route.continue() : route.abort();
    });
    await page.goto(site + path, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.querySelector('.screen > *'));
    for (let i = 0; i < 60 && !held.length; i++) await pause(50);
    assert(held.length, `entry resource must start: ${path}`);
    await pause(path === '/' ? 8500 : 300);
    assert.equal(await page.locator('#app').getAttribute('data-ready'), null, `loader must wait for entry: ${path}`);
    if (path === '/') {
      assert.equal(held.length, 1);
      assert.match(held[0].request().url(), /\/top-still-/);
      await held.shift().continue();
    }
    else {
      assert(!requests.some(url => /\/top-[^/]+\.webp$/.test(url)), 'Contacts must not wait for or fetch Home animation');
      await held.shift().fulfill({ contentType: 'text/javascript', body: `window.ymaps = {
        ready: callback => callback(),
        Map: class { constructor(el) { const img = document.createElement('img'); img.src = '/test-map-tile.gif'; el.append(img); }
          geoObjects = { add() {} }; behaviors = { enable() {}, disable() {} }; container = { fitToViewport() {} }; destroy() {} },
        Placemark: class {}
      };` });
      for (let i = 0; i < 60 && !held.length; i++) await pause(50);
      assert(held.length, 'map tiles should load');
      await pause(200);
      assert.equal(await page.locator('#app').getAttribute('data-ready'), null, 'entry loader waits for map image');
      await held.shift().fulfill({ contentType: 'image/gif', body: pixel });
    }
    await page.locator('#app[data-ready="true"]').waitFor({ timeout: 5000 });
    if (path === '/') {
      for (let i = 0; i < 60 && !held.length; i++) await pause(50);
      assert.match(held[0]?.request().url() ?? '', /\/top-(?!still-)[^/]+\.webp$/, 'animation loads after reveal');
      await held.shift().continue();
      assert.deepEqual(await page.evaluate(() => window.entryReveal),
        { full: '1', preview: '0', backdrop: '1' }, 'entry must be sharp on the very first revealed frame');
    }
    const id = path === '/' ? 'home' : 'contacts';
    assert(Math.abs(await page.locator('#' + id).evaluate(el => el.getBoundingClientRect().top)) < 2);
    console.log('PASS entry waits for its own media', path);
    await page.close();
  }
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const held = [];
    let hold = true;
    await page.route('**/*', route => {
      const url = route.request().url();
      if (!url.startsWith(site)) return route.abort();
      if (hold && /\/assets\/(?:texture-|background-texture-|logo_texture-|logo-recess-plate-).*\.webp$/.test(url)) { held.push(route); return; }
      return route.continue();
    });
    await page.goto(site + '/services', { waitUntil: 'domcontentloaded' });
    await page.locator('#app[data-ready="true"]').waitFor();
    await page.locator('#about .about').waitFor({ state: 'attached' });
    await page.evaluate(() => document.querySelector('#about').scrollIntoView({ behavior: 'instant' }));
    await page.waitForFunction(() => document.querySelector('#about .progressive-background'));
    const before = await page.locator('#about').boundingBox();
    const background = page.locator('#about .progressive-background');
    assert.match(await background.evaluate(el => getComputedStyle(el).backgroundImage), /data:image\/webp/);
    assert.equal(await background.locator('.is-ready').count(), 0);
    hold = false;
    await Promise.all(held.map(route => route.continue()));
    await background.locator('.is-ready').waitFor();
    const after = await page.locator('#about').boundingBox();
    assert.equal(after.height, before.height, 'decoding media must not change section height');
    assert.equal(after.width, before.width, 'decoding media must not change section width');
    console.log('PASS preview to full media preserves layout', width);
    await page.close();
  }
} finally { await browser.close(); }
