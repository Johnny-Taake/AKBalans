<script setup lang="ts">
import { ref, useId } from 'vue';
import logo from '@/assets/images/logo_texture.webp';
import recessPlate from '@/assets/images/logo-recess-plate.webp';
import recording from '@/assets/recorded/about-ball.webp';
const clipId = `about-logo-${useId()}`;
const ready = ref(false);
</script>

<template>
  <svg class="animated-about-logo"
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
    <g v-show="ready" class="animated-about-logo__layers" :clip-path="`url(#${clipId})`">
      <image :href="recessPlate" width="1600" height="1600" :filter="`url(#${clipId}-tone)`" />
      <image :href="recording" x="326" y="525" width="948" height="910" @load="ready = true" />
    </g>
  </svg>
</template>

<style scoped>
.animated-about-logo { display: block; }
@media (prefers-reduced-motion: reduce) {
  .animated-about-logo__layers { display: none; }
}
</style>
