<template>
  <div ref="host" class="scene-background recorded-top" :style="{ backgroundImage: `url(${background})` }"
    :data-settled="settled ? 'true' : undefined" aria-hidden="true">
    <div class="recorded-top__frame">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" :srcset="still" />
        <img :src="recording" alt="" fetchpriority="high" decoding="async" @load="finish" @error="finish" />
      </picture>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import background from '@/animations/assets/background.png';
import recording from '@/assets/recorded/top.webp';
import still from '@/assets/recorded/top-still.webp';
const host = ref<HTMLElement>();
const settled = ref(false);
function finish() {
  settled.value = true;
  host.value?.dispatchEvent(new Event('scene-settled'));
}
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
.recorded-top img {
  position: absolute; left: 11.875%; top: 21.276596%;
  width: 58.90625%; height: 78.723404%; max-width: none;
}
</style>
