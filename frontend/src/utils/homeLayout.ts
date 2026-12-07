// Safari's OS token is frozen; use the browser's Version token instead.
// The existing document-scroll opt-in excludes other browsers and standalone apps.
export function usesExpandedSafariHome(userAgent: string, documentScroll: boolean): boolean {
  return documentScroll
    && /\(iPhone[;)]/.test(userAgent)
    && Number(userAgent.match(/Version\/(\d+)/)?.[1] || 0) >= 26;
}
