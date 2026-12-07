import { nextTick, onBeforeUnmount, watch } from 'vue'

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

// 为自定义模态框统一提供初始焦点、焦点循环、Escape 关闭和焦点恢复。
export function useDialogFocus(isOpen, dialogRef, onClose, options = {}) {
  const initialFocus = options.initialFocus || '[data-dialog-initial-focus]'
  let previousActiveElement = null
  let active = false
  let activationId = 0

  function getFocusableElements() {
    const dialog = dialogRef.value
    if (!dialog) return []
    return [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)]
      .filter(element => element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true')
  }

  function focusDialog() {
    const dialog = dialogRef.value
    if (!dialog || !active) return
    const target = dialog.querySelector(initialFocus) || getFocusableElements()[0] || dialog
    target.focus({ preventScroll: true })
  }

  function handleKeydown(event) {
    if (!active || !dialogRef.value) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return

    const focusable = getFocusableElements()
    if (!focusable.length) {
      event.preventDefault()
      focusDialog()
      return
    }

    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const current = document.activeElement
    if (event.shiftKey && (current === first || !dialogRef.value.contains(current))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (current === last || !dialogRef.value.contains(current))) {
      event.preventDefault()
      first.focus()
    }
  }

  function handleFocusIn(event) {
    if (!active || !dialogRef.value || dialogRef.value.contains(event.target)) return
    focusDialog()
  }

  function stopListening() {
    document.removeEventListener('keydown', handleKeydown, true)
    document.removeEventListener('focusin', handleFocusIn, true)
  }

  async function activate() {
    const currentActivation = ++activationId
    previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
    active = true
    document.addEventListener('keydown', handleKeydown, true)
    document.addEventListener('focusin', handleFocusIn, true)
    await nextTick()
    if (active && currentActivation === activationId) focusDialog()
  }

  function deactivate(restoreFocus = true) {
    if (!active) return
    active = false
    activationId++
    stopListening()
    const target = previousActiveElement
    previousActiveElement = null
    if (restoreFocus && target?.isConnected) {
      nextTick(() => target.isConnected && target.focus({ preventScroll: true }))
    }
  }

  watch(isOpen, open => {
    if (open) activate()
    else deactivate()
  }, { immediate: true, flush: 'post' })

  onBeforeUnmount(() => deactivate(false))
}
