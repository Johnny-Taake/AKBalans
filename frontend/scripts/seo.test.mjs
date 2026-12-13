import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { seoPages, siteOrigin } from '../src/utils/seo.ts';

const read = path => readFileSync(new URL(`../dist/${path}`, import.meta.url), 'utf8');

test('built sitemap entries have unique metadata and matching canonical before JavaScript', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(urls, Object.values(seoPages).map(page => siteOrigin + page.path));
  const titles = new Set();
  const descriptions = new Set();
  for (const page of Object.values(seoPages)) {
    const file = page.path === '/' ? 'index.html' : `${page.path.slice(1)}/index.html`;
    const html = read(file);
    const url = siteOrigin + page.path;
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.equal((html.match(/name="description"/g) || []).length, 1);
    assert(html.includes(`<title>${page.title}</title>`));
    assert(html.includes(`name="description" content="${page.description}"`));
    assert(html.includes(`rel="canonical" href="${url}"`));
    assert(html.includes(`property="og:url" content="${url}"`));
    assert(html.includes(`property="og:title" content="${page.title}"`));
    assert(html.includes(`property="og:description" content="${page.description}"`));
    assert(!html.includes('noindex'));
    assert.equal(gunzipSync(readFileSync(new URL(`../dist/${file}.gz`, import.meta.url))).toString(), html);
    titles.add(page.title);
    descriptions.add(page.description);
  }
  assert.equal(titles.size, urls.length);
  assert.equal(descriptions.size, urls.length);
});

test('secondary routes stay canonical aliases and verification file is preserved', () => {
  for (const route of ['home', 'advantages', 'hero', 'consultation']) {
    assert(read(`${route}/index.html`).includes('rel="canonical" href="https://akbalans.ru/"'));
  }
  assert(read('robots.txt').includes(`Sitemap: ${siteOrigin}/sitemap.xml`));
  assert.equal(read('yandex_c1052f8de13a6597.html'), readFileSync(new URL('../public/yandex_c1052f8de13a6597.html', import.meta.url), 'utf8'));
});

test('legacy contact document has the same metadata as contacts', () => {
  assert.equal(read('contact/index.html'), read('contacts/index.html'));
});

test('entry HTML contains route-specific readable content and crawlable links without JavaScript', () => {
  const expected = {
    '': 'ПОРЯДОК В ЦИФРАХ', about: 'Уже более 20 лет',
    services: 'Разработка учетной политики', reviews: 'Екатерина Савенко',
    faq: 'Как понять, что лучше', contacts: 'akbalans@mail.ru',
  };
  for (const [route, text] of Object.entries(expected)) {
    const html = read(route ? `${route}/index.html` : 'index.html');
    const body = html.slice(html.indexOf('<div id="app">'));
    assert(body.includes(text), route);
    assert.equal((body.match(/<h1>/g) || []).length, 1, route);
    for (const page of Object.values(seoPages)) assert(body.includes(`href="${page.path}"`));
    assert(!body.includes('<div id="app"></div>'));
  }
  assert(!read('about/index.html').includes('Наше сотрудничество с'));
  assert(!read('reviews/index.html').includes('Разработка учетной политики'));
});
