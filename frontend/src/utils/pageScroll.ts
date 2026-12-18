import { ref } from 'vue'

export const pageScrolling = ref(false)

// Toolbar collapse has no feature-detection API. Keep this opt-in narrow:
// Safari on iPhone/iPad, excluding other iOS browsers, webviews and installed apps.
export function supportsSafariDocumentScroll(userAgent: string, touchPoints: number, standalone: boolean) {
  const ios = /iPhone|iPad|iPod/.test(userAgent)
    || (/Macintosh/.test(userAgent) && touchPoints > 1)
  return ios && !standalone
    && /Version\/\d+.*Safari\/\d+[.\d]*$/.test(userAgent)
    && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(userAgent)
}

export const usesDocumentScroll = supportsSafariDocumentScroll(
  navigator.userAgent,
  navigator.maxTouchPoints,
  matchMedia('(display-mode: standalone)').matches
    || !!(navigator as Navigator & { standalone?: boolean }).standalone,
)

export function getPageScroller(): HTMLElement | null {
  return usesDocumentScroll
    ? document.scrollingElement as HTMLElement | null
    : document.querySelector<HTMLElement>('.pages')
}

export function getPageObserverRoot(): HTMLElement | null {
  return usesDocumentScroll ? null : document.querySelector<HTMLElement>('.pages')
}

export function getPagePreloadMargin(): string {
  // IntersectionObserver percentages use root WIDTH, even on the vertical
  // axis. Pixel margins give portrait phones a real two-screen head start.
  const height = getPageScroller()?.clientHeight || window.innerHeight;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const conservative = connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || '');
  return conservative ? `0px 0px ${Math.round(height * .5)}px 0px` : `${height}px 0px ${height * 2}px 0px`;
}
