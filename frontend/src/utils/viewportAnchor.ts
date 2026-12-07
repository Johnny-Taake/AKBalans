/** Keep the section being read through layout zoom; leave pinch panning native. */
export function installViewportAnchor(pages: HTMLElement, scroller: HTMLElement,
  documentScroll: boolean, cancelSnap: () => void) {
  const events = documentScroll ? window : scroller;
  const viewport = window.visualViewport;
  const position = () => documentScroll ? window.scrollY : scroller.scrollTop;
  let width = window.innerWidth, density = devicePixelRatio, scale = viewport?.scale ?? 1;
  let anchor: { section: HTMLElement; fraction: number } | undefined;
  let busy = false, layoutChanged = false, frame = 0, timeout = 0;
  function capture() {
    // A scroll event can arrive after reflow but before resize. Do not replace
    // the pre-zoom anchor with whichever section happens to be there now.
    if (busy || window.innerWidth !== width || devicePixelRatio !== density
      || document.body.classList.contains('body-locked')) return;
    const y = position();
    const section = [...pages.children].reverse().find(node => (node as HTMLElement).offsetTop <= y + 1) as HTMLElement | undefined;
    if (section) anchor = { section, fraction: Math.max(0, Math.min(1, (y - section.offsetTop) / section.offsetHeight)) };
  }
  function restore() {
    frame = 0;
    if (!layoutChanged || !anchor?.section.isConnected || document.body.classList.contains('body-locked')) return;
    const top = anchor.section.offsetTop + anchor.fraction * anchor.section.offsetHeight;
    if (Math.abs(position() - top) > 1) scroller.scrollTo({ top, behavior: 'instant' });
  }
  function finish() {
    restore();
    busy = false;layoutChanged = false;
    capture();
  }
  function start() {
    if (document.body.classList.contains('body-locked')) return;
    if (!busy) {
      capture();
      // Stop an already-running smooth snap before the browser changes scale.
      scroller.scrollTo({ top: position(), behavior: 'instant' });
    }
    busy = true;cancelSnap();
    window.clearTimeout(timeout);
    timeout = window.setTimeout(finish, 240);
  }
  function resize() {
    const nextScale = viewport?.scale ?? 1;
    const reflow = window.innerWidth !== width || devicePixelRatio !== density;
    if (!reflow && Math.abs(nextScale - scale) < .001) return; // toolbar/keyboard
    if (document.body.classList.contains('body-locked')) {
      width = window.innerWidth;density = devicePixelRatio;scale = nextScale;
      cancelSnap();
      return;
    }
    start();
    layoutChanged ||= reflow;
    width = window.innerWidth;density = devicePixelRatio;scale = nextScale;
    if (!frame) frame = requestAnimationFrame(restore);
  }
  function wheel(event: WheelEvent) { if (event.ctrlKey) start(); }
  function touch(event: TouchEvent) { if (event.touches.length > 1) start(); }
  function key(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '0'].includes(event.key)) start();
  }
  capture();
  events.addEventListener('scroll', capture, { passive: true });
  window.addEventListener('resize', resize);
  viewport?.addEventListener('resize', resize);
  window.addEventListener('wheel', wheel, { passive: true, capture: true });
  window.addEventListener('touchstart', touch, { passive: true, capture: true });
  window.addEventListener('keydown', key, true);
  return {
    active: () => busy || Math.abs((viewport?.scale ?? 1) - 1) > .01,
    dispose() {
      window.clearTimeout(timeout);cancelAnimationFrame(frame);
      events.removeEventListener('scroll', capture);
      window.removeEventListener('resize', resize);
      viewport?.removeEventListener('resize', resize);
      window.removeEventListener('wheel', wheel, true);
      window.removeEventListener('touchstart', touch, true);
      window.removeEventListener('keydown', key, true);
    },
  };
}
