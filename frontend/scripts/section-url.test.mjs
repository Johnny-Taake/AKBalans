import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateSectionUrl, isPlainNavigation, allowsScrollUrlUpdates } from '../src/utils/sectionUrl.ts';

test('only mobile Firefox suppresses passive URL updates', () => {
  assert.equal(allowsScrollUrlUpdates('Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0'), false);
  assert.equal(allowsScrollUrlUpdates('Mozilla/5.0 (iPhone) FxiOS/140.0 Mobile Safari/605.1'), false);
  for (const ua of [
    'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/140.0',
    'Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/605.1',
    'Mozilla/5.0 (Android 15) Chrome/140.0 Mobile Safari/537.36',
  ]) assert.equal(allowsScrollUrlUpdates(ua), true);
});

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
