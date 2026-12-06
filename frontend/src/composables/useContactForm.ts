import { reactive, computed, watch, toRefs } from 'vue'
import axios from 'axios'
import { useModalState } from './useModalState'

const STORAGE_KEY = 'contactFormDraft_v1'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^[\+]?[0-9\s\-\(\)]{7,20}$/

// All CTA instances edit one draft; modal and validation state stay local.
const draft = reactive({ name: '', email: '', phone: '', message: '', consent: false })

if (typeof window !== 'undefined') {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null')
    if (saved && typeof saved === 'object') {
      for (const field of ['name', 'email', 'phone', 'message'] as const) {
        if (typeof saved[field] === 'string') draft[field] = saved[field]
      }
      if (typeof saved.consent === 'boolean') draft.consent = saved.consent
    }
  } catch { }
}

watch(draft, (value) => {
  if (typeof window === 'undefined') return
  try {
    if (value.name || value.email || value.phone || value.message || value.consent) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } else {
      sessionStorage.removeItem(STORAGE_KEY)
    }
  } catch { }
}, { deep: true, flush: 'sync' })

export function useContactForm() {
  const { setContactModal } = useModalState()

  const state = reactive({
    ...toRefs(draft),
    isOpen: false,
    loading: false,
    serverOk: null as boolean | null,
    serverMsg: '',
    touched: { name: false, email: false, phone: false, message: false, consent: false },
  })

  const isEmailValid = computed(() => !!state.email && EMAIL_RE.test(state.email))
  const isPhoneValid = computed(() => !state.phone || PHONE_RE.test(state.phone))
  const isMessageValid = computed(() => state.message.trim().length > 0)
  const canSubmit = computed(() =>
    !!state.name && isEmailValid.value && isPhoneValid.value && isMessageValid.value && state.consent && !state.loading
  )

  function open() {
    if (![state.name, state.email, state.phone, state.message].some(value => value.trim()) && !state.consent) {
      state.touched = { name: false, email: false, phone: false, message: false, consent: false }
    }
    state.isOpen = true
    state.serverMsg = ''
    state.serverOk = null
    setContactModal(true)
  }
  function close() {
    state.isOpen = false
    setContactModal(false)
  }
  function markAllTouched() {
    state.touched = { name: true, email: true, phone: true, message: true, consent: true }
  }
  function resetForm() {
    state.name = ''
    state.email = ''
    state.phone = ''
    state.message = ''
    state.consent = false
    state.serverMsg = ''
    state.serverOk = null
    state.touched = { name: false, email: false, phone: false, message: false, consent: false }
    if (typeof window !== 'undefined') {
      try { sessionStorage.removeItem(STORAGE_KEY) } catch { }
    }
  }

  function handleSubmitError(err: unknown) {
    if (axios.isAxiosError(err) && err.response) {
      const s = err.response.status
      if (s === 429) {
        state.serverOk = false
        state.serverMsg = 'Вы уже отправили максимум заявок. Пожалуйста, подождите. Если с вами не свяжутся, вы сможете отправить повторную заявку.'
        return
      }
      if ([400, 401, 403, 404, 409, 422].includes(s)) {
        state.serverOk = false
        state.serverMsg = 'Не удалось отправить заявку. Проверьте данные и попробуйте ещё раз.'
        return
      }
    }
    state.serverOk = false
    state.serverMsg = 'Произошла ошибка. Попробуйте позже.'
  }

  return {
    state,
    isEmailValid,
    isPhoneValid,
    isMessageValid,
    canSubmit,
    open,
    close,
    markAllTouched,
    resetForm,
    handleSubmitError,
  }
}
