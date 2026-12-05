<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, useId } from 'vue';
import { prepareBallLighting } from '@/utils/ballLighting';
import logo from '@/assets/images/logo_texture.webp';
import recessPlate from '@/assets/images/logo-recess-plate.webp';

const clipId = `about-logo-${useId()}`;
const element = ref<SVGSVGElement>();
const running = ref(false);
const ballLayers = ref<{ light: string; grain: string }>();
let observer: IntersectionObserver | undefined;
let inView = false;
const sync = () => { running.value = inView && !document.hidden; };

onMounted(() => {
  void prepareBallLighting().then(layers => { ballLayers.value = layers; }).catch(() => { /* Keep original sphere if preparation fails. */ });
  observer = new IntersectionObserver(([entry]) => {
    inView = Boolean(entry?.isIntersecting);
    sync();
  });
  if (element.value) observer.observe(element.value);
  document.addEventListener('visibilitychange', sync);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  document.removeEventListener('visibilitychange', sync);
});
</script>

<template>
  <svg ref="element" class="animated-about-logo" :class="{ 'is-running': running }"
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
      <clipPath :id="`${clipId}-ball`">
        <ellipse cx="800" cy="1173" rx="254" ry="257" />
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
      <!-- Derive the moving shadow from the clipped sphere's alpha, not a
           separate oval. The fixed light comes from the upper right. -->
      <filter :id="`${clipId}-shadow`" filterUnits="userSpaceOnUse"
        x="400" y="800" width="800" height="800" color-interpolation-filters="sRGB">
        <feDropShadow dx="-12" dy="16" stdDeviation="24" flood-color="#201b15" flood-opacity=".24" />
      </filter>
    </defs>
    <!-- Preserve the original triangle. Replace the entire recess with the
         clean stationary plate so no baked shadow or repair seam remains. -->
    <image :href="logo" width="1600" height="1600" :clip-path="`url(#${clipId}-outline)`" />
    <g class="animated-about-logo__layers" :clip-path="`url(#${clipId})`">
      <image :href="recessPlate" width="1600" height="1600" :filter="`url(#${clipId}-tone)`" />
      <!-- Counter-rotation keeps the shadow in world space. The separate
           texture spin rolls backward along the inner wall and reverses
           with each recoil; complete turns keep the loop seamless. -->
      <g transform="translate(800 980) scale(219 193)">
        <g class="animated-about-logo__orbit">
          <g transform="translate(0 1)">
            <g class="animated-about-logo__counter">
              <g transform="scale(.0045662100456621 .0051813471502591) translate(-800 -1173)">
                <g :filter="`url(#${clipId}-shadow)`">
                  <g v-if="ballLayers" :clip-path="`url(#${clipId}-ball)`" style="isolation: isolate">
                    <image :href="ballLayers.light" x="546" y="916" width="508" height="514" />
                    <g style="mix-blend-mode: soft-light">
                      <g transform="translate(800 1173) scale(254 257)">
                        <g class="animated-about-logo__spin">
                          <image :href="ballLayers.grain" x="-1" y="-1" width="2" height="2" />
                        </g>
                      </g>
                    </g>
                  </g>
                  <image v-else :href="logo" width="1600" height="1600" :clip-path="`url(#${clipId}-ball)`" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.animated-about-logo { display: block; }
.animated-about-logo__orbit, .animated-about-logo__counter, .animated-about-logo__spin {
  transform-origin: 0 0;
  animation: brand-roll-sparse 9.8s linear infinite;
  animation-play-state: paused;
}
.animated-about-logo__counter, .animated-about-logo__spin { --roll-direction: -1; }
.is-running .animated-about-logo__orbit,
.is-running .animated-about-logo__counter,
.is-running .animated-about-logo__spin { animation-play-state: running; }
@media (prefers-reduced-motion: reduce) {
  .animated-about-logo__orbit, .animated-about-logo__counter, .animated-about-logo__spin { animation: none; }
  .animated-about-logo__layers { display: none; }
}
</style>
