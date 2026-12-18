import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installViewportAnchor } from '../src/utils/viewportAnchor.ts';

function setup(documentScroll) {
  const window = new EventTarget();
  Object.assign(window, { innerWidth: 390, innerHeight: 700, scrollY: 1500,
    clearTimeout, setTimeout, visualViewport: Object.assign(new EventTarget(), { height: 700, scale: 1 }) });
  globalThis.window = window;
  globalThis.devicePixelRatio = 3;
  globalThis.document = { body: { classList: { contains: () => false } }, activeElement: null };
  globalThis.cancelAnimationFrame = () => {};
  const scroller = Object.assign(new EventTarget(), { clientHeight: 700, scrollTop: 1500 });
  const writes = [];
  window.scrollTo = ({ top }) => { window.scrollY = top; writes.push(top); };
  scroller.scrollTo = ({ top }) => { scroller.scrollTop = top; writes.push(top); };
  const sections = [
    { offsetTop: 0, offsetHeight: 800, isConnected: true },
    { offsetTop: 800, offsetHeight: 800, isConnected: true },
    { offsetTop: 1600, offsetHeight: 800, isConnected: true },
  ];
  const pages = { children: sections, lastElementChild: sections.at(-1) };
  sections.forEach((section, i) => Object.assign(section, {
    parentElement: pages,
    previousElementSibling: sections[i - 1] ?? null,
    nextElementSibling: sections[i + 1] ?? null,
  }));
  const anchor = installViewportAnchor(pages, scroller, documentScroll, () => {});
  const events = documentScroll ? window : scroller;
  return { window, scroller, sections, writes, events, anchor,
    resize(top, height) {
      sections[1].offsetTop = top;
      sections[2].offsetTop = top + sections[1].offsetHeight;
      window.innerHeight = height; window.visualViewport.height = height; scroller.clientHeight = height;
      // WebKit can dispatch scroll after reflow but before resize.
      events.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      window.visualViewport.dispatchEvent(new Event('resize'));
    },
  };
}

for (const documentScroll of [true, false]) {
  test(`toolbar changes preserve reading position and finger travel (${documentScroll ? 'document' : 'nested'})`, () => {
    const page = setup(documentScroll);
    page.window.scrollY += 25; page.scroller.scrollTop += 25;
    page.resize(900, 800);
    assert.deepEqual(page.writes, [1625]);
    page.resize(800, 700);
    assert.deepEqual(page.writes, [1625, 1525]);
    page.anchor.dispose();
  });
}

test('toolbar resize without a layout shift does not write scroll position', () => {
  const page = setup(true);
  page.resize(800, 800);
  assert.deepEqual(page.writes, []);
  page.anchor.dispose();
});

test('keyboard resizing leaves focused input scrolling to the browser', () => {
  const page = setup(true);
  document.activeElement = { matches: () => true };
  page.resize(900, 400);
  assert.deepEqual(page.writes, []);
  page.anchor.dispose();
});
