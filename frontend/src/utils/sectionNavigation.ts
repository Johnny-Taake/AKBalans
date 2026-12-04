let prepare: (id: string) => Promise<void> = async () => {}
export function setSectionPreparation(callback: typeof prepare) { prepare = callback }
export async function navigateToSection(id: string, behavior: ScrollBehavior = 'smooth') {
  await prepare(id)
  document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' })
}
