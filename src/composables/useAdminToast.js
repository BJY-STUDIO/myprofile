import { reactive } from 'vue'

// 单例状态：所有后台模块共享同一个 snackbar
const state = reactive({
  visible: false,
  message: '',
  type: 'info', // 'info' | 'success' | 'error'
})

let hideTimer = null

export function useAdminToast() {
  function showToast(message, type = 'info') {
    state.message = message
    state.type = type
    state.visible = true
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
      state.visible = false
    }, 4000)
  }

  function hideToast() {
    state.visible = false
  }

  return { state, showToast, hideToast }
}
