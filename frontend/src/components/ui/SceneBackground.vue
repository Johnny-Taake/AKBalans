<template>
  <div ref="host" class="scene-background" :style="{ backgroundImage: `url(${fallback})` }" aria-hidden="true">
    <canvas ref="canvas" :style="{ visibility: ready && !failed ? 'visible' : 'hidden' }" />
    <img v-if="poster && !ready" class="scene-poster" :src="poster" alt="" fetchpriority="high" decoding="sync" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue';
import type { AnimationScene } from '@/animations/types';

const props = defineProps<{ kind: 'top' | 'water'; fallback: string; poster?: string }>();
const host = ref<HTMLDivElement>();
const canvas = ref<HTMLCanvasElement>();
const failed = ref(false);
const ready = ref(false);
let scene: AnimationScene | undefined;
let intersection: IntersectionObserver | undefined;
let resize: ResizeObserver | undefined;
let disposed = false;
let visible = false;
let frame = 0;
let previous = 0;
let loading = false;
const motion = matchMedia('(prefers-reduced-motion: reduce)');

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
  if (!scene || !ready.value || !visible || document.hidden) return;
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
      if (motion.matches && visible && !document.hidden) scene.render(0);
    });
    scene.resize(host.value!.clientWidth, host.value!.clientHeight);
    // Upload textures and compile shaders in a real first frame before revealing.
    // Time remains at zero so the poster and the live scene share the same pose.
    scene.render(0);
    ready.value = true;
    resize.observe(host.value!);
    sync();
  } catch (error) {
    failed.value = true;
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
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
});
onBeforeUnmount(() => {
  disposed = true;stop();intersection?.disconnect();resize?.disconnect();
  document.removeEventListener('visibilitychange', sync);
  motion.removeEventListener('change', sync);
  scene?.dispose();
});
</script>

<style scoped>
.scene-background { position: absolute; inset: 0; width: 100%; height: 100%; background-size: cover; background-position: center; pointer-events: none; }
canvas { display: block; width: 100%; height: 100%; }
.scene-poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
</style>
