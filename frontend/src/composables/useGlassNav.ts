import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useModalState } from './useModalState'
import { usesDocumentScroll } from '@/utils/pageScroll'
import { lockBody as lockDocument, unlockBody as unlockDocument } from '@/utils/bodyLock'

const isOpen = ref(false)
const { setNavigationModal } = useModalState()

function lockBody() {
  if (usesDocumentScroll) return lockDocument()
  document.body.classList.add('body-locked')
}
function unlockBody() {
  if (usesDocumentScroll) return unlockDocument()
  document.body.classList.remove('body-locked')
}
function open() {
  if (isOpen.value) return
  isOpen.value = true
  setNavigationModal(true)
  lockBody()
}
function close() {
  if (!isOpen.value) return
  isOpen.value = false
  setNavigationModal(false)
  unlockBody()
}
function toggle() {
  isOpen.value ? close() : open()
}

export function useGlassNav() {
  // закрытие по ESC
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close()
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

  return { isOpen, open, close, toggle }
}
