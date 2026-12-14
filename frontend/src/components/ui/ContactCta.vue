<template>
  <div class="contact-cta" :style="cssVars">
    <button
      ref="openBtnRef"
      class="btn btn--primary open-cta"
      type="button"
      @click="requestOpen($event)"
      aria-haspopup="dialog"
      :aria-expanded="state.isOpen ? 'true' : 'false'"
      :style="openCtaStyle"
    >
      {{ label }}
    </button>

    <Teleport to="body">
      <div
        v-if="state.isOpen"
        class="modal__backdrop"
        :style="cssVars"
        @click.self="close()"
      >
        <div
          class="modal glass"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contactTitle"
        >
          <header class="modal__header">
            <h2 id="contactTitle" class="modal__title">
              ЗАЯВКА НА КОНСУЛЬТАЦИЮ
            </h2>
          </header>

          <form class="form" @submit.prevent="onSubmit">
            <div class="form__row">
              <label class="form__label" for="name">Ваше имя *</label>
              <input
                id="name"
                ref="firstFieldRef"
                class="input"
                :class="{ 'is-invalid': state.touched.name && !state.name }"
                type="text"
                v-model.trim="state.name"
                required
                :disabled="state.loading"
                @blur="state.touched.name = true"
              />
              <small
                v-if="state.touched.name && !state.name"
                class="form__hint form__hint--error"
                >Укажите имя</small
              >
            </div>

            <div class="form__row">
              <label class="form__label" for="email">Email *</label>
              <input
                id="email"
                class="input"
                :class="{ 'is-invalid': state.touched.email && !isEmailValid }"
                type="email"
                v-model.trim="state.email"
                required
                :disabled="state.loading"
                @blur="state.touched.email = true"
              />
              <small
                v-if="state.touched.email && !isEmailValid"
                class="form__hint form__hint--error"
              >
                Проверьте корректность email
              </small>
            </div>

            <div class="form__row">
              <label class="form__label" for="phone"
                >Телефон (необязательно)</label
              >
              <input
                id="phone"
                class="input"
                :class="{ 'is-invalid': state.touched.phone && !isPhoneValid }"
                type="tel"
                inputmode="tel"
                autocomplete="tel"
                placeholder="+7 (___) ___-__-__"
                v-model.trim="state.phone"
                :disabled="state.loading"
                @blur="state.touched.phone = true"
              />
              <small
                v-if="state.touched.phone && !isPhoneValid"
                class="form__hint form__hint--error"
              >
                Неверный формат телефона
              </small>
            </div>

            <div class="form__row">
              <label class="form__label" for="message">Сообщение *</label>
              <textarea
                id="message"
                class="textarea"
                required
                :class="{
                  'is-invalid': state.touched.message && !isMessageValid,
                }"
                :aria-invalid="
                  state.touched.message && !isMessageValid ? 'true' : 'false'
                "
                rows="4"
                v-model.trim="state.message"
                placeholder="Кратко опишите задачу или укажите дополнительные способы связи"
                :disabled="state.loading"
                @blur="state.touched.message = true"
                :aria-describedby="
                  state.touched.message && !isMessageValid
                    ? 'message-error message-help'
                    : 'message-help'
                "
              />
              <small
                v-if="state.touched.message && !isMessageValid"
                id="message-error"
                class="form__hint form__hint--error"
              >
                Опишите задачу или укажите дополнительные способы связи
              </small>
              <small id="message-help" class="form__hint form__hint--muted">
                Можно добавить ссылки на ваши соцсети (например: Max, VK)
              </small>
            </div>

            <label
              class="checkbox"
              :class="{ 'is-invalid': state.touched.consent && !state.consent }"
            >
              <input
                type="checkbox"
                v-model="state.consent"
                required
                :aria-invalid="
                  state.touched.consent && !state.consent ? 'true' : 'false'
                "
                :disabled="state.loading"
                @change="state.touched.consent = true"
                @blur="state.touched.consent = true"
              />
              <span
                >Я согласен(а) на использование предоставленной информации для
                обратной связи</span
              >
            </label>
            <small
              v-if="state.touched.consent && !state.consent"
              class="form__hint form__hint--error"
            >
              Поставьте галочку согласия
            </small>

            <p
              v-if="state.serverMsg"
              :class="['server-msg', state.serverOk ? 'ok' : 'err']"
            >
              {{ state.serverMsg }}
            </p>

            <footer class="modal__footer">
              <button
                class="btn btn--secondary"
                type="button"
                @click="close()"
                :disabled="state.loading"
              >
                Отмена
              </button>

              <button
                class="btn btn--primary"
                :class="isReady ? 'btn--ready' : 'btn--disabled'"
                type="submit"
                :disabled="state.loading"
              >
                <span v-if="!state.loading">Отправить</span>
                <span v-else class="spinner" aria-hidden="true"></span>
              </button>
            </footer>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
const COLORS = {
  INPUT_BORDER: "rgba(0, 0, 0, .12)",
  FOCUS_BORDER: "#7a9cff",
  FOCUS_RING: "rgba(122, 156, 255, .2)",
  ERROR: "#c4514e",
  ERROR_BG: "rgba(196, 81, 78, .08)",
  ERROR_RING: "rgba(196, 81, 78, .18)",
  OK: "#2e7d32",
  OK_BG: "rgba(76, 175, 80, .15)",
  OK_BORDER: "rgba(76, 175, 80, .3)",

  BACKDROP: "rgba(0, 0, 0, .35)",
  MODAL_BG: "rgba(255, 255, 255, .4)",
  MODAL_BORDER: "rgba(255, 255, 255, .5)",

  BTN_PRIMARY_FROM: "rgba(52, 52, 53, 0.35)",
  BTN_PRIMARY_TO: "rgba(53, 52, 52, 0.35)",
  BTN_TEXT: "#ffffff",

  BTN_DISABLED_BG: "#f1f3f5",
  BTN_DISABLED_TEXT: "#222222",

  BTN_READY_BG: "#000000",
  BTN_READY_TEXT: "#ffffff",

  CHECK_ACCENT: "#667eea",
};

import {
  ref,
  nextTick,
  onMounted,
  onBeforeUnmount,
  watchEffect,
  computed,
  watch,
} from "vue";
import { useContactForm } from "@/composables/useContactForm";
import { createRequestApi } from "@/api/v1/request";
import type { RequestPayload } from "@/types/api";
import { lockBody, unlockBody } from "@/utils/bodyLock";

const props = defineProps<{
  label?: string;
  baseUrl?: string;
  openBtnBg?: string;
  openBtnText?: string;
  openingDelay?: (event: MouseEvent) => number;
  openOnEntry?: boolean;
}>();

const label = props.label ?? "Записаться на консультацию";

const {
  state,
  isEmailValid,
  isPhoneValid,
  isMessageValid,
  canSubmit,
  open,
  close,
  markAllTouched,
  resetForm,
  handleSubmitError,
} = useContactForm();

let openingTimer = 0;
function requestOpen(event: MouseEvent) {
  if (state.isOpen || openingTimer) return;
  const delay = Math.max(0, props.openingDelay?.(event) ?? 0);
  if (!delay) { open(); return; }
  openingTimer = window.setTimeout(() => {
    openingTimer = 0;
    if (!document.hidden) open();
  }, delay);
}

const firstFieldRef = ref<HTMLInputElement | null>(null);

const cssVars = computed(() => ({
  "--c-input-border": COLORS.INPUT_BORDER,
  "--c-focus-border": COLORS.FOCUS_BORDER,
  "--c-focus-ring": COLORS.FOCUS_RING,
  "--c-error": COLORS.ERROR,
  "--c-error-bg": COLORS.ERROR_BG,
  "--c-error-ring": COLORS.ERROR_RING,
  "--c-ok": COLORS.OK,
  "--c-ok-bg": COLORS.OK_BG,
  "--c-ok-border": COLORS.OK_BORDER,

  "--c-backdrop": COLORS.BACKDROP,
  "--c-modal-bg": COLORS.MODAL_BG,
  "--c-modal-border": COLORS.MODAL_BORDER,

  "--c-btn-primary-from": COLORS.BTN_PRIMARY_FROM,
  "--c-btn-primary-to": COLORS.BTN_PRIMARY_TO,
  "--c-btn-text": COLORS.BTN_TEXT,

  "--c-btn-disabled-bg": COLORS.BTN_DISABLED_BG,
  "--c-btn-disabled-text": COLORS.BTN_DISABLED_TEXT,

  "--c-btn-ready-bg": COLORS.BTN_READY_BG,
  "--c-btn-ready-text": COLORS.BTN_READY_TEXT,

  "--c-check-accent": COLORS.CHECK_ACCENT,
}));

const openCtaStyle = computed(() => ({
  "--open-bg":
    props.openBtnBg ??
    `linear-gradient(135deg, var(--c-btn-primary-from) 0%, var(--c-btn-primary-to) 100%)`,
  "--open-text": props.openBtnText ?? "var(--c-btn-text)",
}));

const isReady = computed(
  () => canSubmit.value && !!state.consent && !state.loading,
);

function onEsc(e: KeyboardEvent) {
  if (e.key === "Escape" && state.isOpen) close();
}
onMounted(() => window.addEventListener("keydown", onEsc));
watch(() => props.openOnEntry, value => { if (value) open(); });
onMounted(() => { if (props.openOnEntry) open(); });

watchEffect(async () => {
  if (state.isOpen) {
    await nextTick();
    firstFieldRef.value?.focus();
  }
});

watch(
  () => state.isOpen,
  (now, prev) => {
    if (now && !prev) lockBody();
    if (!now && prev) unlockBody();
  },
);

let detachFocusScroll: null | (() => void) = null;
watch(
  () => state.isOpen,
  async (isOpen) => {
    if (!isOpen) {
      if (detachFocusScroll) {
        detachFocusScroll();
        detachFocusScroll = null;
      }
      return;
    }
    await nextTick();
    const formEl = document.querySelector(".modal .form") as HTMLElement | null;
    if (!formEl) return;

    const handler = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t.matches("input, textarea, select")) {
        setTimeout(() => {
          (t.closest(".form__row") ?? t).scrollIntoView({
            block: "start",
            inline: "nearest",
            behavior: "smooth",
          });
        }, 50);
      }
    };
    formEl.addEventListener("focusin", handler, { passive: true });
    detachFocusScroll = () =>
      formEl.removeEventListener("focusin", handler as any);
  },
);

async function onSubmit() {
  if (!canSubmit.value || state.loading) {
    markAllTouched();

    requestAnimationFrame(() => {
      const consentLabel = document.querySelector(
        ".checkbox.is-invalid",
      ) as HTMLElement | null;
      const firstInvalid =
        consentLabel ??
        (document.querySelector(".is-invalid") as HTMLElement | null);
      if (firstInvalid)
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });

      if (!state.consent) {
        const consentInput = document.querySelector(
          '.checkbox input[type="checkbox"]',
        ) as HTMLElement | null;
        consentInput?.focus();
      }
    });

    return;
  }

  state.loading = true;
  state.serverMsg = "";

  try {
    const payload: RequestPayload = {
      subject: `Заявка на консультацию — ${state.name} <${state.email}>`,
      message: `Имя: ${state.name}\nEmail: ${state.email}${
        state.phone ? `\nТелефон: ${state.phone}` : ""
      }\n\nСообщение:\n${state.message}`,
    };

    const apiBase = props.baseUrl ?? import.meta.env.VITE_APP_API_BASE_URL;
    const api = createRequestApi(apiBase);
    await api.sendEmail(payload);

    state.serverOk = true;
    state.serverMsg =
      "Заявка отправлена! Мы свяжемся с вами в ближайшее время.";
    setTimeout(() => {
      resetForm();
      close();
      state.loading = false;
    }, 900);
  } catch (err) {
    handleSubmitError(err);
    state.loading = false;
  }
}

onBeforeUnmount(() => {
  window.clearTimeout(openingTimer);
  window.removeEventListener("keydown", onEsc);
  detachFocusScroll?.();
  unlockBody();
});
</script>

<style scoped>
.contact-cta {
  display: inline-block;
}

.modal__backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: clamp(0.75rem, 4vw, 1.5rem);
  background: var(--c-backdrop);
  overscroll-behavior: contain;
}

.modal {
  width: min(40rem, 92vw);
  max-height: 92svh;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  background: var(--c-modal-bg);
  border: 1px solid var(--c-modal-border);
  border-radius: 1.5rem;
  box-shadow: 0 1.5625rem 4.375rem rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(1.25rem) saturate(140%);
  -webkit-backdrop-filter: blur(1.25rem) saturate(140%);
  animation: modalSlideIn 0.3s ease-out;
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
  justify-content: space-between;
  padding: 0.75rem 1.125rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  flex: 0 0 auto;
}

.modal__title {
  margin: 0;
  flex: 1;
  text-align: center;
  font-size: var(--text-lg);
  color: var(--black);
}

.form {
  flex: 1 1 auto;
  min-height: 0;
  padding: 1rem 1.125rem 1.125rem;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
  scroll-padding-top: 1.125rem;
}

.modal__footer {
  display: flex;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.875rem 1.125rem max(1.125rem, env(safe-area-inset-bottom));
  margin-top: 0;
  flex: 0 0 auto;
}
.modal__footer .btn {
  min-width: 11.25rem;
  height: 2.875rem;
}

.spinner {
  width: 1.125rem;
  height: 1.125rem;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  display: inline-block;
  vertical-align: -3px;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.form__row {
  display: grid;
  gap: 0.5rem;
  margin-bottom: 0.875rem;
  scroll-margin-top: 1.125rem;
}

.form__label {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--black);
  text-align: left;
}
.form__hint {
  font-size: var(--text-xs);
}
.form__hint--muted {
  color: var(--c-text-muted);
}
.form__hint--error {
  color: var(--c-error);
}

.input,
.textarea {
  width: 100%;
  border-radius: 0.75rem;
  border: 1px solid var(--c-input-border);
  background: rgba(255, 255, 255, 0.9);
  padding: 0.75rem 0.875rem;
  font-size: var(--text-sm);
  color: var(--black);
  transition: all 0.2s ease;
  resize: none;
  overflow-y: auto;
  max-height: 40vh;
  -webkit-overflow-scrolling: touch;
}
.input:focus,
.textarea:focus {
  outline: none;
  border-color: var(--c-focus-border);
  box-shadow: 0 0 0 4px var(--c-focus-ring);
  background: #fff;
  transform: translateY(-1px);
}
.input.is-invalid,
.textarea.is-invalid {
  border-color: var(--c-error) !important;
  box-shadow: 0 0 0 3px var(--c-error-ring) !important;
}

.checkbox {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  margin-bottom: 0.5rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  transition: background 0.2s ease;
  cursor: pointer;
}
.checkbox:hover {
  background: rgba(0, 0, 0, 0.03);
}
.checkbox.is-invalid {
  background: var(--c-error-bg);
  border: 2px solid var(--c-error);
  box-shadow: 0 0 0 3px rgba(229, 57, 53, 0.12);
  scroll-margin: 12vh;
}
.checkbox input[type="checkbox"] {
  margin-top: 2px;
  width: 1.125rem;
  height: 1.125rem;
  cursor: pointer;
  accent-color: var(--c-check-accent);
}
.checkbox input[type="checkbox"]:focus-visible {
  outline: 2px solid var(--c-error);
  outline-offset: 2px;
}
.checkbox span {
  font-size: var(--text-xs);
  color: var(--black);
  line-height: 1.5;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 0;
  border-radius: 62.4375rem;
  padding: 0.75rem 1.25rem;
  font-size: var(--text-xs);
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    opacity 0.2s ease,
    background 0.2s ease,
    color 0.2s ease;
}
.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn--primary {
  --btn-hover-transform: translateY(-2px);
  --btn-active-transform: translateY(0);

  background: linear-gradient(
    135deg,
    var(--c-btn-primary-from) 0%,
    var(--c-btn-primary-to) 100%
  );
  color: var(--c-btn-text);
  font-weight: 500;
  padding: 0.8125rem 1.75rem;
  box-shadow: 0 0.5rem 1.25rem rgba(0, 0, 0, 0.3);
}
.btn--primary:hover:not(:disabled) {
  transform: var(--btn-hover-transform);
  box-shadow: 0 0.75rem 1.75rem rgba(0, 0, 0, 0.4);
}
.btn--primary:active:not(:disabled) {
  transform: var(--btn-active-transform);
  box-shadow: 0 6px 1rem rgba(0, 0, 0, 0.3);
}

.btn--primary.btn--ready {
  background: #fff;
  color: #111;
  border: 1px solid rgba(0, 0, 0, 0.15);
  box-shadow: 0 0.625rem 1.5rem rgba(0, 0, 0, 0.22);
}
.btn--primary.btn--ready:hover:not(:disabled) {
  box-shadow: 0 0.875rem 1.875rem rgba(0, 0, 0, 0.28);
}

.btn--primary.btn--disabled {
  background: linear-gradient(180deg, #f3f4f6 0%, #e5e7eb 100%);
  color: #6b7280;
  border: 1px solid rgba(0, 0, 0, 0.12);
  box-shadow: none;
}
.btn--primary.btn--disabled:hover,
.btn--primary.btn--disabled:active {
  transform: none;
  box-shadow: none;
}

.btn--secondary {
  background: #f1f3f5;
  color: #222;
}

.contact-cta > .open-cta {
  background: var(--open-bg) !important;
  color: var(--open-text) !important;

  padding-block: clamp(0.9375rem, 1.35vw, 1.25rem);
  padding-inline: clamp(1.75rem, 2.6vw, 2.5rem);
  min-height: unset;

  line-height: 1.05;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;

  --btn-hover-transform: scale(1.03);
  --btn-active-transform: scale(0.99);

  box-sizing: border-box;
  white-space: nowrap;
  max-width: 100%;
  font-size: var(--text-lg);

  box-shadow: none !important;
  transition:
    transform 0.15s ease,
    background 0.2s ease,
    color 0.2s ease;
  will-change: transform;
  transform-origin: center;

  outline: 2px solid transparent;
  outline-offset: 3px;
}
.contact-cta > .open-cta:hover:not(:disabled) {
  transform: scale(1.03);
}
.contact-cta > .open-cta:active:not(:disabled) {
  transform: scale(0.99);
}
.contact-cta > .open-cta:focus-visible {
  outline-color: currentColor;
}

@media (prefers-reduced-motion: reduce) {
  .contact-cta > .open-cta {
    transition: none;
  }
  .contact-cta > .open-cta:hover:not(:disabled),
  .contact-cta > .open-cta:active:not(:disabled) {
    transform: none;
  }
}

@media (min-width: 1024px) {
  .contact-cta > .open-cta:hover:not(:disabled) {
    transform: scale(1.04);
  }
}

@media (max-width: 420px) {
  .contact-cta > .open-cta {
    font-size: var(--text-sm);
    padding-block: 0.75rem;
    padding-inline: 1.125rem;
    min-height: 2.25rem;
  }
}

.server-msg {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 0.625rem;
  font-size: var(--text-sm);
  text-align: center;
}
.server-msg.ok {
  background: var(--c-ok-bg, #e6f4ea);
  color: var(--c-ok, #08110b);
  border: 1px solid var(--c-ok-border, #a7d7c5);
  font-weight: 500;
}
.server-msg.err {
  background: var(--c-error-bg);
  color: var(--c-error);
  border: 1px solid rgba(229, 57, 53, 0.3);
}

@media (max-width: 640px) {
  .modal {
    border-radius: 1.125rem;
    width: 94vw;
    max-height: calc(100svh - 0.75rem);
  }
  .input,
  .textarea {
    font-size: var(--text-sm);
  }

  .modal__footer {
    --gap: 0.625rem;
    padding: 0.875rem clamp(1rem, 5vw, 1.5rem) max(1.125rem, env(safe-area-inset-bottom));
    gap: var(--gap);
    flex-wrap: wrap;
  }
  .modal__footer .btn {
    min-width: 0;
    flex: 1 1 calc(50% - var(--gap) / 2);
    height: 2.5rem;
    padding: 0 0.875rem;
    font-size: var(--text-sm);
  }
}
@media (max-width: 360px) {
  .modal__footer .btn {
    flex-basis: 100%;
  }
}

@keyframes cta-pop-in {
  from {
    opacity: 0;
    transform: translateY(0.5rem) scale(0.98);
    filter: saturate(0.9);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
    filter: saturate(1);
  }
}
</style>
