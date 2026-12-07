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
