import { createApp } from "vue";
import "./styles/main.css";
import App from "./App.vue";
import "@/styles/foundation.css";
import { usesDocumentScroll } from "@/utils/pageScroll";
import { waitForStylesheet } from './utils/loading';

document.documentElement.classList.toggle('safari-document-scroll', usesDocumentScroll);

// Only reloads resume reading. A fresh visit (including a reopened tab)
// starts at home, even if the browser restored the tab's session storage.
const navigation = performance.getEntriesByType("navigation")[0] as
  | PerformanceNavigationTiming
  | undefined;
if (navigation?.type !== "reload") {
  try {
    sessionStorage.removeItem(
      'ak-balans:scroll:/',
    );
  } catch {
    // The site also works when browser storage is unavailable.
  }
}

// The loader can paint while the main stylesheet downloads. Wait before
// mounting: section geometry and scene sizing depend on application styles.
const stylesReady = Promise.all(
  [...document.querySelectorAll<HTMLLinkElement>('link[data-app-styles]')].map(link => waitForStylesheet(link)),
);
void stylesReady.then(() => createApp(App).mount("#app")).catch(error => {
  console.warn('Application unavailable', error);
  window.dispatchEvent(new Event('site-load-error'));
});
