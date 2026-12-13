import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { waitForStylesheet, withTimeout } from '../src/utils/loading.ts';

class Link extends EventTarget { sheet = null; media = 'print'; }
test('cached CSS is applied even if its load event was missed', async () => {
  const link = new Link(); link.sheet = { cssRules: [{}] };
  await waitForStylesheet(link, 20);
  assert.equal(link.media, 'all');
});
test('CSS load succeeds; errors and stalled downloads reject', async () => {
  const link = new Link();
  const ready = waitForStylesheet(link, 100);
  link.dispatchEvent(new Event('load')); await ready;
  assert.equal(link.media, 'all');
  const failed = new Link(); const error = waitForStylesheet(failed, 100);
  failed.dispatchEvent(new Event('error'));
  await assert.rejects(error, /unavailable/);
  await assert.rejects(waitForStylesheet(new Link(), 5), /timed out/);
  const inaccessible = new Link();
  inaccessible.sheet = { get cssRules() { throw new Error('Cannot access rules'); } };
  await assert.rejects(waitForStylesheet(inaccessible, 100), /unavailable/);
});
test('visual resource deadline bounds a stalled request and preserves failures', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 5), /timed out/);
  assert.equal(await withTimeout(Promise.resolve('ready'), 100), 'ready');
  await assert.rejects(withTimeout(Promise.reject(new Error('network')), 100), /network/);
});
test('inline recovery works without downloading any application JavaScript', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  const window = new EventTarget();
  const retry = new EventTarget(); retry.hidden = true;
  const caption = { textContent: 'loading' };
  const loader = new EventTarget(); loader.isConnected = true;
  loader.querySelector = selector => selector.includes('retry') ? retry : caption;
  let deadline, cleared = false, reloads = 0;
  vm.runInNewContext(script, {
    window, document: { getElementById: () => loader, querySelector: () => null },
    location: { reload: () => reloads++ },
    setTimeout: callback => { deadline = callback; return 1; },
    clearTimeout: () => { cleared = true; },
  });
  deadline();
  assert.equal(retry.hidden, false);
  assert.match(caption.textContent, /Не удалось/);
  retry.dispatchEvent(new Event('click')); assert.equal(reloads, 1);
  window.dispatchEvent(new Event('site-ready')); assert.equal(cleared, true);
});
