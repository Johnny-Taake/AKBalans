import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sectionIds } from '../src/utils/entryRoute.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  const context = await browser.newContext({ javaScriptEnabled: false });
  await context.route('**/*', route => route.abort());
  const page = await context.newPage();
  for (const route of ['', ...sectionIds, 'contact', 'consultation']) {
    const html = readFileSync(new URL(`../dist/${route ? route + '/' : ''}index.html`, import.meta.url), 'utf8');
    for (const styles of [true, false]) {
      const document = styles ? html : html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '').replace(/<link\b[^>]*>/g, '');
      await page.setContent(document, { waitUntil: 'domcontentloaded' });
      const main = page.locator('.entry-document main');
      assert(await main.isVisible(), route);
      assert((await main.innerText()).length > 60, route);
      assert.equal(await page.locator('#app').evaluate(el => getComputedStyle(el).opacity), '1', route);
      assert.equal(await main.locator('h1').count(), 1, route);
      for (const id of sectionIds) {
        assert(await page.locator(`.entry-document nav a[href="${id === 'home' ? '/' : '/' + id}"]`).first().isVisible(), `${route}: ${id}`);
      }
      if (styles) assert.equal(await page.locator('#site-loader').isVisible(), false, route);
    }
  }
  console.log('PASS: all 11 entry documents are readable without JavaScript, with and without CSS.');
} finally {
  await browser.close();
}
