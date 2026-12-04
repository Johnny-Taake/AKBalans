<template>
  <section class="hero">
    <video
      autoplay muted loop playsinline webkit-playsinline
      :controls="false"
      disablepictureinpicture
      disableremoteplayback
      controlslist="nodownload nofullscreen noremoteplayback"
      aria-hidden="true"
      tabindex="-1"
      @error="handleVideoError"
      class="hero__video background-video"
      :poster="heroBg"
    >
      <source :src="backgroundVideo" type="video/mp4">
    </video>
    <div v-if="videoError" class="hero__image" :style="{ backgroundImage: `url(${heroBg})` }">
    </div>

    <div class="hero__inner">
      <h1 class="hero__title" >
        ПОМОГАЕМ ВЫСТРАИВАТЬ<span class="br br--narrow"></span>
        СТРУКТУРУ<span class="br br--wide"></span>
        И СДАВАТЬ<span class="br br--narrow"></span>
        ОТЧЕТНОСТЬ ВОВРЕМЯ
      </h1>
    </div>
    <ContactCta :label="'ЗАПИСАТЬСЯ НА КОНСУЛЬТАЦИЮ'" :base-url="baseUrl" class="hero__cta" :openBtnBg="'var(--blue-primary)'" :openBtnText="'var(--white)'" />
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ContactCta from '@/components/ui/ContactCta.vue'
import heroBg from '@/assets/images/background-hero.jpg'
import backgroundVideo from '@/assets/videos/background-water.mov'

const baseUrl = import.meta.env.VITE_APP_API_BASE_URL
const videoError = ref(false)

const handleVideoError = () => {
  videoError.value = true
}

</script>

<style scoped>
.hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 100svh;
  --puddle-x: 50%;
  --puddle-y: 60%;
  display: grid;
  grid-template-rows: auto minmax(24px, 1fr) auto;
  justify-items: center;
  padding: max(20svh, 100px) max(16px, 4vw) 34svh;
}

.hero__video,
.hero__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--puddle-x) var(--puddle-y);
}

.hero__inner {
  width: min(100%, max(960px, 75vw));
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  z-index: 1;
}

.hero__title {
  z-index: 1;
  margin: 0 auto;
  text-align: center;
  font-family: 'Cormorant Garamond', serif;
  font-weight: 600;
  font-size: clamp(27px, 2.8vw, 44px);
  line-height: 1.2;
  color: var(--white);
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: normal;
  -webkit-hyphens: auto;
  hyphens: auto;
}

.br {
  display: none;
}

@media (max-width: 480px) {
  .br--narrow {
    display: block;
  }
}

@media (min-width: 481px) {
  .br--wide {
    display: block;
  }
}

.hero__cta {
  grid-row: 3;
  max-width: 100%;
  z-index: 2;
}

.hero__cta :deep(.open-cta) {
  white-space: normal;
  overflow-wrap: anywhere;
}

/* Keep the composition proportional on very wide layout viewports. */
@media (min-width: 1600px) {
  .hero__title {
    font-size: 2.75vw;
  }

  .hero__cta :deep(.open-cta) {
    font-size: max(22px, 1.375vw);
    padding: 1.25vw 2.5vw;
  }
}
</style>
