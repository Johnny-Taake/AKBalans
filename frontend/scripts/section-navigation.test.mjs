import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigateToSection, setSectionPreparation, getSectionNavigationState } from '../src/utils/sectionNavigation.ts';

test('cold navigation waits for mounting and layout before teleporting', async () => {
  const frames = [];
  const jumps = [];
  globalThis.requestAnimationFrame = callback => frames.push(callback);
  globalThis.document = { getElementById: id => ({ scrollIntoView: options => jumps.push({ id, ...options }) }) };
  let mounted;
  setSectionPreparation(() => new Promise(resolve => { mounted = resolve; }));
  const navigation = navigateToSection('home');
  assert.equal(getSectionNavigationState().active, true);
  assert.deepEqual(jumps, []);
  mounted('instant');
  await Promise.resolve();
  assert.deepEqual(jumps, []);
  frames.shift()();
  await Promise.resolve();
  assert.deepEqual(jumps, [{ id: 'home', behavior: 'instant', block: 'start' }]);
  assert.equal(getSectionNavigationState().active, true);
  frames.shift()();
  await navigation;
  assert.equal(getSectionNavigationState().active, false);
});

test('a slow old destination cannot override the latest menu request', async () => {
  const jumps = [];
  globalThis.requestAnimationFrame = callback => queueMicrotask(callback);
  globalThis.document = { getElementById: id => ({ scrollIntoView: () => jumps.push(id) }) };
  let finishOld;
  setSectionPreparation(id => id === 'home'
    ? new Promise(resolve => { finishOld = resolve; }) : Promise.resolve('instant'));
  const old = navigateToSection('home');
  const revision = getSectionNavigationState().request;
  await navigateToSection('about');
  finishOld('instant');
  await old;
  assert.deepEqual(jumps, ['about']);
  assert.notEqual(getSectionNavigationState().request, revision);
  assert.equal(getSectionNavigationState().active, false);
});

test('a failed module load releases navigation protection for a retry', async () => {
  setSectionPreparation(async () => { throw new Error('download failed'); });
  await assert.rejects(navigateToSection('about'), /download failed/);
  assert.equal(getSectionNavigationState().active, false);
});
