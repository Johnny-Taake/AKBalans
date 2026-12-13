/** Hold a direct entry at its section while lazy content/fonts reflow above it.
 * Release on the first user action; never pull the reader back afterwards. */
export function installEntryAnchor(pages: HTMLElement, target: HTMLElement,
  isCurrent: () => boolean, nestedScroller?: HTMLElement) {
  let stopped = false;
  let frame = 0;
  const inputEvents = ['touchstart', 'pointerdown', 'wheel', 'keydown'];
  const viewport = window.visualViewport;
  function align() {
    frame = 0;
    if (stopped) return;
    if (!isCurrent() || document.body.classList.contains('body-locked')) {
      dispose();
      return;
    }
    const scroller = nestedScroller ?? document.scrollingElement as HTMLElement | null;
    if (!scroller || !target.isConnected) return;
    const padding = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
    const currentTop = nestedScroller ? nestedScroller.scrollTop : window.scrollY;
    const viewportTop = nestedScroller?.getBoundingClientRect().top ?? 0;
    const top = Math.max(0, Math.min(target.getBoundingClientRect().top - viewportTop + currentTop - padding,
      scroller.scrollHeight - scroller.clientHeight));
    if (Math.abs(currentTop - top) > 1) (nestedScroller ?? window).scrollTo({ top, behavior: 'instant' });
  }
  function schedule() {
    if (!stopped && !frame) frame = requestAnimationFrame(align);
  }
  const observer = new ResizeObserver(schedule);
  // Observe each section: one can grow while another shrinks by the same amount.
  for (const section of pages.children) observer.observe(section);
  window.addEventListener('resize', schedule);
  (nestedScroller ?? window).addEventListener('scroll', schedule, { passive: true });
  viewport?.addEventListener('resize', schedule);
  for (const event of inputEvents) window.addEventListener(event, dispose, { capture: true, passive: true });
  function dispose() {
    stopped = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('resize', schedule);
    (nestedScroller ?? window).removeEventListener('scroll', schedule);
    viewport?.removeEventListener('resize', schedule);
    for (const event of inputEvents) window.removeEventListener(event, dispose, true);
  }
  schedule();
  return dispose;
}
