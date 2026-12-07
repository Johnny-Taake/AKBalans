<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, useId } from 'vue';
import { prepareSectionAssets } from '@/utils/sectionAssets';
import { getPageObserverRoot } from '@/utils/pageScroll';
import logo from '@/assets/images/logo_texture.webp';
import recessPlate from '@/assets/images/logo-recess-plate.webp';
import recording from '@/assets/recorded/about-ball.webp';
const clipId = `about-logo-${useId()}`;
const ready = ref(false);
const element = ref<SVGSVGElement>();
const playback = ref<string>();
let observer: IntersectionObserver | undefined;
let visible = false;
let prepared: Blob | undefined;
let preparing = false;
let revealFrame = 0;

function revealPlayback() {
  if (request.signal.aborted || revealFrame || ready.value) return;
  // Keep the SVG image in the render tree while its first frame is prepared.
  // A load event alone can precede painting, especially on mobile WebKit.
  revealFrame = requestAnimationFrame(() => {
    revealFrame = requestAnimationFrame(() => {
      revealFrame = 0;
      if (!request.signal.aborted) ready.value = true;
    });
  });
}

const request = new AbortController();
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function startWhenVisible() {
  if (playback.value || !prepared || !visible || document.hidden || motion.matches
      || document.getElementById('site-loader')) return;
  // A fresh image resource starts at frame zero, even when the file was already
  // cached. Fetching the bytes ahead of time does not start the WebP animation.
  playback.value = URL.createObjectURL(prepared);
  prepared = undefined;
  observer?.disconnect();
}
async function prepare() {
  if (preparing || motion.matches) return;
  preparing = true;
  try {
    // Finish the visible static artwork before the much larger recording.
    await prepareSectionAssets('about');
    if (request.signal.aborted) return;
    const response = await fetch(recording, { signal: request.signal, priority: 'low' });
    if (!response.ok) throw new Error('Logo recording unavailable');
    prepared = await response.blob();
    if (!request.signal.aborted) startWhenVisible();
  } catch { /* Keep the original static logo if loading fails. */ }
}
function motionChanged() { void prepare();startWhenVisible(); }
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = !!entry && entry.isIntersecting && entry.intersectionRatio >= .6;
    startWhenVisible();
  }, { root: getPageObserverRoot(), threshold: [0, .6] });
  observer.observe(element.value!);
  window.addEventListener('site-ready', startWhenVisible);
  document.addEventListener('visibilitychange', startWhenVisible);
  motion.addEventListener('change', motionChanged);
  void prepare();
});
onBeforeUnmount(() => {
  request.abort();observer?.disconnect();
  cancelAnimationFrame(revealFrame);
  window.removeEventListener('site-ready', startWhenVisible);
  document.removeEventListener('visibilitychange', startWhenVisible);
  motion.removeEventListener('change', motionChanged);
  if (playback.value) URL.revokeObjectURL(playback.value);
});
</script>

<template>
  <svg ref="element" class="animated-about-logo"
    viewBox="0 0 1600 1600" role="img" aria-label="Логотип АК БАЛАНС">
    <defs>
      <!-- Trim only the ragged raster silhouette. Keep the original texture
           and use tiny rounded joins for clean, symmetric triangle corners. -->
      <clipPath :id="`${clipId}-outline`" clipPathUnits="userSpaceOnUse">
        <path d="M796 32 Q800 25 804 32 L1582 1414 Q1593.26 1434 1574 1434 H17 Q5 1434 11 1420 Z" />
      </clipPath>
      <clipPath :id="clipId">
        <ellipse cx="800" cy="980" rx="474" ry="455" />
      </clipPath>
      <!-- Lift the recess midtones toward the original warm stone tone.
           Apply only to the plate, preserving the sphere and its shadow. -->
      <filter :id="`${clipId}-tone`" color-interpolation-filters="sRGB">
        <feComponentTransfer>
          <feFuncR type="linear" slope="1" intercept=".07" />
          <feFuncG type="linear" slope="1" intercept=".065" />
          <feFuncB type="linear" slope="1" intercept=".055" />
        </feComponentTransfer>
      </filter>
    </defs>
    <!-- Preserve the original triangle. Replace the entire recess with the
         clean stationary plate so no baked shadow or repair seam remains. -->
    <image :href="logo" width="1600" height="1600" :clip-path="`url(#${clipId}-outline)`" />
    <g class="animated-about-logo__layers" :class="{ 'is-ready': ready }" :clip-path="`url(#${clipId})`">
      <image :href="recessPlate" width="1600" height="1600" :filter="`url(#${clipId}-tone)`" />
      <image v-if="playback" :href="playback" x="326" y="525" width="948" height="910" @load="revealPlayback" />
    </g>
  </svg>
</template>

<style scoped>
.animated-about-logo { display: block; }
/* Keep the static logo underneath throughout the first-frame handoff. */
.animated-about-logo__layers {
  opacity: 0;
  transition: opacity 140ms ease-out;
}
.animated-about-logo__layers.is-ready { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .animated-about-logo__layers { display: none; }
}
</style>
