// Components register media separately from section layout. Navigation can warm
// an already mounted, distant section without waiting for its downloads.
const preparations = new Map<string, Set<() => void | Promise<void>>>();
export function registerSectionMedia(element: Element, prepare: () => void | Promise<void>) {
  const id = element.closest('.screen[id]')?.id;
  if (!id) return () => {};
  const callbacks = preparations.get(id) ?? new Set();
  callbacks.add(prepare);
  preparations.set(id, callbacks);
  return () => {
    callbacks.delete(prepare);
    if (!callbacks.size) preparations.delete(id);
  };
}
export async function prepareSectionAssets(id: string): Promise<void> {
  await Promise.allSettled([...(preparations.get(id) ?? [])].map(prepare => prepare()));
}
