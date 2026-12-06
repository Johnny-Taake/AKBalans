<script setup lang="ts">
import { provide, ref } from 'vue';
import Hero from '@/pages/hero/Hero.vue';
import { waterPreviewMode } from '@/animations/water-preview';
import '@/styles/main.css';
import '@/styles/foundation.css';
import '@/styles/colors.css';

const mode = ref<'recorded' | 'live'>('recorded');
const revision = ref(0);
provide(waterPreviewMode, mode);
</script>

<template>
  <Hero :key="`${mode}-${revision}`" />
  <aside class="water-preview-controls" aria-label="Настройки предпросмотра">
    <strong>Предпросмотр воды</strong>
    <div>
      <button :aria-pressed="mode === 'recorded'" @click="mode = 'recorded'">Запись</button>
      <button :aria-pressed="mode === 'live'" @click="mode = 'live'">Живая вода</button>
      <button @click="revision++">С начала</button>
    </div>
    <small>{{ mode === 'recorded' ? 'Два прыжка → волны → гладь → повтор' : 'Обычная симуляция с реакцией на кнопку' }}</small>
  </aside>
</template>

<style>
html, body, #preview { margin: 0; min-height: 100%; }
* { box-sizing: border-box; }
.water-preview-controls {
  position: fixed; top: 12px; left: 12px; z-index: 100;
  max-width: calc(100vw - 24px); padding: 10px 14px;
  border-radius: 12px; color: #fff; background: #142b3ae8;
  font: 13px/1.5 Arial, sans-serif; box-shadow: 0 4px 20px #0003;
}
.water-preview-controls div { display: flex; gap: 6px; margin: 6px 0; flex-wrap: wrap; }
.water-preview-controls button { padding: 5px 10px; border-radius: 6px; background: #ffffff20; }
.water-preview-controls button[aria-pressed="true"] { background: #287fab; }
.water-preview-controls small { display: block; }
</style>
