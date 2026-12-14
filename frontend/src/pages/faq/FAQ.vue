<template>
  <section ref="sectionEl" class="faq">
    <div class="container">
      <div class="faq__inner">
        <h1 class="faq__title h1 title-wrap mb-8" :style="{ color: 'var(--white)' }">
          ОТВЕТЫ
        </h1>
        <div class="faq__list">
          <article v-for="(item, i) in items" :key="i" class="faq__item" :ref="el => setItemRef(el, i)">
            <button class="faq__q" type="button" :aria-expanded="isOpen(i)" @click="toggle(i)"
              :ref="el => setQBtnRef(el, i)" :aria-controls="'faq-panel-' + i" :id="'faq-q-' + i">
              <span class="faq__qtext">{{ item.question }}</span>
              <span class="faq__toggle" :class="{ 'is-open': isOpen(i) }" aria-hidden="true"></span>
            </button>

            <div class="faq__answerWrap" :id="'faq-panel-' + i" role="region" :aria-labelledby="'faq-q-' + i" :style="{
              maxHeight: isOpen(i) ? (heights[i] ?? 0) + 'px' : '0px',
              opacity: isOpen(i) ? '1' : '0'
            }" :ref="el => setAnswerRef(el, i)">
              <div class="faq__answer" tabindex="-1" :ref="el => setAnswerFocusRef(el, i)">
                {{ item.answer }}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { FAQ } from '@/types'
import { getPageScroller, usesDocumentScroll } from '@/utils/pageScroll'
import { FAQContent } from '@/assets/data/content'
import { nextTick, onBeforeUnmount, onMounted, ref, type ComponentPublicInstance } from 'vue'

const props = defineProps<{ items?: FAQ[] }>()
const items = props.items ?? FAQContent

const openIndex = ref<number | null>(null)
const isOpen = (i: number) => openIndex.value === i

const heights = ref<number[]>([])
const answerEls = ref<HTMLElement[]>([])
const answerFocusEls = ref<HTMLElement[]>([])
const itemEls = ref<HTMLElement[]>([])
const qBtnEls = ref<HTMLButtonElement[]>([])

const EXPAND_MS = 300
const sectionEl = ref<HTMLElement>()
let focusTimer: number | undefined

function revealWithinFaq(el: HTMLElement, center = false) {
  const section = sectionEl.value
  const scroller = getPageScroller()
  if (!section || !scroller) return
  const viewport = usesDocumentScroll ? { top: 0 } : scroller.getBoundingClientRect()
  const rect = el.getBoundingClientRect()
  const bottom = viewport.top + scroller.clientHeight
  if (rect.top >= viewport.top && rect.bottom <= bottom) return
  const bounds = section.getBoundingClientRect()
  // The answer animation finishes later. Do not pull the reader back if they
  // have already scrolled or navigated away from FAQ during that animation.
  if (bounds.bottom <= viewport.top || bounds.top >= bottom) return
  const min = Math.max(0, scroller.scrollTop + bounds.top - viewport.top)
  const max = Math.max(min, scroller.scrollTop + bounds.bottom - bottom)
  const delta = center
    ? rect.top + rect.height / 2 - (viewport.top + scroller.clientHeight / 2)
    : rect.top < viewport.top ? rect.top - viewport.top : rect.bottom - bottom
  scroller.scrollTo({ top: Math.max(min, Math.min(max, scroller.scrollTop + delta)), behavior: 'smooth' })
}

function toEl(el: Element | ComponentPublicInstance | null): HTMLElement | null {
  return (el as ComponentPublicInstance | null)?.$el
    ? ((el as ComponentPublicInstance).$el as HTMLElement)
    : (el as HTMLElement | null)
}
function setAnswerRef(el: Element | ComponentPublicInstance | null, i: number) {
  const t = toEl(el); if (t) answerEls.value[i] = t
}
function setAnswerFocusRef(el: Element | ComponentPublicInstance | null, i: number) {
  const t = toEl(el); if (t) answerFocusEls.value[i] = t
}
function setItemRef(el: Element | ComponentPublicInstance | null, i: number) {
  const t = toEl(el); if (t) itemEls.value[i] = t
}
function setQBtnRef(el: Element | ComponentPublicInstance | null, i: number) {
  const t = el as HTMLButtonElement | null; if (t) qBtnEls.value[i] = t
}

function measure() {
  heights.value = answerEls.value.map((wrap) => {
    const inner = wrap?.firstElementChild as HTMLElement | null
    return inner ? inner.scrollHeight : 0
  })
}

let ro: ResizeObserver | null = null
onMounted(async () => {
  await nextTick()
  measure()
  ro = new ResizeObserver(measure)
  answerEls.value.forEach((el) => ro!.observe(el))
  window.addEventListener('resize', measure)
})
onBeforeUnmount(() => {
  window.clearTimeout(focusTimer)
  window.removeEventListener('resize', measure)
  ro?.disconnect()
})

const toggle = async (i: number) => {
  window.clearTimeout(focusTimer)
  const opening = openIndex.value !== i
  openIndex.value = opening ? i : null
  await nextTick()
  measure()

  if (!opening) return

  const button = qBtnEls.value[i]
  if (button) revealWithinFaq(button)

  focusTimer = window.setTimeout(() => {
    if (!isOpen(i)) return
    const answerEl = answerFocusEls.value[i]
    if (answerEl) revealWithinFaq(answerEl, true)
    ;(answerEl ?? qBtnEls.value[i])?.focus({ preventScroll: true })
  }, EXPAND_MS + 40)
}
</script>

<style scoped>
.faq {
  --chip-hover: rgba(255, 255, 255, .06);
  --chip-border: rgba(255, 255, 255, .12);

  color: var(--white);
  background: var(--blue-primary);

  display: flex;
  flex-direction: column;
  min-height: 100svh;
  overflow: hidden;
}

.faq__title {
  padding-top: var(--section-title-top);
}

.faq__inner {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.faq__list {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;

  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;

  padding-bottom: var(--section-footer-space);
  scroll-padding-bottom: 1.5rem;
  scroll-padding-top: var(--header-h, 1rem);
}

.faq__item {
  display: flex;
  flex-direction: column;
  border-radius: 0.75rem;
  overflow: hidden;
  background: transparent;

  scroll-margin-top: var(--header-h, 1rem);
  scroll-margin-bottom: 1rem;
}

.faq__q {
  display: grid;
  grid-template-columns: 1fr auto;
  column-gap: 0.625rem;
  align-items: center;
  width: 100%;
  padding: 0.875rem 0.75rem 0.875rem 1.125rem;
  min-height: 3.5rem;
  text-align: left;
  border: 0;
  color: var(--white);
  cursor: pointer;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, .04), rgba(0, 0, 0, .02)),
    rgba(255, 255, 255, 0.02);
  box-shadow: inset 0 0 0 1px var(--chip-border);
  border-radius: 0.75rem;
  transition: background-color .2s ease, box-shadow .2s ease;

  min-width: 0;
}

.faq__q:hover {
  background:
    linear-gradient(180deg, rgba(255, 255, 255, .06), rgba(0, 0, 0, .02)),
    var(--chip-hover);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18);
}

.faq__qtext {
  font-size: var(--text-lg);
  line-height: 1.45;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: normal;
}

.faq__toggle {
  position: relative;
  width: 2rem;
  height: 2rem;
  border-radius: 62.4375rem;
  box-shadow: inset 0 0 0 1px var(--chip-border);
  background: rgba(255, 255, 255, .10);
  transition: background-color .25s ease, transform .25s ease;
}

.faq__toggle::before,
.faq__toggle::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0.75rem;
  height: 2px;
  background: var(--white);
  border-radius: 2px;
  transform: translate(-50%, -50%);
}

.faq__toggle::after {
  transform: translate(-50%, -50%) rotate(90deg);
}

.faq__toggle.is-open {
  background: rgba(255, 255, 255, .18);
}

.faq__toggle.is-open::after {
  opacity: 0;
}

.faq__answerWrap {
  max-height: 0;
  opacity: 0;
  overflow: hidden;
  padding: 0 2px;
  transition: max-height .3s ease, opacity .22s ease;
  will-change: max-height, opacity;
}

.faq__answer {
  padding: 0.625rem 1rem 1rem;
  font-size: var(--text-md);
  line-height: 1.6;
  color: var(--white);
}

.faq__answer:focus-visible {
  outline: 2px solid rgba(255, 255, 255, .45);
  outline-offset: 4px;
  border-radius: 0.625rem;
}

@media (max-width: 640px) {
  .faq__title {
    padding-bottom: 0;
  }

  .faq__q {
    min-height: 3.25rem;
  }

  .faq__qtext {
    font-size: var(--text-md);
  }

  .faq__answer {
    font-size: var(--text-sm);
  }
}
</style>
