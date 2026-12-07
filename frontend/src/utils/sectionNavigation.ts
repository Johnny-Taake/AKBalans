let prepare: (id: string) => Promise<ScrollBehavior | void> = async () => {}
let navigationRequest = 0
export function setSectionPreparation(callback: typeof prepare) { prepare = callback }
export async function navigateToSection(id: string, behavior: ScrollBehavior = 'smooth') {
  const request = ++navigationRequest
  const preparedBehavior = await prepare(id)
  if (request !== navigationRequest) return
  document.getElementById(id)?.scrollIntoView({ behavior: preparedBehavior ?? behavior, block: 'start' })
}
