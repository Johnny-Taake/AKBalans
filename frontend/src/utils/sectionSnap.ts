import { installViewportAnchor } from './viewportAnchor.ts';

function correctionRadius(radius: number, reverse: boolean) {
  return reverse ? radius * .6 : radius;
}

// A single nearest target after scrolling stops; reverse corrections have 60% reach.
// On the side facing another nearby edge, keep a dead zone between captures.
export function nearestSnapEdge(edges: number[], position: number, radius = 48, direction = 0): number | undefined {
  const sorted = [...new Set(edges)].sort((a, b) => a - b);
  const nearest = sorted.reduce<number | undefined>((best, edge) =>
    best === undefined || Math.abs(edge - position) < Math.abs(best - position) ? edge : best, undefined);
  if (nearest === undefined || Math.abs(nearest - position) <= 1) return;
  const index = sorted.indexOf(nearest);
  // Bound the APPROACH side. A close bottom edge must not shrink the capture
  // zone outside a section's top; inside the section both zones stay small.
  const gap = position < nearest
    ? nearest - (sorted[index - 1] ?? -Infinity)
    : (sorted[index + 1] ?? Infinity) - nearest;
  const reach = correctionRadius(Math.min(radius, gap / 4), (nearest - position) * direction < 0);
  if (Math.abs(nearest - position) <= reach) return nearest;
}

export function getSnapEdges(sections: { id: string; top: number; height: number }[],
  viewportHeight: number, maxScroll: number, topPadding = 0, bottomPadding = 0, includeBottom = true, includeDocumentEnd = false) {
  const clamp = (value: number) => Math.max(0, Math.min(maxScroll, value));
  const points = sections.flatMap(section => [
    { key: `${section.id}:start`, top: section.top },
    { key: `${section.id}:end`, top: section.top + section.height },
  ].flatMap(boundary => [
    ...(includeBottom || boundary.top - topPadding <= maxScroll + 1
      ? [{ key: `${boundary.key}@top`, top: clamp(boundary.top - topPadding), alignment: 'top' }] : []),
    ...(includeBottom ? [{ key: `${boundary.key}@bottom`, top: clamp(boundary.top - viewportHeight + bottomPadding), alignment: 'bottom' }] : []),
  ])).sort((a, b) => a.top - b.top);
  if (includeDocumentEnd) {
    points.push({ key: 'document:end@bottom', top: maxScroll, alignment: 'bottom' });
    points.sort((a, b) => a.top - b.top);
  }
  // Adjacent sections share a boundary; clamping and rounding can also produce
  // identical positions. A shared position is always one target/animation.
  return points.reduce<typeof points>((result, point) => {
    const previous = result[result.length - 1];
    if (previous && Math.abs(previous.top - point.top) <= 1) {
      if (point.alignment === 'top') previous.alignment = 'top';
    } else result.push(point);
    return result;
  }, []);
}

export function installSectionSnap(pages: HTMLElement, scroller: HTMLElement, documentScroll: boolean) {
  const scrollEvents: Window | HTMLElement = documentScroll ? window : scroller;
  const position = () => documentScroll ? window.scrollY : scroller.scrollTop;
  let touching = false;
  let armed = false;
  let lastWheel = -Infinity;
  let timer = 0;
  let direction = 0;
  let lastPosition = position();
  let wheelStep: { target: number; direction: number; lastInput: number } | undefined;
  const nativeScrollEnd = 'onscrollend' in scrollEvents;
  const viewport = window.visualViewport;
  function cancel() {
    window.clearTimeout(timer);
    armed = false;
    wheelStep = undefined;
  }
  function begin(event: Event) {
    if (zoom.active()) { cancel(); return; }
    if (event.defaultPrevented) return;
    const wheel = event instanceof WheelEvent;
    const wheelDirection = wheel ? Math.sign(event.deltaY) : 0;
    if (!wheel) wheelStep = undefined;
    const sameWheelGesture = wheel && armed && performance.now() - lastWheel < 220 && wheelDirection === direction;
    if (wheel) lastWheel = performance.now();
    window.clearTimeout(timer);
    touching = event.type === 'touchstart';
    if (document.body.classList.contains('body-locked')
      || (event.target instanceof Element && !pages.contains(event.target))
      || (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent && event.touches.length !== 1)
      || (wheel && (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)))) { cancel(); return; }
    if (sameWheelGesture) return;
    direction = event instanceof WheelEvent ? Math.sign(event.deltaY) : 0;
    lastPosition = position();
    armed = true;
  }
  function scrollTo(top: number) {
    const options: ScrollToOptions = { top,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' };
    if (documentScroll) window.scrollTo(options); else scroller.scrollTo(options);
  }
  function canScrollInside(target: EventTarget | null, travel: number) {
    for (let node = target instanceof Element ? target : null;
      node && node !== pages; node = node.parentElement) {
      if (node instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(node).overflowY)
        && (travel > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 1)) return true;
    }
    return false;
  }
  function stepTallSection(event: WheelEvent) {
    if (zoom.active()) return;
    // Safari's translucent lower toolbar is not an alignment target. Keep
    // document scrolling native and use only upper-edge proximity there.
    if (documentScroll) return;
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey
      || Math.abs(event.deltaY) <= Math.abs(event.deltaX)
      || document.body.classList.contains('body-locked')) return;
    if (event.target instanceof Element && event.target.closest('.ymap-wrap')) return;
    const travel = Math.sign(event.deltaY);
    // Only inspect ancestor styles when we might consume the event.
    const continuing = !!wheelStep;
    if (continuing && canScrollInside(event.target, travel)) return;
    const now = performance.now();
    if (wheelStep) {
      if (travel === wheelStep.direction
        && (now - wheelStep.lastInput < 220
          || (now - wheelStep.lastInput < 1000 && Math.abs(position() - wheelStep.target) > 2))) {
        event.preventDefault();
        wheelStep.lastInput = now;
        return;
      }
      wheelStep = undefined;
    }
    const style = getComputedStyle(scroller);
    const topPadding = parseFloat(style.scrollPaddingTop) || 0;
    const bottomPadding = parseFloat(style.scrollPaddingBottom) || 0;
    const height = scroller.clientHeight;
    const max = scroller.scrollHeight - height;
    const current = position();
    for (const node of pages.children) {
      const section = node as HTMLElement;
      const offset = section.offsetTop;
      const top = Math.max(0, offset - topPadding);
      if (travel > 0 && Math.abs(current - top) > 2) continue;
      const bottom = Math.min(max, offset + section.offsetHeight - height + bottomPadding);
      if (bottom <= top + 2) continue;
      if (travel < 0 && Math.abs(current - bottom) > 2) continue;
      if (!continuing && canScrollInside(event.target, travel)) return;
      event.preventDefault();
      cancel();
      const target = travel > 0 ? bottom : top;
      wheelStep = { target, direction: travel, lastInput: now };
      scrollTo(target);
      return;
    }
  }
  function settle() {
    if (zoom.active()) { cancel(); return; }
    if (!armed || touching) return;
    armed = false;
    if (document.body.classList.contains('body-locked') || (viewport && Math.abs(viewport.scale - 1) > .01)) return;
    const points = readEdges();
    const topRadius = Math.min(96, scroller.clientHeight * .16);
    const target = nearestSnapEdge(points.map(point => point.top), position(), topRadius, direction);
    const destination = points.find(point => point.top === target);
    // The document end always guards against attraction to Contacts' top,
    // even when Safari temporarily reports no toolbar overlap. Do not add
    // bottom correction in the classic, unobscured viewport.
    if (documentScroll && destination?.alignment === 'bottom' && !hasBottomOverlay()) return;
    const radius = destination?.alignment === 'bottom' ? 48 : topRadius;
    const reach = correctionRadius(radius, target !== undefined && (target - position()) * direction < 0);
    if (target !== undefined && destination && Math.abs(target - position()) <= reach) {
      scrollTo(target);
    }
  }
  function hasBottomOverlay() {
    return !!(documentScroll && viewport && Math.abs(viewport.scale - 1) < .01
      && document.documentElement.clientHeight - viewport.offsetTop - viewport.height > 1);
  }
  function readEdges() {
    const style = getComputedStyle(scroller);
    const topPadding = parseFloat(style.scrollPaddingTop) || 0;
    const bottomPadding = parseFloat(style.scrollPaddingBottom) || 0;
    const height = scroller.clientHeight;
    const max = scroller.scrollHeight - height;
    // Keep this boundary present through toolbar resize/scroll transitions.
    // Its presence prevents the nearby upper edge from capturing the bottom.
    const contactsAtEnd = pages.lastElementChild?.id === 'contacts';
    return getSnapEdges([...pages.children].map(node => {
      const section = node as HTMLElement;
      return { id: section.id, top: section.offsetTop, height: section.offsetHeight };
    }), height, max, topPadding, bottomPadding, !documentScroll, documentScroll && contactsAtEnd);
  }
  function schedule() {
    window.clearTimeout(timer);
    // Every momentum/toolbar event postpones snapping. The fallback also works
    // on Safari versions without scrollend, without intercepting native touch.
    // Firefox may expose scrollend but omit it for a wheel sequence. Retain an
    // idle fallback even when the event exists, resetting it on EVERY frame.
    if (armed && !touching) timer = window.setTimeout(settle, nativeScrollEnd ? 300 : 240);
  }
  function scrolled() {
    const current = position();
    if (armed && current !== lastPosition) direction = Math.sign(current - lastPosition);
    lastPosition = current;
    schedule();
  }
  function scrollEnded() {
    window.clearTimeout(timer);
    // A wheel burst can emit several scrollend events. Wait for the burst to
    // finish before animating once, instead of fighting the next wheel tick.
    if (armed && !touching) timer = window.setTimeout(settle, Math.max(60, 200 - (performance.now() - lastWheel)));
  }
  function end() { touching = false; schedule(); }
  const zoom = installViewportAnchor(pages, scroller, documentScroll, cancel);
  window.addEventListener('touchstart', begin, { passive: true });
  window.addEventListener('touchend', end, { passive: true });
  window.addEventListener('touchcancel', cancel, { passive: true });
  window.addEventListener('wheel', begin, { passive: true });
  if (!documentScroll) pages.addEventListener('wheel', stepTallSection, { passive: false });
  scrollEvents.addEventListener('scroll', scrolled, { passive: true });
  scrollEvents.addEventListener('scrollend', scrollEnded);
  window.addEventListener('resize', schedule);
  window.addEventListener('click', cancel);
  window.addEventListener('keydown', cancel);
  viewport?.addEventListener('resize', schedule);
  return () => {
    zoom.dispose();
    cancel();
    window.removeEventListener('touchstart', begin);
    window.removeEventListener('touchend', end);
    window.removeEventListener('touchcancel', cancel);
    window.removeEventListener('wheel', begin);
    if (!documentScroll) pages.removeEventListener('wheel', stepTallSection);
    scrollEvents.removeEventListener('scroll', scrolled);
    scrollEvents.removeEventListener('scrollend', scrollEnded);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('click', cancel);
    window.removeEventListener('keydown', cancel);
    viewport?.removeEventListener('resize', schedule);
  };
}
