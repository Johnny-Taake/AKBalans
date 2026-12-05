<template>
  <div ref="host" class="scene-background" :style="{ backgroundImage: `url(${fallback})` }" aria-hidden="true">
    <canvas ref="canvas" :style="{ visibility: ready && !failed ? 'visible' : 'hidden' }" />
    <!-- Archived poster technique (disabled): add poster?: string to props.
    <img v-if="poster && !ready" class="scene-poster" :src="poster" alt="" fetchpriority="high" decoding="sync" />
    -->
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue';
import type { AnimationScene } from '@/animations/types';

const props = defineProps<{ kind: 'top' | 'water'; fallback: string }>();
const host = ref<HTMLDivElement>();
const canvas = ref<HTMLCanvasElement>();
const failed = ref(false);
const ready = ref(false);
let scene: AnimationScene | undefined;
let intersection: IntersectionObserver | undefined;
let preparation: IntersectionObserver | undefined;
let resize: ResizeObserver | undefined;
let disposed = false;
let visible = false;
let frame = 0;
let previous = 0;
let loading = false;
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
  scene.render(previous ? Math.min((now - previous) / 1000, .05) : 0);
  previous = now;
  frame = requestAnimationFrame(tick);
}
function sync() {
  stop();
  if (!scene || !ready.value || !visible || document.hidden || document.getElementById('site-loader')) return;
  if (motion.matches) scene.render(0);
  else {
    scene.resume?.();
    frame = requestAnimationFrame(tick);
  }
}
async function initialize() {
  if (scene || loading || !canvas.value) return;
  loading = true;
  try {
    if (props.kind === 'top') {
      const { createTop } = await import('@/animations/top.js');
      if (disposed) return;
      scene = createTop(canvas.value);
    } else {
      const { createWater } = await import('@/animations/water.js');
      // Allow the CTA and fallback to paint before allocating/compiling WebGL.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (disposed) return;
      const button = host.value?.parentElement?.querySelector<HTMLButtonElement>('.hero__cta .open-cta');
      if (!button) throw new Error('Hero consultation button missing');
      scene = createWater(canvas.value, button);
    }
    await scene.ready;
    if (disposed) return;
    resize = new ResizeObserver(() => {
      if (!host.value || !scene) return;
      scene.resize(host.value.clientWidth, host.value.clientHeight);
      if (ready.value && visible && !document.hidden) scene.render(0);
    });
    scene.resize(host.value!.clientWidth, host.value!.clientHeight);
    // Upload textures and compile shaders in a real first frame before revealing.
    // No untextured frames are shown, even though the page is already interactive.
    scene.render(0);
    ready.value = true;
    settle();
    resize.observe(host.value!);
    sync();
  } catch (error) {
    failed.value = true;
    settle();
    scene?.dispose();scene = undefined;
    console.warn('Animation unavailable', error);
  }
}
onMounted(() => {
  intersection = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible) void initialize();
    sync();
  });
  intersection.observe(host.value!);
  if (props.kind === 'water') {
    preparation = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        preparation?.disconnect();
        void initialize();
      }
    }, { root: host.value?.closest('.pages') ?? null, rootMargin: '100% 0px' });
    preparation.observe(host.value!);
  }
  window.addEventListener('site-ready', sync);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
});
onBeforeUnmount(() => {
  disposed = true;stop();intersection?.disconnect();preparation?.disconnect();resize?.disconnect();
  window.removeEventListener('site-ready', sync);
  document.removeEventListener('visibilitychange', sync);
  motion.removeEventListener('change', sync);
  scene?.dispose();
});
</script>

<style scoped>
.scene-background { position: absolute; inset: 0; width: 100%; height: 100%; background-size: cover; background-position: center; pointer-events: none; }
canvas { display: block; width: 100%; height: 100%; }
/* Archived poster styling (disabled):
.scene-poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
*/
</style>
