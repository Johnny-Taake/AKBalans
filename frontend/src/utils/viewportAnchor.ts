/** Preserve reading position through toolbar resizing and layout zoom. */
export function installViewportAnchor(pages: HTMLElement, scroller: HTMLElement,
  documentScroll: boolean, cancelSnap: () => void) {
  const events = documentScroll ? window : scroller;
  const viewport = window.visualViewport;
  const position = () => documentScroll ? window.scrollY : scroller.scrollTop;
  let width = window.innerWidth, density = devicePixelRatio, scale = viewport?.scale ?? 1;
  const viewportHeight = () => viewport?.height ?? window.innerHeight;
  let height = window.innerHeight, visibleHeight = viewportHeight(), scrollHeight = scroller.clientHeight;
  let anchor: { section: HTMLElement; fraction: number; top: number } | undefined;
  let busy = false, layoutChanged = false, frame = 0, timeout = 0;
  function capture() {
    // A scroll event can arrive after reflow but before resize. Do not replace
    // the pre-zoom anchor with whichever section happens to be there now.
    if (busy || window.innerWidth !== width || devicePixelRatio !== density
      || window.innerHeight !== height || viewportHeight() !== visibleHeight || scroller.clientHeight !== scrollHeight
      || document.body.classList.contains('body-locked')) return;
    const y = position();
    let section = anchor?.section ?? null;
    if (section?.parentElement !== pages || section.offsetTop > y + 1
      || (section.nextElementSibling && (section.nextElementSibling as HTMLElement).offsetTop <= y + 1)) {
      section = pages.lastElementChild as HTMLElement | null;
      while (section && section.offsetTop > y + 1) {
        section = section.previousElementSibling as HTMLElement | null;
      }
    }
    if (!section) return;
    const top = section.offsetTop;
    anchor = { section, top, fraction: Math.max(0, Math.min(1, (y - top) / section.offsetHeight)) };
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
    const heightChanged = window.innerHeight !== height || viewportHeight() !== visibleHeight || scroller.clientHeight !== scrollHeight;
    height = window.innerHeight;visibleHeight = viewportHeight();scrollHeight = scroller.clientHeight;
    if (!reflow && Math.abs(nextScale - scale) < .001) {
      if (!heightChanged || busy) return;
      const editing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      if (document.body.classList.contains('body-locked') || editing || Math.abs(nextScale - 1) > .01) return;
      // Browser bars can reflow Home/Hero above the reader. Add only that
      // layout delta to the CURRENT position, retaining ongoing finger travel.
      // Do this in the resize turn, before paint, with no smooth-scroll lag.
      cancelSnap();
      if (anchor?.section.isConnected) {
        const delta = anchor.section.offsetTop - anchor.top;
        if (Math.abs(delta) > 1) {
          const options: ScrollToOptions = { top: position() + delta, behavior: 'instant' };
          if (documentScroll) window.scrollTo(options); else scroller.scrollTo(options);
        }
      }
      capture();
      return;
    }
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
