<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { usesDocumentScroll } from "@/utils/pageScroll";
import YandexMap from "@/components/features/YandexMap.vue";
import { CONTACTS } from "@/assets/data/content";
import { isValidPhone, formatPhone } from "@/utils/phone";
import { isValidEmail } from "@/utils/email";

const section = ref<HTMLElement | null>(null);
let viewport: VisualViewport | null = null;
let resizeObserver: ResizeObserver | undefined;
let frame = 0;

function updateBottomInset() {
  frame = 0;
  const scroller = section.value?.closest<HTMLElement>('.pages');
  if (!section.value || !scroller || !viewport) return;
  // The nested scroller can extend behind Safari's toolbar. Reserve only
  // the obscured area, without adding a fixed toolbar-sized gap elsewhere.
  // Pinch zoom should not change the document's layout.
  const bottom = usesDocumentScroll ? document.documentElement.clientHeight : scroller.getBoundingClientRect().bottom;
  const inset = Math.abs(viewport.scale - 1) < 0.01
    ? Math.max(0, bottom - viewport.offsetTop - viewport.height)
    : 0;
  section.value.style.setProperty('--contacts-bottom-inset', `${inset}px`);
}

function scheduleBottomInset() {
  if (!frame) frame = requestAnimationFrame(updateBottomInset);
}

onMounted(() => {
  viewport = window.visualViewport;
  viewport?.addEventListener('resize', scheduleBottomInset);
  viewport?.addEventListener('scroll', scheduleBottomInset);
  window.addEventListener('resize', scheduleBottomInset);
  const scroller = section.value?.closest('.pages');
  if (scroller) {
    resizeObserver = new ResizeObserver(scheduleBottomInset);
    resizeObserver.observe(scroller);
  }
  updateBottomInset();
});

onUnmounted(() => {
  viewport?.removeEventListener('resize', scheduleBottomInset);
  viewport?.removeEventListener('scroll', scheduleBottomInset);
  window.removeEventListener('resize', scheduleBottomInset);
  resizeObserver?.disconnect();
  cancelAnimationFrame(frame);
});
</script>

<template>
  <section ref="section" class="contacts-section">
    <div class="contacts container">
      <div class="contacts__map">
        <YandexMap :width="'100%'" :height="'var(--contacts-map-h)'" :controls="['zoomControl']" :openBalloon="false" />
      </div>

      <div class="contacts__content">
        <h1 class="h1 contacts__title" :style="{ color: 'var(--blue-primary)' }">
          КОНТАКТЫ
        </h1>

        <div class="contacts__details">
          <div class="contacts__row">
            <div class="contacts__label">АДРЕС:</div>
            <div class="contacts__value">{{ CONTACTS.address }}</div>
          </div>

          <div class="contacts__row">
            <div class="contacts__label">ЭЛ. ПОЧТА:</div>
            <div class="contacts__value">
              <a v-if="isValidEmail(CONTACTS.email)" class="contacts__link" :href="`mailto:${CONTACTS.email}`">
                {{ CONTACTS.email }}
              </a>
            </div>
          </div>

          <div class="contacts__row">
            <div class="contacts__label">ТЕЛЕФОН:</div>
            <div class="contacts__value contacts__phones">
              <template v-for="phone in CONTACTS.phones" :key="phone">
                <a v-if="isValidPhone(phone)" class="contacts__link" :href="`tel:${formatPhone(phone)}`">
                  {{ phone }}
                </a>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="h2 contacts__tagline">КОМПЛЕКСНОЕ СОПРОВОЖДЕНИЕ ВАШЕГО БИЗНЕСА</div>
  </section>
</template>

<style scoped>
.contacts-section {
  padding-top: var(--section-title-top);
  overflow-x: clip;
  --contacts-map-h: clamp(16.25rem, 40vh, 26.25rem);
}

@media (max-width: 800px) {
  .contacts-section {
    padding-top: var(--section-title-top);
  }
}

.contacts {
  display: grid;
  grid-template-columns: clamp(22.5rem, 45vw, 38.75rem) minmax(0, 1fr);
  gap: 1.75rem 2.5rem;
  align-items: start;
  overflow-x: clip;
  grid-template-areas: "map content";
  padding-bottom: 0;
}

.contacts>* {
  min-width: 0;
}

.contacts__map {
  background: var(--white);
  touch-action: none;
  width: 100%;
  height: var(--contacts-map-h);
  overflow: hidden;
}

.contacts__map :deep(.ymap-wrap) {
  height: var(--contacts-map-h);
}

.contacts__map :deep(.ymap-box) {
  height: var(--contacts-map-h) !important;
}

.contacts__content {
  grid-area: content;
  min-width: 0;
  min-height: 0;
  overflow-y: visible;
  padding-bottom: 0.75rem;
}

@media (max-width: 800px) {
  .contacts-section {
    --contacts-mobile-gap: var(--section-footer-space);
  }

  .contacts {
    grid-template-columns: 1fr;
    gap: var(--contacts-mobile-gap);
    grid-template-areas:
      "content"
      "map";
  }

  .contacts__map {
    padding-top: 0;
  }

  .contacts__content { padding-bottom: 0; }

  .contacts__details {
    display: grid;
    /* Two text edges include extra line-box leading; compensate visually. */
    gap: calc(var(--contacts-mobile-gap) - var(--text-md) * .5);
  }

  .contacts__details .contacts__label {
    line-height: calc(var(--text-md) * 1.5);
  }

  /* Match the map-to-tagline spacing; remove the old row padding. */
  .contacts__details > .contacts__row { padding-block: 0; }
}

.contacts__title {
  margin-bottom: 2rem;
}

@media (max-width: 800px) {
  .contacts__title {
    margin-bottom: 1rem;
  }
}

.contacts__row {
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr);
  gap: 0.625rem 1.125rem;
  align-items: start;
  padding: 0.9375rem 0;
}

/* The title already supplies the shared 2rem gap. */
.contacts__details > .contacts__row:first-child {
  padding-top: 0;
}

.contacts__label {
  font-size: var(--text-lg);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.contacts__value {
  line-height: 1.5;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.contacts__phones {
  display: grid;
  gap: 0.5rem;
}

.contacts__link {
  display: inline-block;
  text-decoration: underline;
  text-underline-offset: 2px;
  text-decoration-thickness: 1px;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.contacts__link:hover {
  opacity: 0.85;
}

.contacts__tagline {
  padding: var(--section-footer-space) var(--pad-x);
  padding-bottom: calc(var(--section-footer-space) + var(--contacts-bottom-inset, 0px));
  text-align: center;
  letter-spacing: 0.04em;
  opacity: 0.9;
  word-break: break-word;
}

:global(html.safari-document-scroll .contacts__tagline) {
  padding-bottom: calc(var(--section-footer-space) + max(env(safe-area-inset-bottom, 0px), var(--contacts-bottom-inset, 0px)));
}

@media (min-width: 801px) {
  .contacts-section {
    height: 100svh;
    min-height: unset;

    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;

    --contacts-map-h: 100%;
  }

  .contacts {
    height: 100%;
    /* Constrain the row itself, not just its children: percentage map heights
       and its optical top offset must not grow an implicit auto-sized row. */
    grid-template-rows: minmax(0, 1fr);
    align-items: stretch;
    padding-bottom: 0;
    min-height: 0;
  }

  .contacts__map {
    /* Align with the visible capitals, below the heading font's ascender space. */
    --map-title-offset: calc(var(--h1) * .2);
    margin-top: var(--map-title-offset);
    height: calc(100% - var(--map-title-offset));
    min-height: 0;
  }

  .contacts__map :deep(.ymap-wrap) {
    height: 100%;
  }

  .contacts__map :deep(.ymap-box) {
    height: 100% !important;
  }

  .contacts__content {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding-bottom: 0;
  }

  .contacts__title {
    flex: 0 0 auto;
  }

  .contacts__details {
    flex: 1 1 auto;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  .contacts__tagline {
    height: auto;
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    font-size: clamp(1.375rem, 3vw, 3.25rem);
  }

  .contacts__row {
    display: block;
    padding: clamp(0.75rem, 1.6vh, 1.125rem) 0;
  }

  .contacts__label {
    display: block;
    margin-bottom: 0.5rem;
    letter-spacing: 0.02em;
  }

  .contacts__value {
    display: block;
    line-height: 1.55;
  }

  .contacts__phones {
    display: grid;
    gap: 6px;
  }
}
</style>
