<template>
  <div ref="host" class="scene-background recorded-top" data-progressive-media
    :data-settled="settled || failed ? 'true' : undefined" aria-hidden="true">
    <ProgressiveBackground :src="background" :preview="previews.background" />
    <div class="recorded-top__frame">
      <img :src="previews.top" :class="{ 'is-hidden': settled }" class="recorded-top__preview" alt="" />
      <img v-if="source" :src="source" :class="{ 'is-ready': settled }" class="recorded-top__full"
        alt="" decoding="async" @load="finish" @error="onError" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useNearbyMedia } from '@/composables/useNearbyMedia';
import ProgressiveBackground from './ProgressiveBackground.vue';
import previews from '@/assets/previews/placeholders.json';
import background from '@/animations/assets/background.png';
import recording from '@/assets/recorded/top.webp';
import still from '@/assets/recorded/top-still.webp';
const host = ref<HTMLElement>();
const settled = ref(false);
const failed = ref(false);
function onError() { failed.value = true; host.value?.dispatchEvent(new Event("scene-settled")); }
const source = ref<string>();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let disposed = false;
function prepare() {
  source.value = motion.matches ? still : recording;
}
async function finish(event: Event) {
  const image = event.target as HTMLImageElement;
  try { await image.decode(); } catch { return; }
  if (disposed || image.getAttribute('src') !== source.value) return;
  settled.value = true;
  host.value?.dispatchEvent(new Event('scene-settled'));
}
function motionChanged() { if (source.value) { settled.value = false; prepare(); } }
motion.addEventListener('change', motionChanged);
useNearbyMedia(host, prepare);
onBeforeUnmount(() => { disposed = true; motion.removeEventListener('change', motionChanged); });
</script>

<style scoped>
.recorded-top {
  position: absolute; inset: 0; overflow: hidden; pointer-events: none;
  background-size: cover; background-position: center; container-type: size;
}
.recorded-top__frame {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: max(100cqw, 170.212766cqh); aspect-ratio: 1280 / 752;
}
.recorded-top__preview { transition: opacity 350ms ease; }
.recorded-top__preview.is-hidden { opacity: 0; }
.recorded-top__full { opacity: 0; transition: opacity 350ms ease; }
.recorded-top__full.is-ready { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .recorded-top__preview, .recorded-top__full { transition: none; } }
.recorded-top img {
  position: absolute; left: 11.875%; top: 21.276596%;
  width: 58.90625%; height: 78.723404%; max-width: none;
}
</style>
