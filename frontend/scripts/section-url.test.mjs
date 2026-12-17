import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateSectionUrl, isPlainNavigation } from '../src/utils/sectionUrl.ts';

test('URL, canonical and metadata move together; query parameters survive; repeated scroll does not add history', () => {
  const calls = [], attributes = new Map();
  globalThis.location = { pathname: '/about', search: '?utm_source=test', hash: '' };
  globalThis.document = { title: '', querySelector: selector => ({ setAttribute: (name, value) => attributes.set(selector + ':' + name, value) }) };
  globalThis.history = { state: { retained: true }, pushState: change('push'), replaceState: change('replace') };
  function change(mode) { return (state, _, url) => {
    calls.push({ mode, state, url });
    const parsed = new URL(url, 'https://akbalans.ru');
    Object.assign(location, { pathname: parsed.pathname, search: parsed.search, hash: parsed.hash });
  }; }
  updateSectionUrl('reviews', 'push');
  assert.equal(calls[0].url, '/reviews?utm_source=test');
  assert.deepEqual(calls[0].state, { retained: true });
  assert.equal(attributes.get('link[rel="canonical"]:href'), 'https://akbalans.ru/reviews');
  assert.match(document.title, /Отзывы/);
  updateSectionUrl('reviews'); assert.equal(calls.length, 1);
  updateSectionUrl('services'); assert.equal(calls.at(-1).mode, 'replace');
  updateSectionUrl('home'); assert.equal(calls.at(-1).url, '/?utm_source=test');
});

test('modified clicks retain native browser navigation', () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  assert(isPlainNavigation(plain));
  for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) assert(!isPlainNavigation({ ...plain, [key]: true }));
  assert(!isPlainNavigation({ ...plain, button: 1 }));
});

test('Metrika counts section changes once, including browser history navigation', () => {
  const hits = [];
  globalThis.window = { ym: (...args) => hits.push(args) };
  globalThis.document = { title: '', querySelector: () => null };
  function visit(id) {
    globalThis.location = new URL('/' + id, 'https://akbalans.ru');
    updateSectionUrl(id);
  }
  visit('about');
  visit('about');
  assert.equal(hits.length, 0);
  visit('reviews');
  visit('reviews');
  assert.deepEqual(hits, [[115166242, 'hit', location.href, {
    title: document.title, referer: 'https://akbalans.ru/about',
  }]]);
  visit('about');
  assert.equal(hits.length, 2);
  assert.equal(hits[1][3].referer, 'https://akbalans.ru/reviews');
  delete globalThis.window;
});
