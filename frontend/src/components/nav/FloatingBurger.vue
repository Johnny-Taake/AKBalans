<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from "vue";
import { useGlassNav } from "@/composables/useGlassNav";
import { useModalState } from "@/composables/useModalState";
import { getPageObserverRoot } from "@/utils/pageScroll";

const { open } = useGlassNav();
const { isAnyModalOpen } = useModalState();

const isNarrowDisplay = ref(false);
const showBelowHome = ref(false);
const hasHeaderBurger = ref(false);

let io: IntersectionObserver | null = null;
let resizeHandler: ((e: UIEvent) => void) | null = null;
let headerEvtHandler: ((e: Event) => void) | null = null;
let markerObserver: MutationObserver | null = null;

function checkNarrowDisplay() {
  isNarrowDisplay.value = window.innerWidth < 768;
}
function readHeaderMarker() {
  hasHeaderBurger.value = document.documentElement.classList.contains("has-header-burger");
}

onMounted(() => {
  checkNarrowDisplay();
  readHeaderMarker();

  headerEvtHandler = (e: Event) => {
    const detail = (e as CustomEvent).detail as { on?: boolean } | undefined;
    if (detail && typeof detail.on === "boolean") hasHeaderBurger.value = detail.on;
    else readHeaderMarker();
  };
  window.addEventListener("header:burger", headerEvtHandler);

  markerObserver = new MutationObserver(readHeaderMarker);
  markerObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  const rootEl = getPageObserverRoot();
  const homeEl = document.querySelector<HTMLElement>("#home");

  if (homeEl) {
    io = new IntersectionObserver(
      (entries) => {
        const inView = entries[0]?.isIntersecting ?? false;
        showBelowHome.value = !inView;
      },
      { root: rootEl, threshold: 0.4 }
    );
    io.observe(homeEl);
  } else {
    showBelowHome.value = true;
  }

  resizeHandler = () => checkNarrowDisplay();
  window.addEventListener("resize", resizeHandler, { passive: true });
});

onBeforeUnmount(() => {
  io?.disconnect();
  resizeHandler && window.removeEventListener("resize", resizeHandler);
  headerEvtHandler && window.removeEventListener("header:burger", headerEvtHandler);
  markerObserver?.disconnect();
});

const shouldShow = computed(() => {
  if (isAnyModalOpen.value) return false;

  if (isNarrowDisplay.value) return true;

  return showBelowHome.value || hasHeaderBurger.value;
});
</script>

<template>
  <button
    v-show="shouldShow"
    :class="{ 'burger-button--below-home': showBelowHome }"
    class="burger-button fixed z-[900] rounded-full
           bg-white/30 backdrop-blur-md backdrop-saturate-150 backdrop-contrast-125
           ring-1 ring-black/10 shadow-[inset_0_0_0_1px_rgba(255,255,255,.45),0_6px_20px_rgba(0,0,0,.20)]
           hover:bg-white/40 active:scale-95 transition text-white
           focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-black/20"
    aria-label="Открыть меню"
    @click="open"
  >
    <span class="sr-only">Открыть меню</span>
    <div class="burger-button__icon mx-auto grid w-5 gap-[4px]">
      <span class="block h-[2px] rounded-full bg-gray-800"></span>
      <span class="block h-[2px] rounded-full bg-gray-800"></span>
      <span class="block h-[2px] rounded-full bg-gray-800"></span>
    </div>
  </button>
</template>

<style scoped>
.burger-button {
  --burger-size: max(clamp(3rem, calc(2.5rem + 0.8vw), 3.125rem), 2.6vw);
  --burger-center-y: calc(var(--header-row-top) + (var(--header-row-height) + var(--header-row-padding-top)) / 2);
  position: fixed;
  width: var(--burger-size);
  height: var(--burger-size);
  top: max(calc(var(--burger-center-y) - var(--burger-size) / 2), env(safe-area-inset-top));
  right: max(clamp(1.5rem, calc(10vw - 4.5rem), 3rem), calc((100vw - 87.5rem) / 2 + 3rem), env(safe-area-inset-right));
  transition: top 180ms ease-out, right 180ms ease-out,
    width 180ms ease-out, height 180ms ease-out,
    background-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
}

.burger-button--below-home {
  /* Section titles start at 3rem and use the shared h1 line-height of 1.05. */
  --burger-center-y: calc(var(--section-title-top) + var(--h1) * 1.05 / 2);
}

.burger-button__icon {
  width: max(1.25rem, calc(var(--burger-size) * 0.4));
  gap: max(4px, calc(var(--burger-size) * 0.08));
  transition: width 180ms ease-out, gap 180ms ease-out;
}

.burger-button__icon > span {
  height: max(2px, calc(var(--burger-size) * 0.04));
  transition: height 180ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .burger-button,
  .burger-button__icon,
  .burger-button__icon > span {
    transition: none;
  }
}
</style>
