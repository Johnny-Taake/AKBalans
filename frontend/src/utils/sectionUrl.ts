import { getPageSeo, siteOrigin } from './seo.ts';

// Firefox mobile may reveal its toolbar on History API URL changes. There is
// no toolbar-visibility API; suppress only passive scroll writes in this family.
// Explicit links, entry normalization and back/forward still update normally.
export function allowsScrollUrlUpdates(userAgent: string) {
  return !(/FxiOS\//.test(userAgent)
    || (/Android/.test(userAgent) && /Firefox\//.test(userAgent)));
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
}

export function isPlainNavigation(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
