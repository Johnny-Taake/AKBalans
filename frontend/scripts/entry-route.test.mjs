import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveEntryRoute, sectionIds } from '../src/utils/entryRoute.ts';

test('every section supports direct and trailing-slash links, plus legacy anchors', () => {
  for (const section of sectionIds) {
    const expected = { section, consultation: false };
    assert.deepEqual(resolveEntryRoute(`/${section}`), expected);
    assert.deepEqual(resolveEntryRoute(`/${section}/`), expected);
    assert.deepEqual(resolveEntryRoute(`/${section}/index.html`), expected);
    assert.deepEqual(resolveEntryRoute('/', `#${section}`), expected);
  }
});

test('consultation opens the form over Hero; explicit paths beat anchors', () => {
  assert.deepEqual(resolveEntryRoute('/consultation/'), { section: 'hero', consultation: true });
  assert.deepEqual(resolveEntryRoute('/contacts', '#about'), { section: 'contacts', consultation: false });
  assert.equal(resolveEntryRoute('/'), undefined);
  assert.equal(resolveEntryRoute('/missing'), undefined);
  assert.equal(resolveEntryRoute('/about/anything'), undefined);
  assert.equal(resolveEntryRoute('/constructor'), undefined);
});

test('production server accepts every entry route and rejects unknown paths', () => {
  const nginx = readFileSync(new URL('../nginx.conf', import.meta.url), 'utf8');
  const patterns = [...nginx.matchAll(/location ~ (\S+) \{/g)].map(match => new RegExp(match[1]));
  const allowed = { test: path => patterns.some(pattern => pattern.test(path)) };
  for (const name of [...sectionIds, 'consultation', 'contact']) {
    assert(allowed.test(`/${name}`));
    assert(allowed.test(`/${name}/`));
  }
  assert(!allowed.test('/missing'));
  assert(!allowed.test('/about/anything'));
  assert(nginx.includes('try_files $uri $uri/ =404;'));
});

test('legacy contact URLs open the contacts section', () => {
  for (const path of ['/contact', '/contact/', '/contact/index.html']) {
    assert.deepEqual(resolveEntryRoute(path), { section: 'contacts', consultation: false });
  }
  assert.deepEqual(resolveEntryRoute('/', '#contact'), { section: 'contacts', consultation: false });
  assert.equal(resolveEntryRoute('/contact/missing'), undefined);
});
