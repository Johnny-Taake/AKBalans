import { createApp } from "vue";
import "./styles/main.css";
import App from "./App.vue";
import "@/styles/foundation.css";
import { usesDocumentScroll } from "@/utils/pageScroll";

document.documentElement.classList.toggle('safari-document-scroll', usesDocumentScroll);

// Only reloads resume reading. A fresh visit (including a reopened tab)
// starts at home, even if the browser restored the tab's session storage.
const navigation = performance.getEntriesByType("navigation")[0] as
  | PerformanceNavigationTiming
  | undefined;
if (navigation?.type !== "reload") {
  try {
    sessionStorage.removeItem(
      `ak-balans:scroll:${location.pathname}${location.search}`,
    );
  } catch {
    // The site also works when browser storage is unavailable.
  }
}

// The loader can paint while the main stylesheet downloads. Wait before
// mounting: section geometry and scene sizing depend on application styles.
const stylesReady = Promise.all(
  [...document.querySelectorAll<HTMLLinkElement>('link[data-app-styles]')].map(link =>
    link.media === 'all' ? Promise.resolve() : new Promise<void>(resolve => {
      link.addEventListener('load', () => { link.media = 'all'; resolve(); }, { once: true });
    }),
  ),
);
void stylesReady.then(() => createApp(App).mount("#app"));
