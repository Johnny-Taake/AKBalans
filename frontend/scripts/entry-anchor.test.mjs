import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installEntryAnchor } from '../src/utils/entryAnchor.ts';

function setup() {
  const window = new EventTarget();
  window.scrollY = 1000;
  window.visualViewport = new EventTarget();
  window.scrollTo = ({ top }) => { window.scrollY = top; };
  globalThis.window = window;
  globalThis.document = {
    body: { classList: { contains: () => false } },
    scrollingElement: { scrollHeight: 6000, clientHeight: 800 },
  };
  globalThis.getComputedStyle = () => ({ scrollPaddingTop: '0px' });
  let resize;
  const frames = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = callback => { frames.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  };
  let targetTop = 1000;
  const target = { isConnected: true, getBoundingClientRect: () => ({ top: targetTop - window.scrollY }) };
  let current = true;
  const dispose = installEntryAnchor({ children: [{}, target] }, target, () => current);
  const flush = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); };
  return { window, dispose, flush, resize: () => resize(), move: top => { targetTop = top; }, supersede: () => { current = false; } };
}

test('direct entry stays at Contacts through late FAQ and font layout changes', () => {
  const page = setup();
  page.flush();
  page.move(1750); page.resize(); page.flush();
  assert.equal(page.window.scrollY, 1750);
  page.move(1820); page.resize(); page.flush();
  assert.equal(page.window.scrollY, 1820);
  page.dispose();
});

test('first touch releases entry anchoring even with a correction queued', () => {
  const page = setup();
  page.move(1750); page.resize();
  page.window.dispatchEvent(new Event('touchstart'));
  page.flush();
  assert.equal(page.window.scrollY, 1000);
  page.resize(); page.flush();
  assert.equal(page.window.scrollY, 1000);
});

test('a new navigation request supersedes initial entry anchoring', () => {
  const page = setup();
  page.supersede(); page.move(1750); page.flush();
  assert.equal(page.window.scrollY, 1000);
  page.resize(); page.flush();
  assert.equal(page.window.scrollY, 1000);
});

test('nested scroller keeps a direct entry aligned through late content changes', () => {
  const page = setup();
  const scroller = new EventTarget();
  scroller.scrollTop = 500;
  scroller.scrollHeight = 6000;
  scroller.clientHeight = 800;
  scroller.getBoundingClientRect = () => ({ top: 20 });
  scroller.scrollTo = ({ top }) => { scroller.scrollTop = top; };
  let targetTop = 500;
  const target = { isConnected: true, getBoundingClientRect: () => ({ top: 20 + targetTop - scroller.scrollTop }) };
  page.dispose();
  const dispose = installEntryAnchor({ children: [target] }, target, () => true, scroller);
  page.flush();
  targetTop = 650;
  scroller.dispatchEvent(new Event('scroll'));
  page.flush();
  assert.equal(scroller.scrollTop, 650);
  page.window.dispatchEvent(new Event('pointerdown'));
  targetTop = 800;
  scroller.dispatchEvent(new Event('scroll'));
  page.flush();
  assert.equal(scroller.scrollTop, 650, 'user input releases automatic alignment');
  dispose();
});
