import { createApp } from "vue";
import "./styles/main.css";
import App from "./App.vue";
import "@/styles/foundation.css";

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

createApp(App).mount("#app");
