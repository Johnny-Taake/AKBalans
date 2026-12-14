import { onMounted, onBeforeUnmount, type Ref } from 'vue';
import { getPageObserverRoot, getPagePreloadMargin } from '@/utils/pageScroll';
import { registerSectionMedia } from '@/utils/sectionAssets';

export function useNearbyMedia(host: Ref<Element | null | undefined>, prepare: () => void | Promise<void>) {
  let pending: Promise<void> | undefined;
  const run = () => pending ??= Promise.resolve().then(prepare).finally(() => { pending = undefined; });
  let observer: IntersectionObserver | undefined;
  let unregister: (() => void) | undefined;
  onMounted(() => {
    if (!host.value) return;
    unregister = registerSectionMedia(host.value, run);
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void run().catch(() => {});
    }, { root: getPageObserverRoot(), rootMargin: getPagePreloadMargin() });
    observer.observe(host.value);
  });
  onBeforeUnmount(() => { observer?.disconnect(); unregister?.(); });
}
