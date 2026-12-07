<template>
  <section
    class="homepage relative min-h-[100svh] w-full overflow-hidden text-white"
    aria-label="Home"
  >
    <RecordedTop />

    <div
      class="home-scene-overlay absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/60 via-black/30 to-transparent z-0"
    ></div>
    <div v-if="usesDocumentScroll" class="home-browser-shade" aria-hidden="true"></div>

    <FirstPageHeader />
    <div
      class="home-container relative z-10 mx-auto w-full min-h-[inherit] grid grid-rows-[auto,1fr,auto] gap-0"
      :style="{
        paddingTop: 'calc(var(--home-top) + env(safe-area-inset-top, 0px))',
        paddingBottom: 'var(--home-bottom)',
      }"
    >
      <div class="home-intro flex flex-col gap-4 items-center lg:items-end">
        <h1
          class="max-w-[95%] sm:max-w-[600px] md:max-w-[700px] text-center lg:text-right font-serif text-[clamp(22px,6.4vw,28px)] leading-tight sm:text-3xl md:text-4xl lg:text-5xl mt-40 lg:mt-20 mb-44 lg:mb-48"
        >
          <span class="block">ПОРЯДОК В ЦИФРАХ,</span>
          <span class="block home-business-phrase">РАВНОВЕСИЕ В БИЗНЕСЕ</span>
        </h1>
        <div class="button__cta">
          <ContactCta
            label="ЗАПИСАТЬСЯ НА КОНСУЛЬТАЦИЮ"
            :base-url="baseUrl"
            :openBtnBg="'var(--blue-primary)'"
            :openBtnText="'var(--white)'"
          />
        </div>
      </div>
      <div class="home-spacer" aria-hidden="true"></div>
      <div class="pb-3 home-bottom" aria-label="Service categories">
        <div
          class="home-directions"
        >
          <span v-for="t in tags" :key="t" class="tag whitespace-nowrap">{{ t }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import RecordedTop from "@/components/ui/RecordedTop.vue";
import FirstPageHeader from "@/components/layout/FirstPageHeader.vue";
import ContactCta from "@/components/ui/ContactCta.vue";
import { usesDocumentScroll } from "@/utils/pageScroll";
const tags = ["Бухгалтерия", "Налоги", "Кадры", "Документы"];
const baseUrl = import.meta.env.VITE_APP_API_BASE_URL;

</script>

<style scoped>
section[aria-label="Home"] {
  --home-top: clamp(112px, 18vh, 220px);
  --home-bottom: clamp(20px, 6vh, 56px);
  min-height: 100svh;
  position: relative;
}

[aria-label="Home"] > .mx-auto {
  min-height: inherit;
}

/* The section itself reserves the full screen, so the following section
   cannot appear beneath a merely oversized background. */
:global(html.safari-document-scroll .homepage) {
  min-height: 100lvh;
  background-color: var(--intro-background);
}

/* Preserve the previous foreground layout while the backdrop fills Home. */
:global(html.safari-document-scroll .homepage > .home-container) {
  min-height: 100svh;
}

/* Anchor to the full Home backdrop (100lvh), including the area behind
   Safari's lower toolbar. A broad, faint gradient scrolls with the scene. */
.home-browser-shade {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: calc(clamp(160px, 24lvh, 260px) + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(to bottom,
    transparent,
    color-mix(in srgb, var(--safari-edge-color) 2%, transparent) 25%,
    color-mix(in srgb, var(--safari-edge-color) 7%, transparent) 55%,
    color-mix(in srgb, var(--safari-edge-color) 13%, transparent) 80%,
    color-mix(in srgb, var(--safari-edge-color) 16%, transparent));
  pointer-events: none;
}

h1 {
  font-weight: 100;
}

.home-business-phrase {
  white-space: nowrap;
}

.home-directions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: clamp(4px, 1.5vw, 12px);
  color: rgba(255, 255, 255, 0.65);
  cursor: default;
}

.home-bottom .tag {
  font-size: min(var(--text-sm), 3.2vw);
  white-space: nowrap;
  flex-shrink: 0;
  font-weight: 300;
}

@media (max-width: 1023px) and (max-height: 700px) {
  .button__cta {
    margin-top: -6rem;
    padding-bottom: 4rem;
  }
}

/* Anchor desktop content to the screen rather than zoom-dependent text margins. */
@media (min-width: 1024px) {
  .home-container {
    padding-top: calc(31svh + env(safe-area-inset-top, 0px)) !important;
    grid-template-rows: 32svh 1fr auto;
    grid-template-columns: minmax(0, 1fr);
  }

  .home-intro {
    display: contents;
  }

  .home-intro h1 {
    grid-row: 1;
    margin: 0;
    justify-self: end;
    align-self: start;
  }

  .button__cta {
    grid-row: 2;
    justify-self: end;
    align-self: start;
    margin: 0;
    padding: 0;
  }

  .home-spacer {
    display: none;
  }

  .home-bottom {
    grid-row: 3;
  }
}

@media (max-width: 1023px) {
  .home-intro h1 {
    position: relative;
    top: -clamp(16px, 3svh, 28px);
  }

  section[aria-label="Home"] {
    --home-top: clamp(80px, 14vh, 140px);
    --home-bottom: clamp(8px, 3.5vh, 28px);
  }

  video,
  [class*="bg-cover"] {
    object-position: 10.5% center !important;
    background-position-x: 10.5% !important;
  }
}
</style>
