let prepare: (id: string) => Promise<ScrollBehavior | void> = async () => {}
let commit: (id: string) => void = () => {}
export function setSectionCommit(callback: typeof commit) { commit = callback }
let navigationRequest = 0
let active = false
export function getSectionNavigationState() { return { request: navigationRequest, active } }
const renderedFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
export function setSectionPreparation(callback: typeof prepare) { prepare = callback }
export async function navigateToSection(id: string, behavior: ScrollBehavior = 'smooth', recordHistory = true) {
  const request = ++navigationRequest
  active = true
  try {
    const preparedBehavior = await prepare(id)
    // Vue mounting and WebKit layout are separate steps. Let the newly loaded
    // section acquire its geometry before jumping out of a distant section.
    await renderedFrame()
    if (request !== navigationRequest) return
    if (recordHistory) commit(id)
    document.getElementById(id)?.scrollIntoView({ behavior: preparedBehavior ?? behavior, block: 'start' })
    // Keep background mounts from restoring the old anchor in this frame.
    await renderedFrame()
  } finally {
    if (request === navigationRequest) active = false
  }
}
