<template>
  <section
    class="homepage relative min-h-[100svh] w-full overflow-hidden text-white"
    :class="{ 'homepage--expanded-safari': expandedSafariHome }"
    aria-label="Home"
  >
    <RecordedTop />

    <div
      class="home-scene-overlay absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/60 via-black/30 to-transparent z-0"
    ></div>

    <FirstPageHeader />
    <div
      class="home-container relative z-10 mx-auto w-full min-h-[inherit] grid grid-rows-[auto,1fr,auto] gap-0"
      :style="{
        paddingTop: 'var(--home-top)',
        paddingBottom: 'var(--home-bottom)',
      }"
    >
      <div class="home-intro flex flex-col gap-4 items-center lg:items-end">
        <h1
          class="max-w-[95%] sm:max-w-[37.5rem] md:max-w-[43.75rem] text-center lg:text-right font-serif leading-tight mt-40 lg:mt-20 mb-44 lg:mb-48"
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
      <div class="home-bottom" aria-label="Service categories">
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
import { usesExpandedSafariHome } from "@/utils/homeLayout";
const expandedSafariHome = usesExpandedSafariHome(navigator.userAgent, usesDocumentScroll);
const tags = ["Бухгалтерия", "Налоги", "Кадры", "Документы"];
const baseUrl = import.meta.env.VITE_APP_API_BASE_URL;

</script>

<style scoped>
section[aria-label="Home"] {
  --home-layout-height: max(32.5rem, 100svh);
  --home-top: calc(var(--home-layout-height) * 0.31);
  /* Match the vertical composition without lifting labels on wider screens. */
  --home-bottom: calc(clamp(1.25rem, 5.5svh, 3rem) + env(safe-area-inset-bottom, 0px));
  min-height: var(--home-layout-height);
  position: relative;
}

[aria-label="Home"] > .mx-auto {
  min-height: inherit;
}

/* The section itself reserves the full screen, so the following section
   cannot appear beneath a merely oversized background. */
:global(html.safari-document-scroll .homepage) {
  min-height: max(32.5rem, 100lvh);
  background-color: var(--intro-background);
}

/* Preserve the previous foreground layout while the backdrop fills Home. */
:global(html.safari-document-scroll .homepage > .home-container) {
  min-height: var(--home-layout-height);
}

/* Only the narrow iPhone layout in Safari 26+ uses the expanded backdrop for
   foreground positions too. Keep old Safari, standalone apps, wider layouts
   and every other browser on their existing small-viewport composition. */
@media (max-width: 767px) {
  .homepage.homepage--expanded-safari {
    --home-layout-height: max(32.5rem, 100lvh);
    --home-bottom: calc(clamp(1.25rem, 5.5lvh, 3rem) + env(safe-area-inset-bottom, 0px));
  }

  :global(html.safari-document-scroll .homepage.homepage--expanded-safari > .home-container) {
    min-height: max(32.5rem, 100lvh);
    grid-template-rows: minmax(min-content, calc(var(--home-layout-height) * 0.32)) minmax(6rem, 1fr) auto;
  }
}


h1 {
  font-weight: 100;
  font-size: clamp(1.25rem, calc(0.625rem + 3.7vw), 3rem);
}

/* Use continuous sizes across the CTA's 420px and heading's tablet
   breakpoints, including padding so the button does not jump either. */
.button__cta :deep(.contact-cta > .open-cta) {
  font-size: clamp(0.875rem, calc(0.704562rem + 0.8523vw), 1.375rem);
  padding-block: clamp(0.6875rem, calc(0.5rem + 0.9375vw), 1.25rem);
  padding-inline: clamp(1rem, calc(5px + 3.4375vw), 2.5rem);
}

.home-business-phrase {
  white-space: nowrap;
}

.home-directions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: clamp(4px, 1.5vw, 0.75rem);
  color: rgba(255, 255, 255, 0.65);
  cursor: default;
}

.home-bottom .tag {
  font-size: clamp(var(--text-xs), calc(0.75rem + 0.625vw), 1.25rem);
  white-space: nowrap;
  flex-shrink: 0;
  font-weight: 300;
}

/* Keep the same vertical anchors when zoom crosses the layout breakpoint.
   Only horizontal alignment changes between centered and desktop layouts. */
.home-container {
  grid-template-rows: minmax(min-content, calc(var(--home-layout-height) * 0.32)) minmax(6rem, 1fr) auto;
  grid-template-columns: minmax(0, 1fr);
}

.home-intro {
  display: contents;
}

.home-intro h1 {
  grid-row: 1;
  margin: 0;
  justify-self: center;
  align-self: start;
}

.button__cta {
  grid-row: 2;
  justify-self: center;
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

@media (min-width: 1024px) {
  .home-intro h1,
  .button__cta {
    justify-self: end;
  }
}

@media (max-width: 1023px) {
  :deep(.recorded-top__frame) {
    top: calc(50% - 2svh);
  }
}
</style>
