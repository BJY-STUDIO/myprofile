<template>
  <Transition name="admin-snackbar">
    <div
      v-if="state.visible"
      class="admin-snackbar"
      :class="`admin-snackbar--${state.type}`"
      role="status"
      aria-live="polite"
    >
      <span class="material-symbols-rounded admin-snackbar__icon">{{ iconFor(state.type) }}</span>
      <span class="admin-snackbar__text">{{ state.message }}</span>
    </div>
  </Transition>
</template>

<script setup>
import { useAdminToast } from '@/composables/useAdminToast'

const { state } = useAdminToast()

function iconFor(type) {
  if (type === 'error') return 'error'
  if (type === 'success') return 'check_circle'
  return 'info'
}
</script>

<style scoped>
.admin-snackbar {
  position: fixed;
  left: 50%;
  bottom: 32px;
  transform: translateX(-50%);
  z-index: 200;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 14px 20px;
  border-radius: var(--md-sys-shape-corner-large);
  background: var(--md-sys-color-inverse-surface, #322f35);
  color: var(--md-sys-color-inverse-on-surface, #f5eff7);
  font-family: 'Google Sans', 'Noto Sans SC', system-ui, sans-serif;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  box-shadow: var(--md-sys-elevation-2);
  pointer-events: none;
}

.admin-snackbar__icon {
  font-size: 20px;
  flex-shrink: 0;
}

.admin-snackbar--success .admin-snackbar__icon {
  color: #a8e6a3;
}

.admin-snackbar--error .admin-snackbar__icon {
  color: #ffb4a8;
}

.admin-snackbar--info .admin-snackbar__icon {
  color: #d0bcff;
}

/* 进入/离开动画 */
.admin-snackbar-enter-active {
  transition: opacity 250ms var(--md-sys-motion-easing-emphasized-decelerate),
    transform 250ms var(--md-sys-motion-easing-emphasized-decelerate);
}

.admin-snackbar-leave-active {
  transition: opacity 200ms var(--md-sys-motion-easing-emphasized-accelerate),
    transform 200ms var(--md-sys-motion-easing-emphasized-accelerate);
}

.admin-snackbar-enter-from,
.admin-snackbar-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(12px);
}
</style>
