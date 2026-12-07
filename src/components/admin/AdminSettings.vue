<template>
  <div class="admin-settings">
    <div class="settings-body">
      <!-- 页头 -->
      <header class="settings-header">
        <h1 class="settings-header__title">设置</h1>
        <p class="settings-header__subtitle">管理后台外观与账户信息</p>
      </header>

      <!-- 外观 -->
      <section class="settings-card" aria-labelledby="settings-appearance">
        <h2 id="settings-appearance" class="settings-card__title">外观</h2>
        <p class="settings-card__desc">选择界面的明暗模式，「跟随系统」会随系统偏好自动切换。</p>
        <div class="mode-options" role="radiogroup" aria-label="明暗模式">
          <button
            v-for="opt in modeOptions"
            :key="opt.value"
            type="button"
            class="mode-option"
            :class="{ 'mode-option--active': mode === opt.value }"
            role="radio"
            :aria-checked="mode === opt.value"
            @click="setMode(opt.value)"
          >
            <span class="material-symbols-rounded mode-option__icon">{{ opt.icon }}</span>
            <span class="mode-option__label">{{ opt.label }}</span>
            <span v-if="mode === opt.value" class="material-symbols-rounded mode-option__check">check_circle</span>
          </button>
        </div>
      </section>

      <!-- 账户 -->
      <section class="settings-card" aria-labelledby="settings-account">
        <h2 id="settings-account" class="settings-card__title">账户</h2>
        <p class="settings-card__desc">当前登录的 Strapi 管理员账户。</p>
        <div v-if="accountStatus === 'loaded'" class="account-row">
          <div class="account-avatar" aria-hidden="true">{{ avatarInitial }}</div>
          <div class="account-info">
            <span class="account-info__name">{{ displayName }}</span>
            <span class="account-info__email">{{ account.email || '—' }}</span>
          </div>
          <span class="account-role">管理员</span>
        </div>
        <div v-else-if="accountStatus === 'error'" class="account-error" role="alert">
          <span class="material-symbols-rounded account-error__icon" aria-hidden="true">cloud_off</span>
          <div class="account-error__content">
            <span class="account-error__title">账户信息加载失败</span>
            <span class="account-error__desc">暂时无法获取当前账户，请检查网络后重试。</span>
          </div>
          <button type="button" class="account-error__retry" @click="loadAccount">
            <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
            重试
          </button>
        </div>
        <div v-else class="account-row" role="status" aria-label="正在加载账户信息">
          <div class="skeleton skeleton--avatar" aria-hidden="true"></div>
          <div class="account-info" aria-hidden="true">
            <div class="skeleton skeleton--line"></div>
            <div class="skeleton skeleton--line-short"></div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, onBeforeUnmount } from 'vue'
import { applyThemeFromHCT } from '@/utils/theme'
import { strapiAdminMe } from '@/services/articleService'

const props = defineProps({ token: { type: String, required: true } })

// ===== 外观：明暗模式 =====
const mode = ref(localStorage.getItem('m3-dark-mode') || 'system')
const modeOptions = [
  { value: 'light', label: '浅色', icon: 'light_mode' },
  { value: 'dark', label: '深色', icon: 'dark_mode' },
  { value: 'system', label: '跟随系统', icon: 'contrast' },
]

function setMode(value) {
  mode.value = value
  localStorage.setItem('m3-dark-mode', value)
  const hue = parseFloat(localStorage.getItem('m3-hue') || '270')
  const chroma = parseFloat(localStorage.getItem('m3-chroma') || '55')
  applyThemeFromHCT(hue, chroma, value)
}

// 系统偏好变化时，仅「跟随系统」需要重新应用
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
function onSystemThemeChange() {
  if (mode.value === 'system') setMode('system')
}
onMounted(() => systemThemeQuery.addEventListener('change', onSystemThemeChange))
onUnmounted(() => systemThemeQuery.removeEventListener('change', onSystemThemeChange))

// ===== 账户信息 =====
const account = ref({})
const accountStatus = ref('loading')
let accountRequestId = 0

const displayName = computed(() => {
  const full = `${account.value.firstname || ''} ${account.value.lastname || ''}`.trim()
  return full || account.value.username || account.value.email || '管理员'
})
const avatarInitial = computed(() => displayName.value.charAt(0).toUpperCase())

async function loadAccount() {
  const requestId = ++accountRequestId
  accountStatus.value = 'loading'
  try {
    const result = await strapiAdminMe(props.token)
    if (requestId !== accountRequestId) return
    account.value = result || {}
    accountStatus.value = 'loaded'
  } catch (e) {
    if (requestId !== accountRequestId) return
    account.value = {}
    accountStatus.value = 'error'
    console.warn('[AdminSettings] 获取账户信息失败:', e.message)
  }
}

onMounted(loadAccount)
onBeforeUnmount(() => { accountRequestId++ })
</script>

<style scoped>
/* ===== 根容器 ===== */
.admin-settings {
  background: var(--md-sys-color-surface, #fffbfe);
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  min-height: 100%;
}

.settings-body {
  max-width: 960px;
  margin: 0 auto;
  padding: 40px 80px 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* ===== 页头 ===== */
.settings-header__title {
  font-size: 28px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
  line-height: 1.3;
}
.settings-header__subtitle {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
  line-height: 1.5;
}

/* ===== 通用卡片 ===== */
.settings-card {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: none;
  padding: 24px;
}
.settings-card__title {
  font-size: 20px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
}
.settings-card__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0 0 20px;
  line-height: 1.5;
}

/* ===== 明暗模式选项 ===== */
.mode-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.mode-option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 12px 16px;
  border-radius: var(--md-sys-shape-corner-medium);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-surface, #fffbfe);
  cursor: pointer;
  font-family: inherit;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard),
    border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.mode-option:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface, #fffbfe) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}
.mode-option--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  border-color: var(--md-sys-color-secondary-container, #e8def8);
}
.mode-option--active:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}
.mode-option:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}
.mode-option__icon {
  font-size: 28px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.mode-option--active .mode-option__icon {
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}
.mode-option__label {
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}
.mode-option--active .mode-option__label {
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}
.mode-option__check {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 18px;
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  font-variation-settings: 'FILL' 1;
}

/* ===== 账户加载错误 ===== */
.account-error {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface, #fffbfe);
}
.account-error__icon {
  flex-shrink: 0;
  font-size: 24px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.account-error__content {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}
.account-error__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}
.account-error__desc {
  font-size: 13px;
  line-height: 1.5;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.account-error__retry {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
  padding: 0 16px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.account-error__retry:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}
.account-error__retry:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}
.account-error__retry .material-symbols-rounded {
  font-size: 18px;
}

/* ===== 账户行 ===== */
.account-row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.account-avatar {
  width: 56px;
  height: 56px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary-container, #eaddff);
  color: var(--md-sys-color-on-primary-container, #21005d);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 600;
  flex-shrink: 0;
}
.account-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}
.account-info__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}
.account-info__email {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.account-role {
  font-size: 12px;
  font-weight: 500;
  padding: 4px 12px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
  white-space: nowrap;
}

/* ===== 骨架屏 ===== */
.skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-high, #ece6f0) 25%, var(--md-sys-color-outline-variant, #e6e0e9) 50%, var(--md-sys-color-surface-container-high, #ece6f0) 75%);
  background-size: 200% 100%;
  animation: settings-skeleton-shimmer 1.5s linear infinite;
}
@keyframes settings-skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.skeleton--avatar { width: 56px; height: 56px; border-radius: var(--md-sys-shape-corner-full); flex-shrink: 0; }
.skeleton--line { width: 40%; height: 16px; border-radius: var(--md-sys-shape-corner-small); }
.skeleton--line-short { width: 60%; height: 14px; border-radius: var(--md-sys-shape-corner-small); }

/* ===== 响应式 ===== */
@media (max-width: 1294px) {
  .settings-body { padding: 32px 32px 24px; }
}
@media (max-width: 840px) {
  .settings-body { padding: 24px 24px 16px; }
}
@media (max-width: 600px) {
  .settings-body { padding: 20px 16px 16px; }
  .mode-options { grid-template-columns: 1fr; }
  .account-role { display: none; }
  .account-error { flex-wrap: wrap; }
  .account-error__retry { width: 100%; }
}
</style>

<style>
/* ===== 暗色主题 ===== */
[data-theme="dark"] .admin-settings {
  background: var(--md-sys-color-surface-dim, #141314);
}
[data-theme="dark"] .settings-card {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}
[data-theme="dark"] .mode-option {
  background: var(--md-sys-color-surface-container-low, #1c1b1f);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}
[data-theme="dark"] .mode-option:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container-low, #1c1b1f) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}
[data-theme="dark"] .mode-option--active {
  background: var(--md-sys-color-secondary-container, #4a4458);
  border-color: var(--md-sys-color-secondary-container, #4a4458);
}
[data-theme="dark"] .mode-option--active:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #4a4458) 92%, var(--md-sys-color-on-secondary-container, #e8def8));
}
[data-theme="dark"] .skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-low, #1c1b1f) 25%, var(--md-sys-color-surface-container-high, #2b2930) 50%, var(--md-sys-color-surface-container-low, #1c1b1f) 75%);
  background-size: 200% 100%;
}
</style>
