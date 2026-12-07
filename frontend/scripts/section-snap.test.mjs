import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSnapEdges, nearestSnapEdge } from '../src/utils/sectionSnap.ts';
import { homeChromeOpacity } from '../src/utils/homeChrome.ts';

const edges = getSnapEdges([
  { id: 'first', top: 0, height: 600 },
  { id: 'slightly-taller', top: 600, height: 660 },
  { id: 'last', top: 1260, height: 900 },
], 600, 1560);
const positions = edges.map(edge => edge.top);

test('shared section boundaries and viewport limit produce no duplicate targets', () => {
  assert.deepEqual(positions, [0, 600, 660, 1260, 1560]);
});

test('both sides of a section edge permit a small correction after stopping', () => {
  assert.equal(nearestSnapEdge(positions, 510, 96), 600);
  assert.equal(nearestSnapEdge(positions, 560, 96), 600);
  assert.equal(nearestSnapEdge(positions, 612, 96), 600);
  assert.equal(nearestSnapEdge(positions, 648, 48), 660);
  assert.equal(nearestSnapEdge(positions, 690, 48), 660);
});

test('nearby top and bottom targets leave a neutral region between them', () => {
  for (let position = 616; position <= 644; position++) {
    assert.equal(nearestSnapEdge(positions, position, 96), undefined);
  }
});

test('distant content and an already aligned position never start another animation', () => {
  assert.equal(nearestSnapEdge(positions, 730, 48), undefined);
  assert.equal(nearestSnapEdge(positions, 900, 96), undefined);
  for (const position of positions) assert.equal(nearestSnapEdge(positions, position, 96), undefined);
});

test('a short section contributes both boundaries against both viewport edges', () => {
  const points = getSnapEdges([{ id: 'short', top: 1000, height: 200 }], 600, 2000);
  assert.deepEqual(points.map(point => point.top), [400, 600, 1000, 1200]);
});

test('Safari does not create alignments against the translucent lower toolbar', () => {
  const points = getSnapEdges([
    { id: 'first', top: 0, height: 600 },
    { id: 'tall', top: 600, height: 660 },
    { id: 'last', top: 1260, height: 900 },
  ], 600, 1560, 0, 0, false);
  assert.deepEqual(points.map(point => point.top), [0, 600, 1260]);
  assert(points.every(point => point.alignment === 'top'));
  assert.equal(nearestSnapEdge(points.map(point => point.top), 650, 48), undefined);
});

test('Home chrome is solid at rest, fades continuously, and clears away from Home', () => {
  for (const y of [-100, 0]) assert.deepEqual(homeChromeOpacity(y), { top: 1, bottom: 0 });
  assert(homeChromeOpacity(12).top < 1);
  assert.deepEqual(homeChromeOpacity(56), { top: .5, bottom: 0 });
  for (const y of [112, 1000]) assert.deepEqual(homeChromeOpacity(y), { top: 0, bottom: 0 });
  let previous = 1;
  for (let y = 0; y <= 256; y++) {
    const { top, bottom } = homeChromeOpacity(y);
    assert(top <= previous && previous - top < .02, `no jump at ${y}`);
    assert.equal(bottom, 0);
    previous = top;
  }
  // A return traverses the same curve, with no direction-based snap to solid.
  assert(homeChromeOpacity(90).top < homeChromeOpacity(80).top);
  assert(homeChromeOpacity(90).top > 0);
});

test('the upper layer clears before the measured logo clearance is exhausted', () => {
  for (const clearance of [1, 16, 28, 48, 112]) {
    assert.equal(homeChromeOpacity(clearance, clearance).top, 0);
    assert.equal(homeChromeOpacity(clearance / 2, clearance).top, .5);
    assert.equal(homeChromeOpacity(0, clearance).top, 1);
  }
});


test('overlaid Safari toolbar permits only the final document bottom in addition to top edges', () => {
  const sections = [{ id: 'home', top: 0, height: 800 }, { id: 'contacts', top: 800, height: 840 }];
  const normal = getSnapEdges(sections, 800, 840, 0, 0, false);
  const overlay = getSnapEdges(sections, 800, 840, 0, 0, false, true);
  assert(!normal.some(p => p.alignment === 'bottom'));
  assert.deepEqual(overlay.filter(p => p.alignment === 'bottom').map(p => p.top), [840]);
  assert.equal(nearestSnapEdge(overlay.map(p => p.top), 840, 96), undefined);
  assert.equal(nearestSnapEdge(overlay.map(p => p.top), 834, 96), 840);
  assert.equal(nearestSnapEdge(overlay.map(p => p.top), 820, 96), undefined);
});


test('Safari Contacts end remains protected when toolbar overlap disappears', () => {
  for (const extra of [12, 40, 80]) {
    const sections = [{ id: 'home', top: 0, height: 800 }, { id: 'contacts', top: 800, height: 800 + extra }];
    const max = 800 + extra;
    const points = getSnapEdges(sections, 800, max, 0, 0, false, true).map(p => p.top);
    assert.equal(nearestSnapEdge(points, max, 96), undefined);
    assert.equal(nearestSnapEdge(points, max + 5, 96), max);
    assert.equal(nearestSnapEdge(points, max - 2, 96), max);
    assert.equal(nearestSnapEdge(points, 798, 96), 800);
  }
});
