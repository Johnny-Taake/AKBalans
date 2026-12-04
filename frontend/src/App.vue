<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import Services from "./pages/services/Services.vue";
import Reviews from "./pages/reviews/Reviews.vue";
import Contacts from "./pages/contacts/Contacts.vue";
import Hero from "./pages/hero/Hero.vue";
import About from "./pages/about/About.vue";
import { ABOUT } from "@/assets/data/content";
import Advantages from "./pages/advantages/Advantages.vue";
import FAQ from "./pages/faq/FAQ.vue";
import Home from "./pages/home/Home.vue";
import GlassNav from "@/components/nav/GlassNav.vue";
import FloatingBurger from "@/components/nav/FloatingBurger.vue";

const pages = ref<HTMLElement | null>(null);
const scrollStorageKey = `ak-balans:scroll:${location.pathname}${location.search}`;

const saveScrollPosition = () => {
  if (!pages.value) return;
  try {
    sessionStorage.setItem(scrollStorageKey, String(pages.value.scrollTop));
  } catch {
    // Storage may be unavailable in restricted browser modes.
  }
};

const readScrollPosition = (): number | undefined => {
  try {
    const saved = sessionStorage.getItem(scrollStorageKey);
    if (saved === null) return undefined;
    const position = Number(saved);
    return Number.isFinite(position) && position >= 0 ? position : undefined;
  } catch {
    return undefined;
  }
};

const sections = [
  "home",
  "about",
  "services",
  "advantages",
  "reviews",
  "hero",
  "faq",
  "contacts",
];

const scrollToSection = (direction: "next" | "prev") => {
  const container = document.querySelector(".pages");
  if (!container) return;
  const currentScroll = container.scrollTop;
  const sectionElements = sections
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  let currentIndex = 0;
  for (let i = 0; i < sectionElements.length; i++) {
    const el = sectionElements[i];
    if (el && el.offsetTop <= currentScroll + 100) {
      currentIndex = i;
    }
  }

  const currentSection = sectionElements[currentIndex];
  const threshold = 50;

  if (direction === "prev" && currentSection) {
    const distanceFromTop = currentScroll - currentSection.offsetTop;
    if (distanceFromTop > threshold) {
      currentSection.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }

  const targetIndex =
    direction === "next"
      ? Math.min(currentIndex + 1, sectionElements.length - 1)
      : Math.max(currentIndex - 1, 0);
  const targetEl = sectionElements[targetIndex];
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};

const handleKeyDown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  ) {
    return;
  }

  switch (e.key) {
    case "ArrowDown":
    case "PageDown":
      e.preventDefault();
      scrollToSection("next");
      break;
    case "ArrowUp":
    case "PageUp":
      e.preventDefault();
      scrollToSection("prev");
      break;
  }
};

onMounted(() => {
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("pagehide", saveScrollPosition);

  const container = pages.value;
  const position = readScrollPosition();
  if (container && position !== undefined) {
    container.scrollTo({ top: position, behavior: "instant" });
  }
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeyDown);
  window.removeEventListener("pagehide", saveScrollPosition);
});
</script>

<template>
  <router-view />
  <GlassNav />
  <FloatingBurger class="floating-burger" />
  <main ref="pages" class="pages" @scroll.passive="saveScrollPosition">
    <section id="home" class="screen section">
      <Home />
    </section>
    <section id="about" class="screen section">
      <About :data="ABOUT" />
    </section>
    <section id="services" class="screen section">
      <Services />
    </section>
    <section id="advantages" class="screen section">
      <Advantages />
    </section>
    <section id="reviews" class="screen section">
      <Reviews />
    </section>
    <section id="hero" class="screen section">
      <Hero />
    </section>
    <section id="faq" class="screen section">
      <FAQ />
    </section>
    <section id="contacts" class="screen section">
      <Contacts />
    </section>
  </main>
</template>

<style>
@import "@/styles/colors.css";
html,
body {
  height: 100%;
  margin: 0;
  overflow: hidden;
}

* {
  box-sizing: border-box;
}

.pages {
  height: 100svh;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  scroll-snap-type: y proximity;
  scroll-padding-top: var(--header-h);
  scroll-padding-bottom: 1px;
}

.screen {
  min-height: 100svh;
  scroll-snap-align: start;
  scroll-snap-stop: normal;
}

/* Keep content-driven sections compact on ultra-wide layout viewports. */
@media (min-width: 1920px) {
  #about.screen,
  #advantages.screen,
  #reviews.screen {
    min-height: 0;
  }
}

@supports (-webkit-touch-callout: none) {
  html {
    -webkit-text-size-adjust: 100%;
  }
}

@media (max-width: 900px) {
  input,
  textarea,
  select {
    font-size: 16px !important;
  }
}

.logo,
.logo a,
.logo img {
  background: none !important;
}
</style>
