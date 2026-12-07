import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usesExpandedSafariHome } from '../src/utils/homeLayout.ts';

const safari = (version, device = 'iPhone') => `Mozilla/5.0 (${device}; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1`;
test('expanded Home is limited to new iPhone Safari document scrolling', () => {
  assert.equal(usesExpandedSafariHome(safari('26.0'), true), true);
  assert.equal(usesExpandedSafariHome(safari('26.2'), true), true);
  assert.equal(usesExpandedSafariHome(safari('18.6'), true), false);
  assert.equal(usesExpandedSafariHome(safari('26.0'), false), false);
  assert.equal(usesExpandedSafariHome(safari('26.0', 'iPad'), true), false);
  assert.equal(usesExpandedSafariHome(safari('26.0', 'Macintosh'), true), false);
  assert.equal(usesExpandedSafariHome(safari('26.0').replace('Version/26.0', 'CriOS/140.0'), false), false);
});
