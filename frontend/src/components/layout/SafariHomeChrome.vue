<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { homeChromeOpacity } from '@/utils/homeChrome';

let edge: HTMLElement | null = null;
let frame = 0;
let fadeDistance = 112;
let logoClearance = 72;
let resizeObserver: ResizeObserver | undefined;
function measure() {
  if (!edge || document.body.classList.contains('body-locked')) return;
  const logo = document.querySelector<HTMLElement>('#home .brand.h1');
  if (logo) {
    logoClearance = Math.max(0, logo.getBoundingClientRect().top + window.scrollY - edge.offsetHeight - 12);
    fadeDistance = Math.min(112, Math.max(1, logoClearance));
    resizeObserver?.observe(logo);
  }
  schedule();
}
function update() {
  frame = 0;
  if (!edge || document.body.classList.contains('body-locked')) return;
  const y = Math.max(0, window.scrollY);
  const opacity = document.getElementById('site-loader') ? 0 : homeChromeOpacity(y, fadeDistance).top;
  // Spatial easing follows the gesture directly; a timed transition would
  // leave the white layer trailing over the logo during a fast swipe.
  edge.style.transition = 'none';
  edge.style.setProperty('--edge-feather-height', `${Math.min(72, Math.max(0, logoClearance - y))}px`);
  // The loader keeps its original appearance; this layer belongs only to Home.
  edge.style.opacity = String(opacity);
  edge.classList.toggle('is-clear', opacity === 0);
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}
onMounted(() => {
  edge = document.getElementById('safari-home-chrome');
  resizeObserver = new ResizeObserver(measure);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('site-ready', measure);
  window.addEventListener('resize', measure);
  measure();
  update();
});
onUnmounted(() => {
  cancelAnimationFrame(frame);
  window.removeEventListener('scroll', schedule);
  window.removeEventListener('site-ready', measure);
  window.removeEventListener('resize', measure);
  resizeObserver?.disconnect();
});
</script>

<template></template>
