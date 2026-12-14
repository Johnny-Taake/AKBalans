<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";
import ProgressiveBackground from "@/components/ui/ProgressiveBackground.vue";
import previews from "@/assets/previews/placeholders.json";
import type { About } from "@/types";
import AnimatedAboutLogo from "@/components/ui/AnimatedAboutLogo.vue";
import backgroundImage from "@/assets/images/background-texture.webp";

defineProps<{ data: About }>();

const section = ref<HTMLElement>();
const separateStats = ref(false);
let layoutFrame = 0;
let layoutObserver: ResizeObserver | undefined;

function measureLayout() {
  layoutFrame = 0;
  const host = section.value;
  if (!host) return;
  if (!matchMedia('(min-width: 1051px)').matches) {
    separateStats.value = false;
    return;
  }
  const left = host.querySelector<HTMLElement>('.about__left')!;
  const text = host.querySelector<HTMLElement>('.about__text')!;
  const stats = host.querySelector<HTMLElement>('.about__stats')!;
  const title = host.querySelector<HTMLElement>('.about__title')!;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const paragraphsHeight = [...text.children].reduce((sum, p) => sum + p.getBoundingClientRect().height, 0);
  const paragraphGaps = Math.max(0, text.children.length - 1);
  // Measure intrinsic paragraph heights, independent of distributed spacing.
  const leftStyle = getComputedStyle(left);
  const copyHeight = parseFloat(leftStyle.paddingTop) + title.getBoundingClientRect().height
    + 2 * rem + paragraphsHeight
    + paragraphGaps * 1.375 * rem
    + parseFloat(leftStyle.paddingBottom);
  const viewportHeight = parseFloat(getComputedStyle(host).minHeight);
  const nextSeparate = copyHeight + stats.getBoundingClientRect().height > viewportHeight + 1;
  if (separateStats.value !== nextSeparate) {
    separateStats.value = nextSeparate;
    scheduleLayout();
    return;
  }
  if (nextSeparate) {
    const artwork = host.querySelector<SVGSVGElement>('.about__image')!;
    // SVG's visible triangle ends at y=1435 within the square 1600 viewBox.
    const rect = artwork.getBoundingClientRect();
    const renderedSize = Math.min(rect.width, rect.height);
    const artworkBottom = rect.top + (rect.height - renderedSize) / 2 + renderedSize * 1435 / 1600;
    // Fill toward the artwork only while paragraph spacing remains comparable
    // to the neighbouring Advantages section (at most 2rem per gap).
    const height = Math.min(paragraphsHeight + paragraphGaps * 2 * rem,
      Math.max(0, artworkBottom - text.getBoundingClientRect().top));
    host.style.setProperty('--about-copy-height', `${height}px`);
    // The full-screen row includes empty space below the centred artwork.
    // Remove that extra tail before applying the statistics' symmetric padding.
    const contentBottom = Math.max(artworkBottom, text.getBoundingClientRect().bottom);
    const unusedTail = Math.max(0, left.getBoundingClientRect().bottom - contentBottom);
    host.style.setProperty('--about-stats-overlap', `${unusedTail}px`);
  } else {
    host.style.removeProperty('--about-copy-height');
    host.style.removeProperty('--about-stats-overlap');
  }
}

function scheduleLayout() {
  if (!layoutFrame) layoutFrame = requestAnimationFrame(measureLayout);
}

onMounted(() => {
  layoutObserver = new ResizeObserver(scheduleLayout);
  section.value?.querySelectorAll('.about__title, .about__text, .about__stats, .about__image')
    .forEach(el => layoutObserver!.observe(el));
  window.addEventListener('resize', scheduleLayout);
  document.fonts.addEventListener('loadingdone', scheduleLayout);
  scheduleLayout();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(layoutFrame);
  layoutObserver?.disconnect();
  window.removeEventListener('resize', scheduleLayout);
  document.fonts.removeEventListener('loadingdone', scheduleLayout);
});
</script>

<template>
  <main class="aboutpage">
    <section ref="section" class="about" :class="{ 'about--separate-stats': separateStats }">
      <ProgressiveBackground :src="backgroundImage" :preview="previews.texture" class="about__background" />
      <div class="about__topline" aria-hidden="true"></div>

      <div class="about__inner">
        <div class="about__left">
          <h1 class="about__title h1 title-wrap mb-8">О КОМПАНИИ</h1>
          <div class="about__text text-md">
            <p v-for="(p, i) in data.articles" :key="i">{{ p }}</p>
          </div>
        </div>

        <div class="about__right">
          <AnimatedAboutLogo class="about__image" />
        </div>

        <div class="about__stats">
          <div class="aboutstats__item">
            <div class="aboutstats__value">100+</div>
            <div class="aboutstats__label">КОМПАНИЙ В ПОРТФОЛИО</div>
          </div>

          <div class="aboutstats__item">
            <div class="aboutstats__value">20</div>
            <div class="aboutstats__label">ЛЕТ ОПЫТА</div>
          </div>

          <div class="aboutstats__item">
            <div class="aboutstats__value">24/7</div>
            <div class="aboutstats__label">КЛИЕНТСКАЯ ПОДДЕРЖКА</div>
          </div>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.about__background { z-index: -1; }
.about {
  isolation: isolate;
  --about-line: rgba(0, 0, 0, 0.08);
  --header-h: var(--app-header-h, 5rem);
  position: relative;
  color: var(--black);
  overflow: hidden;
  min-height: max(45rem, var(--section-viewport-height, 100dvh));
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.about__inner {
  max-width: 82.5rem;
  margin: 0 auto;
  min-height: inherit;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: minmax(32.5rem, 1fr) auto;
  grid-template-areas: "left right" "stats stats";
  padding: 0;
}

.about__left {
  grid-area: left;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 3rem 1.25rem 0 2.5rem;
  min-height: 0;
  overflow: hidden;
}

.about__right {
  grid-area: right;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  align-self: end;
  padding: 3rem 2rem 0 5px;
  min-height: 0;
}

.about__stats {
  --stats-pad-block: var(--section-footer-space);
  --pad-inline: clamp(0.75rem, 4vw, 2.5rem);
  --gap: clamp(0.5rem, 2.5vw, 1.5rem);

  grid-area: stats;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13.75rem, 1fr));
  align-items: center;
  justify-items: center;
  gap: var(--gap);

  padding-block: var(--stats-pad-block);
  padding-inline: var(--pad-inline);
}

@media (max-height: 800px) {
  .about__stats {
    --gap: clamp(6px, 1.5vh, 1rem);
  }

  .aboutstats__value {
    font-size: clamp(2.25rem, 5.5vw, 3.5rem);
  }
}

@media (min-width: 1600px) and (min-height: 900px) {
  .about__stats {
    --gap: clamp(0.75rem, 2vw, 1.25rem);
  }
}

.about__topline {
  position: absolute;
  inset-inline: 0;
  top: 0;
  height: 6px;
  background: var(--about-line);
}

.about__title {
  color: var(--blue-primary);
}

.about__text {
  display: grid;
  gap: 1.375rem;
  max-width: 62ch;
  color: var(--black);
  overflow-y: auto;
  padding-right: 0.625rem;
}

.about__text :deep(p) {
  color: var(--black);
}

.about__text::-webkit-scrollbar {
  width: 6px;
}

.about__text::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.05);
  border-radius: 3px;
}

.about__text::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}

.about__text::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.3);
}

.about__image {
  width: 100%;
  height: auto;
  max-height: calc(100% - 3rem);
  object-fit: contain;
  /* The SVG has 165 transparent units below its 1435-unit base.
     Exclude that empty strip from spacing without scaling the artwork. */
  margin-bottom: max(-3.625rem, -10.3125%);
  user-select: none;
  pointer-events: none;
}

.aboutstats__item {
  text-align: center;
}

.aboutstats__value {
  font-family: "Inter", sans-serif;
  font-size: clamp(3rem, 6vw, 4.5rem);
  line-height: 1;
  font-weight: 300;
  letter-spacing: 0.02em;
  margin-bottom: 0.75rem;
  color: var(--black);
}

.aboutstats__label {
  font-size: var(--text-sm);
  letter-spacing: 0.05em;
  text-transform: uppercase;
  line-height: 1.4;
  color: #0a0a0a;
  font-weight: 500;
}

@media (width < 1051px) {
  .about {
    height: auto;
  }

  .about__title {
    padding-top: 1.5rem;
  }

  .about__inner {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
    grid-template-areas: "left" "right" "stats";
    gap: 1.5rem;
  }

  .about__left {
    padding: 1.5rem 1rem 0 1rem;
    overflow: visible;
  }

  .about__text {
    overflow: visible;
    max-width: 100%;
    gap: 1rem;
    padding-right: 0;
  }

  .about__right {
    order: 2;
    padding: 0 1rem;
    height: auto;
    align-self: auto;
    align-items: center;
  }

  .about__image {
    margin-top: 0;
    max-height: 18.75rem;
    margin-bottom: max(-1.9375rem, -10.3125%);
  }

  .about__stats {
    row-gap: 1rem;
    padding: 1.5rem 1rem;
    justify-items: stretch;
  }

  .aboutstats__label {
    max-width: none;
    white-space: normal;
  }

  .aboutstats__value {
    font-size: 2.625rem;
  }
}

@media (max-width: 730px) {
  .about__stats {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 1051px) {
  .about {
    min-height: var(--section-viewport-height, 100svh);
  }

  .about__inner {
    grid-template-rows: minmax(min-content, 1fr) auto;
  }

  .about__right {
    align-self: center;
  }

  /* Text sets the natural minimum: short windows scroll the whole section
     instead of clipping copy or adding an inner scrollbar. */
  .about__left {
    min-height: auto;
    overflow: visible;
  }

  .about__text {
    overflow: visible;
  }

  .about__image {
    /* Reserve 13rem for the statistics (values, labels and padding), plus
       the illustration's 3rem top inset. The artwork can yield to the copy. */
    max-height: min(35rem, max(12rem, calc(var(--section-viewport-height, 100svh) - 16rem)));
  }

  .about--separate-stats .about__inner {
    grid-template-rows: minmax(var(--section-viewport-height, 100svh), max-content) auto;
  }

  .about--separate-stats .about__image {
    max-height: 35rem;
  }

  .about--separate-stats .about__stats {
    margin-top: calc(-1 * var(--about-stats-overlap, 0px));
  }

  .about--separate-stats .about__title {
    margin-bottom: 1.5rem;
  }

  .about--separate-stats .about__text {
    gap: 0.75rem;
    min-height: var(--about-copy-height, 0px);
    grid-auto-rows: max-content;
    align-content: space-between;
  }
}

</style>
