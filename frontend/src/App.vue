<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowReactive, markRaw, nextTick, type Component } from "vue";
import { ABOUT } from "@/assets/data/content";
import { navigateToSection, setSectionPreparation } from "@/utils/sectionNavigation";
import GlassNav from "@/components/nav/GlassNav.vue";
import FloatingBurger from "@/components/nav/FloatingBurger.vue";

const pages = ref<HTMLElement | null>(null);
const scrollStorageKey = `ak-balans:scroll:${location.pathname}${location.search}`;

let booting = true;
let disposed = false;
let observer: IntersectionObserver | undefined;
const loaded = shallowReactive<Record<string, Component>>({});
const pending = new Map<string, Promise<void>>();
let departingScreen: HTMLElement | undefined;
let wheelDirection = 0;
function resetScrollSnap() {
  departingScreen?.classList.remove('is-departing');
  departingScreen = undefined;
  wheelDirection = 0;
}
function softenScrollSnap(event: WheelEvent) {
  const container = pages.value;
  if (!container || event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  // Map zoom owns its wheel events, including handlers run later by the map API.
  // Do not stop propagation: the map may listen on an ancestor or document.
  if (event.target instanceof Element && event.target.closest('.ymap-wrap')) return;
  const direction = Math.sign(event.deltaY);
  // Leave nested scrollable content in control of its own wheel gestures.
  for (let node = event.target instanceof Element ? event.target : null;
    node && node !== container; node = node.parentElement) {
    if (node instanceof HTMLElement && /auto|scroll/.test(getComputedStyle(node).overflowY)
      && (direction > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 1)) return;
  }
  const start = container.scrollTop;
  const reversed = wheelDirection !== 0 && direction !== wheelDirection;
  if (direction !== wheelDirection) resetScrollSnap();
  wheelDirection = direction;
  const padding = parseFloat(getComputedStyle(container).scrollPaddingTop) || 0;
  const maxScroll = container.scrollHeight - container.clientHeight;
  const origin = [...container.children].find(node => {
    const target = Math.max(0, Math.min(maxScroll, (node as HTMLElement).offsetTop - padding));
    return Math.abs(target - start) <= 3;
  }) as HTMLElement | undefined;
  if (origin === departingScreen && origin) return;
  if (!origin && !reversed) return;
  // Release only the point we are leaving. Native easing into every other
  // section stays intact, and reversing direction restores the previous point.
  if (origin) {
    departingScreen?.classList.remove('is-departing');
    departingScreen = origin;
    origin.classList.add('is-departing');
  }
  if (event.cancelable) {
    // The browser may have already selected the old snap point for this first
    // wheel event. Apply the same delta after releasing it; later events remain native.
    event.preventDefault();
    const unit = event.deltaMode === 2 ? container.clientHeight
      : event.deltaMode === 1 ? parseFloat(getComputedStyle(container).lineHeight) || 16 : 1;
    container.scrollTo({ top: start + event.deltaY * unit,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}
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
const initialId = saved?.id || (loaders[location.hash.slice(1)] ? location.hash.slice(1) : 'home');
function currentSection() {
  const container = pages.value;
  if (!container) return undefined;
  return [...container.children].reverse().find(el => (el as HTMLElement).offsetTop <= container.scrollTop + 1) as HTMLElement | undefined;
}
function saveScrollPosition() {
  if (booting || !pages.value) return;
  const current = currentSection();
  if (!current) return;
  const heights = Object.fromEntries([...pages.value.children].map(el => [el.id, el.getBoundingClientRect().height]));
  try { sessionStorage.setItem(scrollStorageKey, JSON.stringify({ id: current.id, offset: pages.value.scrollTop - current.offsetTop, heights })); }
  catch { /* Storage is optional. */ }
}
async function loadSection(id: string): Promise<void> {
  if (loaded[id] || !loaders[id] || disposed) return;
  if (pending.has(id)) return pending.get(id)!;
  const task = (async () => {
    const module = await loaders[id]!();
    if (disposed) return;
    const anchor = currentSection();
    const offset = anchor && pages.value ? pages.value.scrollTop - anchor.offsetTop : 0;
    loaded[id] = markRaw(module.default);
    await nextTick();
    // Keep the viewed section still when a placeholder above it gains content.
    if (!booting && anchor && pages.value) {
      const restored = anchor.offsetTop + offset;
      // Setting even the same scrollTop would cancel an ongoing smooth menu jump.
      if (Math.abs(pages.value.scrollTop - restored) > 1) pages.value.scrollTop = restored;
    }
  })();
  pending.set(id, task);
  try { await task; } finally { pending.delete(id); }
}
async function loadNeighborhood(id: string) {
  resetScrollSnap();
  await loadSection(id);
  const index = sections.indexOf(id);
  await Promise.all(sections.slice(Math.max(0, index - 1), index + 2).map(loadSection));
}
setSectionPreparation(loadNeighborhood);
function placeholderStyle(id: string) {
  if (loaded[id]) return undefined;
  const height = saved?.heights[id];
  return { minHeight: typeof height === 'number' && height > 0 ? `${height}px` : '100svh' };
}
async function waitForVisibleContent(element: HTMLElement) {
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
  if (scene && !scene.dataset.settled) assets.push(new Promise<void>(resolve => {
    scene.addEventListener('scene-settled', () => resolve(), { once: true });
  }));
  await Promise.allSettled(assets);
}
async function finishLoadingScreen() {
  const loader = document.getElementById('site-loader');
  if (!loader) return;
  // A fast visit never shows the loader. Once visible, allow a brief readable beat.
  if (getComputedStyle(loader).visibility === 'visible') {
    const shownAt = Number(loader.dataset.visibleSince) || performance.now();
    const remaining = Math.max(0, 650 - (performance.now() - shownAt));
    if (remaining) await new Promise(resolve => setTimeout(resolve, remaining));
  }
  document.getElementById('app')?.setAttribute('data-ready', 'true');
  loader.remove();
  window.dispatchEvent(new Event('site-ready'));
}

const sections = [
  "home",
  "about",
  "services",
  "advantages",
  "reviews",
  "hero",
  "faq",
  "contacts",
];

const scrollToSection = (direction: "next" | "prev") => {
  const container = document.querySelector(".pages");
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
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("pagehide", saveScrollPosition);
  try {
    // Keep offscreen images and recordings off the initial screen's connection.
    // The observer prepares nearby sections after this screen is ready.
    await loadSection(initialId);
    await nextTick();
    const element = document.getElementById(initialId)!;
    if (pages.value) pages.value.scrollTo({ top: element.offsetTop + (saved?.offset || 0), behavior: 'instant' });
    await waitForVisibleContent(element);
  } catch (error) {
    console.warn('Initial section unavailable', error);
  } finally {
    booting = false;
    await finishLoadingScreen();
    if (!disposed) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) void loadSection(entry.target.id).catch(console.warn);
      }, { root: pages.value, rootMargin: '100% 0px' });
      pages.value?.querySelectorAll(':scope > section').forEach(el => observer!.observe(el));
    }
  }
});

onUnmounted(() => {
  disposed = true;
  observer?.disconnect();
  resetScrollSnap();
  window.removeEventListener("keydown", handleKeyDown);
  window.removeEventListener("pagehide", saveScrollPosition);
});
</script>

<template>
  <GlassNav />
  <FloatingBurger class="floating-burger" />
  <main ref="pages" class="pages" @scroll.passive="saveScrollPosition"
    @wheel="softenScrollSnap" @touchstart.passive="resetScrollSnap">
    <section v-for="id in sections" :key="id" :id="id" class="screen section" :style="placeholderStyle(id)">
      <component :is="loaded[id]" v-if="loaded[id]" v-bind="id === 'about' ? { data: ABOUT } : {}" />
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
  scroll-snap-type: y proximity;
  scroll-padding-top: var(--header-h);
  scroll-padding-bottom: 1px;
}

.screen {
  min-height: 100svh;
  scroll-snap-align: start;
  scroll-snap-stop: normal;
}

/* Wheel departure is relaxed; all destination snap points remain native. */
.screen.is-departing {
  scroll-snap-align: none;
}

/* Keep content-driven sections compact on ultra-wide layout viewports. */
@media (min-width: 1920px) {
  #about.screen,
  #advantages.screen,
  #reviews.screen {
    min-height: 0;
  }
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
