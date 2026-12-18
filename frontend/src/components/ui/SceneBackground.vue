<template>
  <div ref="host" class="scene-background" data-progressive-media :data-water-mode="recorded ? 'recorded' : 'live'" :data-water-reason="reason" aria-hidden="true">
    <ProgressiveBackground :src="fallback" :preview="previews.water" />
    <canvas ref="canvas" :style="{ visibility: ready && !failed && !recorded ? 'visible' : 'hidden' }" />
    <!-- Archived poster technique (disabled): add poster?: string to props.
    <img v-if="poster && !ready" class="scene-poster" :src="poster" alt="" fetchpriority="high" decoding="sync" />
    -->
  </div>
</template>

<script setup lang="ts">
import ProgressiveBackground from './ProgressiveBackground.vue';
import previews from '@/assets/previews/placeholders.json';
import { useNearbyMedia } from '@/composables/useNearbyMedia';
import { pageScrolling } from '@/utils/pageScroll';
import { watch, inject, onMounted, onBeforeUnmount, ref } from 'vue';
import { chooseWaterMode } from '@/animations/water-capability';
import { waterPreviewMode } from '@/animations/water-preview';
import type { AnimationScene } from '@/animations/types';

defineProps<{ kind: 'water'; fallback: string }>();
const host = ref<HTMLDivElement>();
const canvas = ref<HTMLCanvasElement>();
const failed = ref(false);
const ready = ref(false);
const recorded = ref(false);
const reason = ref('');
const previewMode = inject(waterPreviewMode, undefined);
let scene: AnimationScene | undefined;
let intersection: IntersectionObserver | undefined;
let resize: ResizeObserver | undefined;
let disposed = false;
let visible = false;
let frame = 0;
let previous = 0;
let loading = false;
let deferred = false;
watch(pageScrolling, scrolling => {
  if (recorded.value) return;
  if (!scrolling && deferred) void initialize();
  else sync();
});
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function settle() {
  if (!host.value) return;
  host.value.dataset.settled = 'true';
  host.value.dispatchEvent(new Event('scene-settled'));
}

function stop() {
  cancelAnimationFrame(frame);frame = 0;previous = 0;scene?.pause?.();
}
function tick(now: number) {
  if (!scene) return;
  try { scene.render(previous ? Math.min((now - previous) / 1000, .05) : 0); }
  catch { void startRecording('render-error');return; }
  previous = now;
  frame = requestAnimationFrame(tick);
}
function sync() {
  stop();
  if (!scene || !ready.value || !visible || document.hidden || document.getElementById('site-loader')) return;
  if (pageScrolling.value && !recorded.value) return;
  if (motion.matches) scene.render(0);
  else {
    scene.resume?.();
    if (!recorded.value) frame = requestAnimationFrame(tick);
  }
}
function getButton() {
  const button = host.value?.parentElement?.querySelector<HTMLButtonElement>('.hero__cta .open-cta');
  if (!button) throw new Error('Hero consultation button missing');
  return button;
}
async function prepareScene() {
  const current = scene!;
  await current.ready;
  if (disposed || !host.value || scene !== current) return;
  resize = new ResizeObserver(() => {
    if (!host.value || !scene) return;
    try {
      scene.resize(host.value.clientWidth, host.value.clientHeight);
      if (ready.value && visible && !document.hidden) scene.render(0);
    } catch { void startRecording('resize-error'); }
  });
  scene.resize(host.value.clientWidth, host.value.clientHeight);
  scene.render(0);
  ready.value = true;
  settle();
  resize.observe(host.value);
  sync();
}
async function startRecording(why: string) {
  if (disposed || recorded.value) return;
  recorded.value = true;reason.value = why;ready.value = false;
  stop();resize?.disconnect();resize = undefined;
  scene?.dispose();scene = undefined;
  try {
    const { createRecordedWater } = await import('@/animations/recorded-water');
    if (disposed || !host.value) return;
    scene = createRecordedWater(host.value, getButton());
    await prepareScene();
  } catch (error) {
    // Keep the existing photograph if even native video decoding is unavailable.
    failed.value = true;settle();scene?.dispose();scene = undefined;
    console.warn('Recorded water unavailable', error);
  }
}
async function initialize() {
  if (scene || loading || disposed || !canvas.value) return;
  // Keep the photograph visible while scrolling. Creating a WebGL context
  // and compiling shaders can otherwise stall the first pass through Hero.
  deferred = pageScrolling.value;
  if (deferred) return;
  loading = true;
  const mode = previewMode?.value === 'recorded' ? 'preview'
    : previewMode?.value === 'live' ? 'live' : chooseWaterMode(canvas.value);
  if (mode !== 'live') { await startRecording(mode);return; }
  try {
    const { createWater } = await import('@/animations/water.js');
    // Preserve the normal scene, quality settings and interaction on capable
    // devices. Only a confirmed failure can switch this path to the recording.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    if (disposed || recorded.value) return;
    if (pageScrolling.value) {
      loading = false;
      deferred = true;
      return;
    }
    scene = createWater(canvas.value, getButton());
    await prepareScene();
  } catch (error) {
    console.warn('Live water unavailable', error);
    await startRecording('initialization-error');
  }
}
function contextLost(event: Event) {
  event.preventDefault();
  void startRecording('context-lost');
}
useNearbyMedia(host, initialize);
onMounted(() => {
  intersection = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible) void initialize();
    sync();
  });
  intersection.observe(host.value!);
  canvas.value?.addEventListener('webglcontextlost', contextLost);
  window.addEventListener('site-ready', sync);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
});
onBeforeUnmount(() => {
  disposed = true;stop();intersection?.disconnect();resize?.disconnect();
  canvas.value?.removeEventListener('webglcontextlost', contextLost);
  window.removeEventListener('site-ready', sync);
  document.removeEventListener('visibilitychange', sync);
  motion.removeEventListener('change', sync);
  scene?.dispose();
});
</script>

<style scoped>
.scene-background { position: absolute; inset: 0; width: 100%; height: 100%; background-size: cover; background-position: center; pointer-events: none; }
canvas { position: relative; display: block; width: 100%; height: 100%; }
/* Archived poster styling (disabled):
.scene-poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
*/
</style>
