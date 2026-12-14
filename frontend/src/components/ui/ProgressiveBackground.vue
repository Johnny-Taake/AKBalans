<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { responsiveMedia } from '@/assets/previews/responsive';
import { useNearbyMedia } from '@/composables/useNearbyMedia';
const props = withDefaults(defineProps<{ src: string; preview: string; size?: string; position?: string }>(), {
  size: 'cover', position: 'center',
});
const host = ref<HTMLElement>();
const ready = ref(false);
let loading = false;
let resize: ResizeObserver | undefined;
const fullSource = ref<string>();
let requestedWidth = 0;
let disposed = false;
async function prepare() {
  const asset = responsiveMedia[props.src];
  const box = host.value?.getBoundingClientRect();
  const width = box && asset ? Math.ceil(props.size === 'auto 100%'
    ? box.height * asset.ratio : Math.max(box.width, box.height * asset.ratio)) : 0;
  if (loading || (ready.value && width <= requestedWidth)) return;
  requestedWidth = width;
  loading = true;
  const image = new Image();
  image.decoding = 'async';
  if (asset && width) { image.sizes = `${width}px`; image.srcset = asset.srcset; }
  image.src = props.src;
  try {
    await image.decode();
    if (!disposed) { fullSource.value = image.currentSrc || image.src; ready.value = true; }
  } catch { /* Leave the lightweight preview visible; a later approach retries. */ }
  finally { loading = false; }
}
useNearbyMedia(host, prepare);
onMounted(() => {
  resize = new ResizeObserver(() => { if (ready.value) void prepare(); });
  if (host.value) resize.observe(host.value);
});
onBeforeUnmount(() => { disposed = true; resize?.disconnect(); });
</script>

<template>
  <div ref="host" class="progressive-background" data-progressive-media aria-hidden="true"
    :style="{ backgroundSize: size, backgroundPosition: position, backgroundImage: `url(${preview})` }">
    <div class="progressive-background__full" :class="{ 'is-ready': ready }"
      :style="{ backgroundImage: ready ? `url(${fullSource})` : undefined }" />
  </div>
</template>

<style scoped>
.progressive-background { position: absolute; inset: 0; pointer-events: none; background-repeat: no-repeat; overflow: hidden; }
.progressive-background__full { position: absolute; inset: 0; background-size: inherit; background-position: inherit; background-repeat: no-repeat; opacity: 0; transition: opacity 350ms ease; }
.progressive-background__full.is-ready { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .progressive-background__full { transition: none; } }
</style>
