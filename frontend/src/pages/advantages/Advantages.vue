<template>
  <section ref="section" class="advantages">
    <div class="advantages__media" aria-hidden="true">
      <ProgressiveBackground :src="stonesImage" :preview="previews.stones" />
    </div>

    <div class="advantages__panel">
      <ProgressiveBackground :src="backgroundImageHorizontal" :preview="previews.texture" size="auto 100%" position="right center" class="advantages__background" />
      <div class="advantages__inner">
        <h1 class="advantages__title h1 title-wrap mt-3" :style="{ color: 'var(--blue-primary)' }">ПРЕИМУЩЕСТВА</h1>

        <ul class="advantages__list">
          <li v-for="(item, i) in ADVANTAGES.items" :key="i" class="advantages__item">
            <h3 class="text-lg mb-2">{{ item.title }}</h3>
            <p class="text-md stack">{{ item.text }}</p>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import ProgressiveBackground from "@/components/ui/ProgressiveBackground.vue";
import previews from "@/assets/previews/placeholders.json";
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { ADVANTAGES } from '@/assets/data/content'
import stonesImage from '@/assets/images/Stones.webp'
import backgroundImageHorizontal from '@/assets/images/background-texture.webp'
// import backgroundImageVertical from '@/assets/images/background-texture-vertical.png'

const section = ref<HTMLElement>()
let frame = 0
let observer: ResizeObserver | undefined
function fitSpacing() {
  frame = 0
  const host = section.value
  if (!host) return
  host.classList.remove('advantages--fit')
  if (!matchMedia('(min-width: 1051px)').matches) return
  const inner = host.querySelector<HTMLElement>('.advantages__inner')!
  const last = host.querySelector('.advantages__list')?.lastElementChild
  if (!last) return
  const target = parseFloat(getComputedStyle(host).minHeight)
  const requiredHeight = () => last.getBoundingClientRect().bottom
    - inner.getBoundingClientRect().top + parseFloat(getComputedStyle(inner).paddingBottom)
  const excess = requiredHeight() - target
  if (excess <= 1 || excess > Math.min(96, target * .15)) return
  // Use About's existing copy insets and paragraph rhythm, not compressed
  // type or smaller title/footer gaps. Keep this only if it fits naturally.
  host.classList.add('advantages--fit')
  if (requiredHeight() > target + 1) host.classList.remove('advantages--fit')

}
function scheduleFit() {
  if (!frame) frame = requestAnimationFrame(fitSpacing)
}
onMounted(() => {
  window.addEventListener('resize', scheduleFit)
  document.fonts.addEventListener('loadingdone', scheduleFit)
  observer = new ResizeObserver(scheduleFit)
  section.value?.querySelectorAll('h1, h3, p').forEach(node => observer!.observe(node))
  scheduleFit()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
  window.removeEventListener('resize', scheduleFit)
  document.fonts.removeEventListener('loadingdone', scheduleFit)
})
</script>

<style scoped>
.advantages {
  --header: #2b6a86;
  --fg: #141414;

  --rhythm: clamp(18px, 2.4vw, 26px);
  --content-max: 740px;

  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100vh;
  min-height: 100svh;
  min-height: var(--section-viewport-height, 100dvh);
  width: 100%;
  overflow: hidden;
}

.advantages__title {
  padding-top: 0.75rem;
  margin-bottom: 2rem;
}

@media (max-width: 960px) {

}

.advantages__panel {
  padding-right: 3rem;
}

.advantages__background { z-index: -1; }
.advantages__panel { isolation: isolate; }
.advantages__media {
  position: relative;
  width: 100%;
  background: center / cover no-repeat;
  min-height: 320px;
}

.advantages__panel {
  color: var(--fg);
  display: grid;
  position: relative;
}

.advantages__panel{
  background-repeat: no-repeat;
  background-position: right center;
  background-size: auto 100%;
}


.advantages__panel::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.advantages__inner {
  align-self: stretch;
  height: 100%;
  display: grid;
  grid-template-rows: auto 1fr;
  padding-top: var(--rhythm);
  padding-bottom: var(--section-footer-space);
  padding-inline: clamp(20px, 3.2vw, 36px);
  margin-left: clamp(8px, 2.2vw, 24px);
  justify-items: start;
}

.advantages__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  row-gap: var(--rhythm);
  align-content: start;
  min-height: 0;
  row-gap: clamp(12px, 2vw, 26px);
}

@media (max-width: 960px) {
  .advantages {
    grid-template-columns: 1fr;
  }

  .advantages__media {
    order: 1;
    background-size: cover;
    background-position: 50% calc(100% - 30%);
    height: 45vh;
    background-repeat: no-repeat;
  }

  .advantages__panel {
    order: 2;
    padding-bottom: 0;
    padding-right: 0;
  }

  .advantages__inner {
    margin: 0 auto;
    padding-inline: clamp(16px, 4vw, 24px);
    --content-max: 720px;
  }

  .advantages__title {
    margin-top: 1rem;
    margin-bottom: 2rem;
    padding-bottom: 0;
  }

  .advantages__list {
    row-gap: 2rem;
  }
}

@media (min-width: 961px) {
  .advantages__list {
    margin-top: 0;
    row-gap: var(--rhythm);
  }
}

@media (min-width: 961px) {
  .advantages {
    grid-template-columns: 0.4fr 0.6fr;
  }
}

@media (min-width: 1920px) {
  .advantages {
    max-width: 1920px;
    margin-inline: auto;
    min-height: min(var(--section-viewport-height, 100dvh), 1080px);
  }

  .advantages__inner {
    height: auto;
    grid-template-rows: auto auto;
    align-content: start;
  }

  .advantages__list {
    min-height: 0;
    max-width: var(--content-max);
    align-content: start;
    row-gap: var(--rhythm);
  }
}
/* Match About's 40px/20px desktop copy insets and 22px paragraph rhythm.
   The heading gap, footer space, fonts and 40/60 split stay unchanged. */
@media (min-width: 1051px) {
  .advantages--fit .advantages__panel { padding-right: 0; }
  .advantages--fit .advantages__inner {
    margin-left: 0;
    padding-inline: 40px 20px;
  }
  .advantages--fit .advantages__list { row-gap: 22px; }
}

</style>
