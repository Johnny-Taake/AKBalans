<script setup lang="ts">
import { usesDocumentScroll } from "@/utils/pageScroll";
import { sectionPath, isPlainNavigation } from "@/utils/sectionUrl";
import { navigateToSection } from "@/utils/sectionNavigation";
import { computed, ref, nextTick, watch } from "vue";
import { useGlassNav } from "@/composables/useGlassNav";

type NavItem = { label: string; target: string };

const items: NavItem[] = [
  { label: "Главная", target: "#home" },
  { label: "О компании", target: "#about" },
  { label: "Услуги", target: "#services" },
  { label: "Преимущества", target: "#advantages" },
  { label: "Отзывы", target: "#reviews" },
  { label: "FAQ", target: "#faq" },
  { label: "Контакты", target: "#contacts" },
];

const { isOpen, close } = useGlassNav();

const cssVars = computed(() => ({
  "--c-backdrop": "rgba(0, 0, 0, .35)",
  "--c-modal-bg": "rgba(255, 255, 255, .3)",
  "--c-modal-border": "rgba(255, 255, 255, .4)",
  "--btn-height": "44px",
  "--btn-min-width": "160px",
}));

const firstItemRef = ref<HTMLAnchorElement | null>(null);

watch(isOpen, async (v) => {
  if (!v) return;
  await nextTick();
  firstItemRef.value?.focus({ preventScroll: true });
});

async function goTo(hash: string, event?: MouseEvent) {
  if (event) {
    if (!isPlainNavigation(event)) return;
    event.preventDefault();
  }
  close();
  await nextTick();
  // iOS needs a rendered frame after removing fixed-body locking before a
  // new document scroll can reliably override the restored menu position.
  if (usesDocumentScroll) await new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  await navigateToSection(hash.slice(1));
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="modal__backdrop"
      :style="cssVars"
      @click.self="close"
    >
      <div
        class="modal glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="navTitle"
      >
        <header class="modal__header">
          <h2 id="navTitle" class="modal__title">МЕНЮ</h2>
        </header>
        <div class="modal__content">
          <div class="menu">
            <a
              v-for="(it, i) in items"
              :key="it.target"
              class="btn menu__btn"
              :href="sectionPath(it.target.slice(1))"
              @click="goTo(it.target, $event)"
              :ref="
                (el) => {
                  if (i === 0) firstItemRef = el as HTMLAnchorElement | null;
                }
              "
            >
              {{ it.label }}
            </a>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
a { color: inherit; text-decoration: none; }
.modal__backdrop {
  position: fixed;
  inset: 0;
  background: var(--c-backdrop);
  display: grid;
  place-items: center;
  z-index: 1000;
  padding: clamp(0.75rem, 4vw, 1.5rem);
  overscroll-behavior: contain;
}

.modal {
  width: min(25rem, 92vw);
  max-height: 92svh;
  display: flex;
  flex-direction: column;
  background: var(--c-modal-bg);
  border: 1px solid var(--c-modal-border);
  border-radius: 1.375rem;
  backdrop-filter: blur(1.25rem) saturate(140%);
  -webkit-backdrop-filter: blur(1.25rem) saturate(140%);
  overflow: hidden;
  animation: modalSlideIn 0.3s ease-out;
  box-shadow: none;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(-1.25rem);
  }

  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.modal__header {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.875rem 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  flex: 0 0 auto;
}

.modal__title {
  margin: 0;
  font-size: 1.125rem;
  color: var(--c-text);
  text-align: center;
}

.modal__content {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  padding: 1.5rem 1.5rem 1.75rem;
}

.modal__footer {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  padding: 0.875rem 1.125rem max(1.125rem, env(safe-area-inset-bottom));
  flex: 0 0 auto;
  flex-wrap: nowrap;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 0;
  border-radius: 62.4375rem;
  padding: 0.75rem 1.25rem;
  font-size: 0.875rem;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    opacity 0.2s ease,
    background 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
  box-shadow: none;
}

.menu {
  display: grid;
  gap: 0.625rem;
  align-items: center;
  justify-items: center;
}

.modal.glass .menu .menu__btn {
  width: 84%;
  max-width: 18.75rem;
  min-height: 2.875rem;
  justify-content: center;
  font-size: var(--text-sm);
  padding-block: 0.625rem;
  background: rgba(255, 255, 255, 0.45) !important;
  color: var(--c-text);
  border: 1px solid rgba(255, 255, 255, 0.45) !important;
  backdrop-filter: blur(0.75rem) saturate(160%);
  -webkit-backdrop-filter: blur(0.75rem) saturate(160%);
  border-radius: 62.4375rem;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
}

.modal.glass .menu .menu__btn:hover {
  background: rgba(255, 255, 255, 0.55) !important;
  border-color: rgba(255, 255, 255, 0.55) !important;
  transform: translateY(-2px);
}

.modal.glass .menu .menu__btn:active {
  background: rgba(255, 255, 255, 0.45) !important;
  transform: translateY(0);
}
</style>
