<template>
  <section class="hero">
    <SceneBackground kind="water" :fallback="heroBg" />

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
import SceneBackground from '@/components/ui/SceneBackground.vue'
import ContactCta from '@/components/ui/ContactCta.vue'
import heroBg from '@/animations/assets/hero-water-fallback.jpg'


const baseUrl = import.meta.env.VITE_APP_API_BASE_URL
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

/* Reserve the full screen only for Safari's document-scrolling mode.
   Put the extra space below the composition to retain title/CTA positions. */
:global(html.safari-document-scroll .hero) {
  min-height: 100lvh;
  padding-bottom: calc(34svh + 100lvh - 100svh);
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

<style scoped>
.hero__cta :deep(.contact-cta > .open-cta),
.hero__cta :deep(.open-cta) {
  transition: transform 180ms ease-out, background 200ms ease, color 200ms ease;
}
.hero__cta :deep(.open-cta.is-water-pressed:not(:disabled)) {
  transform: translateY(5px) scale(.97);
  transition-duration: 90ms;
}
@media (prefers-reduced-motion: reduce) {
  .hero__cta :deep(.open-cta.is-water-pressed:not(:disabled)) {
    transform: none;
  }
}
</style>
