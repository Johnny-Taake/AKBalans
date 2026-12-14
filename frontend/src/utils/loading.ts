// Always release the timer, including when the original request fails.
export function withTimeout<T>(task: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Loading timed out')), milliseconds);
    task.then(value => { clearTimeout(timer); resolve(value); }, error => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export function waitForStylesheet(link: HTMLLinkElement, milliseconds = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      link.removeEventListener('load', onLoad);
      link.removeEventListener('error', onError);
      if (error) reject(error);
      else { link.media = 'all'; resolve(); }
    };
    const onLoad = () => finish();
    const onError = () => finish(new Error('Application stylesheet unavailable'));
    const timer = setTimeout(() => finish(new Error('Stylesheet loading timed out')), milliseconds);
    link.addEventListener('load', onLoad);
    link.addEventListener('error', onError);
    // A cached stylesheet can finish before the module registers its listeners.
    // Browsers may expose an empty sheet for an unsuccessful download.
    try {
      if (link.sheet?.cssRules.length) finish();
    } catch {
      // Failed same-origin requests can leave an inaccessible sheet in Chromium.
      finish(new Error('Application stylesheet unavailable'));
    }
  });
}

// Font CSS is deliberately non-blocking so the custom loader can paint first.
// Its load must finish BEFORE FontFaceSet is inspected: fonts.ready alone can
// resolve while an external stylesheet has not yet declared any font faces.
export function waitForFontStylesheet(link: HTMLLinkElement, milliseconds = 15000): Promise<void> {
  return new Promise(resolve => {
    const finish = (loaded: boolean) => {
      clearTimeout(timer);
      link.removeEventListener('load', onLoad);
      link.removeEventListener('error', onError);
      link.dataset.fontState = loaded ? 'loaded' : 'failed';
      link.media = loaded ? 'all' : 'not all';
      if (!loaded) {
        // A timed-out stylesheet must not apply later and swap visible text.
        link.onload = null;
        link.disabled = true;
      }
      resolve();
    };
    const onLoad = () => finish(true);
    const onError = () => finish(false);
    const timer = setTimeout(onError, milliseconds);
    link.addEventListener('load', onLoad);
    link.addEventListener('error', onError);
    if (link.dataset.fontState === 'failed') finish(false);
    // sheet presence is safe cross-origin; reading cssRules is not.
    else if (link.dataset.fontState === 'loaded' || link.sheet) finish(true);
  });
}

export async function waitForPageFonts(element: HTMLElement): Promise<void> {
  await Promise.all([...document.querySelectorAll<HTMLLinkElement>('link[data-font-styles]')]
    .map(link => waitForFontStylesheet(link)));
  const fonts = new Map<string, string>();
  for (const node of [element, ...element.querySelectorAll<HTMLElement>('*')]) {
    const text = [...node.childNodes].filter(child => child.nodeType === Node.TEXT_NODE)
      .map(child => child.textContent || '').join('').trim();
    if (!text) continue;
    const style = getComputedStyle(node);
    if (style.display === 'none') continue;
    const descriptor = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    // Real text also requests Cyrillic/unicode subsets, not just Latin faces.
    fonts.set(descriptor, (fonts.get(descriptor) || '') + text);
  }
  await Promise.allSettled([...fonts].map(([font, text]) => document.fonts.load(font, text)));
  // Includes the browser's layout pass after the fonts have loaded or failed.
  await document.fonts.ready;
}
