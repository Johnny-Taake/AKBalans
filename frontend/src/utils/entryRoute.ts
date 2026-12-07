export const sectionIds = ['home', 'about', 'services', 'advantages', 'reviews', 'hero', 'faq', 'contacts'] as const;
export type SectionId = typeof sectionIds[number];

export function resolveEntryRoute(pathname: string, hash = '') {
  const path = pathname.replace(/\/index\.html$/, '').replace(/^\/+|\/+$/g, '');
  const name = path || hash.replace(/^#/, '');
  if (name === 'consultation') return { section: 'hero' as SectionId, consultation: true };
  if (sectionIds.includes(name as SectionId)) return { section: name as SectionId, consultation: false };
  return undefined;
}
