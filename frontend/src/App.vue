<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowReactive, markRaw, nextTick, type Component } from "vue";
import { ABOUT } from "@/assets/data/content";
import { navigateToSection, setSectionPreparation, getSectionNavigationState, setSectionCommit } from "@/utils/sectionNavigation";
import GlassNav from "@/components/nav/GlassNav.vue";
import FloatingBurger from "@/components/nav/FloatingBurger.vue";
import { pageScrolling, getPageScroller, getPageObserverRoot, getPagePreloadMargin, usesDocumentScroll } from "@/utils/pageScroll";
import { installSectionSnap } from "@/utils/sectionSnap";
import { resolveEntryRoute, sectionIds } from "@/utils/entryRoute";

import { prepareSectionAssets } from "@/utils/sectionAssets";
import { withTimeout, waitForPageFonts } from "@/utils/loading";
import { installEntryAnchor } from "@/utils/entryAnchor";

import { updateSectionUrl } from "@/utils/sectionUrl";

const pages = ref<HTMLElement | null>(null);
const entryRoute = resolveEntryRoute(location.pathname, location.hash) || { section: 'home', consultation: false };
const scrollStorageKey = 'ak-balans:scroll:/';
const openConsultation = ref(false);

let booting = true;
let disposed = false;
let observer: IntersectionObserver | undefined;
let contactsObserver: IntersectionObserver | undefined;
let preloadResizeFrame = 0;
let disposeSectionSnap: (() => void) | undefined;
let disposeEntryAnchor: (() => void) | undefined;
const loaded = shallowReactive<Record<string, Component>>({});
const pending = new Map<string, Promise<void>>();
let anchorRestorePending = false;
const loaders: Record<string, () => Promise<{ default: Component }>> = {
  home: () => import('./pages/home/Home.vue'),
  about: () => import('./pages/about/About.vue'),
  services: () => import('./pages/services/Services.vue'),
  advantages: () => import('./pages/advantages/Advantages.vue'),
  reviews: () => import('./pages/reviews/Reviews.vue'),
  hero: () => import('./pages/hero/Hero.vue'),
  faq: () => import('./pages/faq/FAQ.vue'),
  contacts: () => import('./pages/contacts/Contacts.vue'),
};
type SavedPosition = { id: string; offset: number; heights: Record<string, number> };
let saved: SavedPosition | undefined;
try {
  const value = JSON.parse(sessionStorage.getItem(scrollStorageKey) || 'null');
  if (value && typeof value.id === 'string' && loaders[value.id]
      && Number.isFinite(value.offset) && value.heights && typeof value.heights === 'object') saved = value;
} catch { /* Storage is optional. */ }
// Explicit entry links always take priority over a previous reading position.
if (saved?.id !== entryRoute.section || location.hash) saved = undefined;
const initialId = entryRoute.section;
let savePositionTimer = 0;
let visibleUrlSection: string | undefined;
function onDocumentScroll() {
  if (booting) return;
  pageScrolling.value = true;
  window.clearTimeout(savePositionTimer);
  savePositionTimer = window.setTimeout(() => {
    pageScrolling.value = false;
    syncVisibleUrl();
    saveScrollPosition();
  }, 180);
}
let restoringHistory = false;
let historyRestoreRevision = 0;
let navigationTarget: string | undefined;
let lastVisibleSection: Element | undefined;
function syncVisibleUrl() {
  if (booting || restoringHistory || getSectionNavigationState().active || document.body.classList.contains('body-locked')) return;
  const scroller = getPageScroller();
  if (!scroller || !pages.value) return;
  const top = usesDocumentScroll ? 0 : scroller.getBoundingClientRect().top;
  const line = top + scroller.clientHeight * 0.35;
  // Recheck live bounds so lazy loading and resizing cannot stale the result.
  const containsLine = (el: Element) => {
    const rect = el.getBoundingClientRect();
    return rect.top <= line && rect.bottom > line;
  };
  let section = lastVisibleSection;
  if (section?.parentElement !== pages.value || !containsLine(section)) {
    section = [...pages.value.children].find(containsLine);
    lastVisibleSection = section;
  }
  if (!section || !loaded[section.id]) return;
  // A smooth jump passes intermediate sections. Keep its destination URL.
  if (navigationTarget && section.id !== navigationTarget) return;
  navigationTarget = undefined;
  if (visibleUrlSection === section.id) return;
  visibleUrlSection = section.id;
  updateSectionUrl(section.id);
}
async function restoreHistory() {
  const revision = ++historyRestoreRevision;
  const route = resolveEntryRoute(location.pathname, location.hash) || { section: 'home', consultation: false };
  restoringHistory = true;
  navigationTarget = route.section;
  try {
    const navigation = navigateToSection(route.section, 'instant', false);
    const request = getSectionNavigationState().request;
    await navigation;
    if (request !== getSectionNavigationState().request) return;
    updateSectionUrl(route.section);
    visibleUrlSection = route.section;
    openConsultation.value = route.consultation;
  } catch (error) { console.warn('History navigation failed', error); }
  finally { if (revision === historyRestoreRevision) { restoringHistory = false; navigationTarget = undefined; } }
}
function releaseNavigationTarget() { navigationTarget = undefined; }
setSectionCommit(id => { navigationTarget = id; visibleUrlSection = id; updateSectionUrl(id, 'push'); });

function currentSection() {
  const container = pages.value;
  if (!container) return undefined;
  const scrollTop = getPageScroller()?.scrollTop ?? 0;
  return [...container.children].reverse().find(el => (el as HTMLElement).offsetTop <= scrollTop + 1) as HTMLElement | undefined;
}
function saveScrollPosition() {
  if (booting || !pages.value || (usesDocumentScroll && document.body.classList.contains('body-locked'))) return;
  const current = currentSection();
  if (!current) return;
  const heights = Object.fromEntries([...pages.value.children].map(el => [el.id, el.getBoundingClientRect().height]));
  try { sessionStorage.setItem(scrollStorageKey, JSON.stringify({ id: current.id, offset: (getPageScroller()?.scrollTop ?? 0) - current.offsetTop, heights })); }
  catch { /* Storage is optional. */ }
}
async function loadSection(id: string): Promise<void> {
  if (pending.has(id)) return pending.get(id)!;
  if (loaded[id] || !loaders[id] || disposed) return;
  const task = (async () => {
    const module = await loaders[id]!();
    if (disposed) return;
    const navigation = getSectionNavigationState();
    // Fixed-body menus report a temporary document position of zero. Never
    // preserve that position, or an anchor superseded by explicit navigation.
    const anchor = !navigation.active && !document.body.classList.contains('body-locked')
      ? currentSection() : undefined;
    const scroller = getPageScroller();
    const anchorTop = anchor?.offsetTop ?? 0;
    // Multiple imports can render in the same Vue batch. Applying the same
    // layout delta for each import would multiply it and throw Safari ahead.
    const restoreAnchor = !anchorRestorePending;
    if (restoreAnchor) anchorRestorePending = true;
    loaded[id] = markRaw(module.default);
    await nextTick();
    if (restoreAnchor) anchorRestorePending = false;
    // Keep the viewed section still when a placeholder above it gains content.
    if (!booting && anchor && scroller
      && !getSectionNavigationState().active
      && navigation.request === getSectionNavigationState().request
      && restoreAnchor
      && !(usesDocumentScroll && document.body.classList.contains('body-locked'))) {
      // Preserve any wheel or touch travel since the import started.
      const restored = scroller.scrollTop + anchor.offsetTop - anchorTop;
      // Setting even the same scrollTop would cancel an ongoing smooth menu jump.
      if (Math.abs(scroller.scrollTop - restored) > 1) scroller.scrollTop = restored;
    }
  })();
  pending.set(id, task);
  try { await task; } finally { pending.delete(id); }
}
async function prepareNavigation(id: string): Promise<ScrollBehavior | void> {
  // Capture before awaiting: a module can mount while the menu closes. On
  // mobile, even sections below the target can resize the document viewport
  // and interrupt a smooth jump while the initial page is still assembling.
  const cold = pending.size > 0 || sections.some(section => !loaded[section]);
  await loadSection(id);
  await nextTick();
  void prepareSectionAssets(id);
  // A populated loaded[] entry does not yet mean its Vue mount has finished.
  // Never wait for unrelated downloads, but avoid animation until all settle.
  if (cold || pending.size > 0 || sections.some(section => !loaded[section])) return 'instant';
}

async function warmWater() {
  try {
    await loadSection('hero');
    if (!disposed) await prepareSectionAssets('hero');
  } catch (error) { console.warn(error); }
}

async function preloadNeighbors(id: string) {
  const index = sections.indexOf(id);
  const neighbors = [sections[index + 1], sections[index + 2], sections[index - 1]];
  // A failed background prefetch must not block navigation to a ready section.
  await Promise.all(neighbors.filter((neighbor): neighbor is string => !!neighbor)
    .map(async neighbor => {
      try {
        await loadSection(neighbor);
        await nextTick();
        if (!disposed) await prepareSectionAssets(neighbor);
      } catch (error) { console.warn(error); }
    }));
}
function observeUpcomingSections() {
  preloadResizeFrame = 0;
  if (disposed || booting || !pages.value) return;
  observer?.disconnect();
  contactsObserver?.disconnect();
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        void loadSection(entry.target.id).then(() => observer?.unobserve(entry.target)).catch(console.warn);
      }
    }
  }, { root: getPageObserverRoot(), rootMargin: getPagePreloadMargin() });
  pages.value.querySelectorAll(':scope > section').forEach(el => {
    if (!loaded[el.id]) observer!.observe(el);
  });
  // Maps need both the API and tile requests. Mount Contacts earlier, with
  // its real dimensions, so the map can render before entering the viewport.
  const contacts = pages.value.querySelector<HTMLElement>('#contacts');
  if (contacts && !loaded.contacts) {
    const height = usesDocumentScroll ? window.innerHeight : (getPageScroller()?.clientHeight || window.innerHeight);
    const ahead = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ? 2 : 4;
    contactsObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        void loadSection('contacts').then(() => contactsObserver?.disconnect()).catch(console.warn);
      }
    }, { root: getPageObserverRoot(), rootMargin: `${height}px 0px ${height * ahead}px 0px` });
    contactsObserver.observe(contacts);
  }

}
function resizePreloadArea() {
  if (!preloadResizeFrame) preloadResizeFrame = requestAnimationFrame(observeUpcomingSections);
}
setSectionPreparation(prepareNavigation);
function placeholderStyle(id: string) {
  if (loaded[id]) return undefined;
  const height = saved?.heights[id];
  const minimum = 'var(--screen-min-height, 100svh)';
  return { minHeight: typeof height === 'number' && height > 0 ? `max(${height}px, ${minimum})` : minimum };
}
async function waitForVisibleContent(element: HTMLElement) {
  const events = new AbortController();
  const ready = (async () => {
    // The entry section still loads completely behind the loading screen.
    // Nearby sections use previews; cached images decode without a new transfer.
    await Promise.all([prepareSectionAssets(element.id), waitForPageFonts(element)]);
    await nextTick();
    const assets: Promise<unknown>[] = [];
    for (const node of [element, ...element.querySelectorAll<HTMLElement>('*')]) {
      if (node instanceof HTMLImageElement) {
        node.loading = 'eager';
        assets.push(node.decode().catch(() => {}));
      }
      for (const match of getComputedStyle(node).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        const image = new Image(); image.src = match[1]!;
        assets.push(image.decode().catch(() => {}));
      }
    }
    const scene = element.querySelector<HTMLElement>('.scene-background');
    if (scene && !scene.dataset.settled && !events.signal.aborted) assets.push(new Promise<void>(resolve => {
      scene.addEventListener('scene-settled', () => resolve(), { once: true, signal: events.signal });
      events.signal.addEventListener('abort', () => resolve(), { once: true });
    }));
    await Promise.allSettled(assets);
  })();
  // A slow entry must stay behind the loader. On failure the existing retry
  // screen handles recovery instead of exposing unfinished entry media.
  try { await withTimeout(ready, 20000); }
  finally { events.abort(); }
}
async function finishLoadingScreen() {
  const loader = document.getElementById('site-loader');
  if (!loader) return;
  // A fast visit never shows the loader. Once visible, allow a brief readable beat.
  if (loader.dataset.visibleSince) {
    const shownAt = Number(loader.dataset.visibleSince) || performance.now();
    const remaining = Math.max(0, 650 - (performance.now() - shownAt));
    if (remaining) await new Promise(resolve => setTimeout(resolve, remaining));
  }
  // Decode completion precedes Vue's DOM update and the browser's paint.
  // Commit the sharp entry layers while the application is still hidden.
  await nextTick();
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  document.getElementById('app')?.setAttribute('data-ready', 'true');
  loader.remove();
  window.dispatchEvent(new Event('site-ready'));
}

const sections: readonly string[] = sectionIds;

const scrollToSection = (direction: "next" | "prev") => {
  const container = getPageScroller();
  if (!container) return;
  const currentScroll = container.scrollTop;
  const sectionElements = sections
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  let currentIndex = 0;
  for (let i = 0; i < sectionElements.length; i++) {
    const el = sectionElements[i];
    if (el && el.offsetTop <= currentScroll + 100) {
      currentIndex = i;
    }
  }

  const currentSection = sectionElements[currentIndex];
  const threshold = 50;

  if (direction === "prev" && currentSection) {
    const distanceFromTop = currentScroll - currentSection.offsetTop;
    if (distanceFromTop > threshold) {
      void navigateToSection(currentSection.id);
      return;
    }
  }

  const targetIndex =
    direction === "next"
      ? Math.min(currentIndex + 1, sectionElements.length - 1)
      : Math.max(currentIndex - 1, 0);
  const targetEl = sectionElements[targetIndex];
  if (targetEl) {
    void navigateToSection(targetEl.id);
  }
};

const handleKeyDown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  ) {
    return;
  }

  switch (e.key) {
    case "ArrowDown":
    case "PageDown":
      e.preventDefault();
      scrollToSection("next");
      break;
    case "ArrowUp":
    case "PageUp":
      e.preventDefault();
      scrollToSection("prev");
      break;
  }
};

onMounted(async () => {
  if (usesDocumentScroll) {
    window.addEventListener('scroll', onDocumentScroll, { passive: true });
  }
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', restoreHistory);
  window.addEventListener('wheel', releaseNavigationTarget, { passive: true });
  window.addEventListener('pointerdown', releaseNavigationTarget, { passive: true });
  window.addEventListener('keydown', releaseNavigationTarget);
  window.addEventListener('touchstart', releaseNavigationTarget, { passive: true });
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("pagehide", saveScrollPosition);
  try {
    // Keep offscreen images and recordings off the initial screen's connection.
    // The observer prepares nearby sections after this screen is ready.
    await loadSection(initialId);
    await nextTick();
    const element = document.getElementById(initialId)!;
    if (!saved && pages.value) {
      const request = getSectionNavigationState().request;
      disposeEntryAnchor = installEntryAnchor(pages.value, element,
        () => getSectionNavigationState().request === request,
        usesDocumentScroll ? undefined : getPageScroller() ?? undefined);
    }
    getPageScroller()?.scrollTo({ top: element.offsetTop + (saved?.offset || 0), behavior: 'instant' });
    await waitForVisibleContent(element);
    // Asset/font loading can change section geometry during the first render.
    if (!saved) {
      element.scrollIntoView({ behavior: 'instant', block: 'start' });
      updateSectionUrl(initialId);
    }
    // The first screen's assets are ready. Use the loader's remaining display
    // time to mount neighbours and start their CSS backgrounds/images early.
    void preloadNeighbors(initialId);
  } catch (error) {
    console.warn('Initial section unavailable', error);
    window.dispatchEvent(new Event('site-load-error'));
    return;
  }
  updateSectionUrl(initialId);
  booting = false;
  await finishLoadingScreen();
  if (!disposed) {
    saveScrollPosition();
    openConsultation.value = entryRoute?.consultation ?? false;
    const scroller = getPageScroller();
    if (pages.value && scroller) disposeSectionSnap = installSectionSnap(pages.value, scroller, usesDocumentScroll);
    // Start the shader work on first travel, outside the initial page load.
    // On constrained connections keep the usual near-viewport preparation.
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (initialId !== 'hero' && !connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType || '')) {
      (usesDocumentScroll ? window : pages.value)?.addEventListener('scroll', warmWater, { passive: true, once: true });
    }
    observeUpcomingSections();
    window.addEventListener('resize', resizePreloadArea);
  }
});

onUnmounted(() => {
  (usesDocumentScroll ? window : pages.value)?.removeEventListener('scroll', warmWater);
  window.clearTimeout(savePositionTimer);
  pageScrolling.value = false;
  if (usesDocumentScroll) {
    window.removeEventListener('scroll', onDocumentScroll);
  }
  window.removeEventListener('popstate', restoreHistory);
  window.removeEventListener('wheel', releaseNavigationTarget);
  window.removeEventListener('pointerdown', releaseNavigationTarget);
  window.removeEventListener('keydown', releaseNavigationTarget);
  window.removeEventListener('touchstart', releaseNavigationTarget);
  setSectionCommit(() => {});
  disposed = true;
  observer?.disconnect();
  contactsObserver?.disconnect();
  cancelAnimationFrame(preloadResizeFrame);
  window.removeEventListener('resize', resizePreloadArea);
  disposeSectionSnap?.();
  disposeEntryAnchor?.();
  window.removeEventListener("keydown", handleKeyDown);
  window.removeEventListener("pagehide", saveScrollPosition);
});
</script>

<template>
  <GlassNav />
  <FloatingBurger class="floating-burger" />
  <main ref="pages" class="pages" @scroll.passive="onDocumentScroll">
    <section v-for="id in sections" :key="id" :id="id" :data-entry="id === initialId ? 'true' : undefined" class="screen section" :style="placeholderStyle(id)">
      <component :is="loaded[id]" v-if="loaded[id]" v-bind="id === 'about' ? { data: ABOUT } : id === 'hero' ? { openConsultation } : {}" />
    </section>
  </main>
</template>

<style>
@import "@/styles/colors.css";
html,
body {
  height: 100%;
  margin: 0;
  overflow: hidden;
}

* {
  box-sizing: border-box;
}

.pages {
  height: 100svh;
  overflow-y: auto;
  overflow-anchor: none;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  scroll-snap-type: none;
  scroll-padding-top: var(--header-h);
  scroll-padding-bottom: 1px;
}

/* Entry artwork is decoded behind the loader and revealed already sharp.
   Other sections retain their progressive transitions. */
.screen[data-entry] [data-progressive-media],
.screen[data-entry] [data-progressive-media] * {
  transition: none !important;
}

.screen {
  position: relative;
  min-height: var(--screen-min-height, 100svh);
}

/* Reserve Safari's expanded Home/Hero before their lazy modules and CSS load.
   The placeholders and mounted sections must occupy the same viewport height. */
html.safari-document-scroll #home.screen,
html.safari-document-scroll #hero.screen {
  --screen-min-height: 100lvh;
}

/* Safari's browser chrome follows document scrolling, not a nested scroller.
   All other browsers retain the original .pages layout and scroll behavior. */
html.safari-document-scroll {
  --section-viewport-height: 100svh;
  height: auto;
  min-height: 100%;
  overflow-x: clip;
  overflow-y: auto;
  overflow-anchor: none;
  /* Explicit proximity below avoids WebKit re-snapping during layout changes. */
  scroll-snap-type: none;
  scroll-padding-top: var(--header-h);
  scroll-padding-bottom: 1px;
}

html.safari-document-scroll body {
  height: auto;
  min-height: 100svh;
  overflow: visible;
}



html.safari-document-scroll body.body-locked {
  overflow: hidden;
}

html.safari-document-scroll .pages {
  height: auto;
  overflow: visible;
  scroll-snap-type: none;
}



@supports (-webkit-touch-callout: none) {
  html {
    -webkit-text-size-adjust: 100%;
  }
}

@media (max-width: 900px) {
  input,
  textarea,
  select {
    font-size: 16px !important;
  }
}

.logo,
.logo a,
.logo img {
  background: none !important;
}
</style>
