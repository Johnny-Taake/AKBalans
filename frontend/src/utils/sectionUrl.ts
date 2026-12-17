import { getPageSeo, siteOrigin } from './seo.ts';

declare global {
  interface Window {
    ym?: (counter: number, method: 'hit', url: string, options: { title: string; referer: string }) => void;
  }
}

let previousSection: { id: string; url: string } | undefined;

function trackSection(id: string) {
  if (typeof window === 'undefined' || !window.ym || previousSection?.id === id) return;

  // init already counted the entry URL, including aliases such as /contact.
  const previous = previousSection;
  previousSection = { id, url: location.href };
  if (previous) {
    window.ym(115166242, 'hit', location.href, { title: document.title, referer: previous.url });
  }
}

export function sectionPath(id: string) {
  return id === 'home' ? '/' : `/${id}`;
}

export function updateSectionUrl(id: string, mode: 'push' | 'replace' = 'replace') {
  const path = sectionPath(id);
  // Keep campaign parameters while the visitor moves through the site.
  const url = path + location.search;
  if (location.pathname !== path || location.hash) {
    history[mode === 'push' ? 'pushState' : 'replaceState'](history.state, '', url);
  }
  const seo = getPageSeo(path);
  document.title = seo.title;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', siteOrigin + seo.path);
  for (const [selector, value] of [
    ['meta[name="description"]', seo.description],
    ['meta[property="og:title"]', seo.title],
    ['meta[property="og:description"]', seo.description],
    ['meta[property="og:url"]', siteOrigin + seo.path],
  ]) document.querySelector(selector!)?.setAttribute('content', value!);
  trackSection(id);
}

export function isPlainNavigation(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
