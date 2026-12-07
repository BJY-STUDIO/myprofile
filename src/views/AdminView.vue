<template>
  <div class="admin-view">
    <Transition name="admin-switch" mode="out-in">
      <!-- 未登录：全屏登录表单 -->
      <div v-if="!authToken" key="login" class="admin-login">
        <!-- ======== 缓冲进度条 ======== -->
        <md-linear-progress
          v-if="loader.loadingActive.value"
          :class="{ 'loading-progress--fading': loader.loadingFading.value }"
          class="loading-progress"
          :value="loader.progressValue.value"
          :buffer="loader.progressBuffer.value"
        ></md-linear-progress>

        <div class="admin-login__card" :class="{ 'admin-login__card--loading': loginLoading }">
          <span class="material-symbols-rounded admin-login__icon">admin_panel_settings</span>
          <h1 class="admin-login__title">博客管理后台</h1>
          <p class="admin-login__desc">使用 Strapi CMS 管理员账号登录后即可管理内容</p>

          <form class="admin-login__form" action="#" @submit.prevent="onLogin" autocomplete="on">
            <!-- 隐藏的原生 input，供 Edge/Chrome 密码管理器识别（穿透 Shadow DOM 的锚点） -->
            <input type="email" name="email" autocomplete="email"
              class="admin-login__native-input" tabindex="-1"
              :value="loginEmail" aria-hidden="true" />
            <input type="password" name="password" autocomplete="current-password"
              class="admin-login__native-input" tabindex="-1"
              :value="loginPassword" aria-hidden="true" />
            <md-outlined-text-field
              label="邮箱"
              type="email"
              id="admin-email"
              name="email"
              autocomplete="email"
              :value="loginEmail"
              :disabled="loginLoading"
              @input="loginEmail = $event.target.value"
            ></md-outlined-text-field>
            <md-outlined-text-field
              label="密码"
              type="password"
              id="admin-password"
              name="password"
              autocomplete="current-password"
              :value="loginPassword"
              :disabled="loginLoading"
              @input="loginPassword = $event.target.value"
            ></md-outlined-text-field>
            <div v-if="loginError" class="login-error">{{ loginError }}</div>
            <md-filled-button class="admin-login__submit" :disabled="loginLoading">
              {{ loginLoading ? '登录中...' : '登录' }}
            </md-filled-button>
          </form>

          <div v-if="retryStatus" class="login-retry-status">
            <span class="material-symbols-rounded login-retry-status__icon">hourglass_top</span>
            <span class="login-retry-status__text">{{ retryStatus }}</span>
          </div>

          <div class="admin-login__hint">
            <span class="material-symbols-rounded">open_in_new</span>
            <span>或前往 <a :href="strapiAdminUrl" target="_blank" rel="noopener noreferrer">Strapi 后台</a></span>
          </div>
        </div>
      </div>

      <!-- 已登录：模块内容（导航由 App.vue NavigationRail 处理） -->
      <div v-else key="content" class="admin-content">
        <Transition name="admin-tab" mode="out-in">
          <AdminDashboard v-if="activeModule === 'dashboard'" key="dashboard" :token="authToken" />
          <ArticleManager v-else-if="activeModule === 'articles'" key="articles" :token="authToken" />
          <CardStyleManager v-else-if="activeModule === 'cards'" key="cards" :token="authToken" />
          <PagesManager v-else-if="activeModule === 'pages'" key="pages" :token="authToken" />
          <NavManager v-else-if="activeModule === 'navigation'" key="navigation" :token="authToken" />
          <MediaManager v-else-if="activeModule === 'media'" key="media" :token="authToken" />
          <AdminSettings v-else-if="activeModule === 'settings'" key="settings" :token="authToken" />
        </Transition>
      </div>
    </Transition>

    <!-- 全局操作反馈 snackbar -->
    <AdminSnackbar />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { strapiAdminLogin, strapiAdminMe, AuthExpiredError } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import ArticleManager from '@/components/admin/ArticleManager.vue'
import CardStyleManager from '@/components/admin/CardStyleManager.vue'
import NavManager from '@/components/admin/NavManager.vue'
import PagesManager from '@/components/admin/PagesManager.vue'
import AdminDashboard from '@/components/admin/AdminDashboard.vue'
import AdminSnackbar from '@/components/admin/AdminSnackbar.vue'
import AdminComingSoon from '@/components/admin/AdminComingSoon.vue'
import AdminSettings from '@/components/admin/AdminSettings.vue'
import MediaManager from '@/components/admin/MediaManager.vue'
import '@material/web/button/filled-button'
import '@material/web/textfield/outlined-text-field'
import '@material/web/progress/linear-progress'

const route = useRoute()
const router = useRouter()

// ===== Strapi 配置 =====
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api').replace(/\/api$/, '')
const strapiAdminUrl = `${API_BASE}/admin`

// ===== 认证状态（从 sessionStorage 初始化，避免刷新时闪登录页） =====
const ADMIN_TOKEN_KEY = 'strapi-admin-token'
const authToken = ref(sessionStorage.getItem(ADMIN_TOKEN_KEY) || '')
const loginEmail = ref('')
const loginPassword = ref('')
const loginError = ref('')
const loginLoading = ref(false)
const retryStatus = ref('')

// ===== 进度条 + 冷启动重试 =====
const loader = useAdminLoader()

async function onLogin() {
  if (loginLoading.value) return
  loginLoading.value = true
  loginError.value = ''
  retryStatus.value = ''

  try {
    const token = await loader.loginWithRetry(
      () => strapiAdminLogin(loginEmail.value, loginPassword.value),
      (msg) => { retryStatus.value = msg }
    )
    if (token) {
      onLoginSuccess(token)
    } else {
      loginError.value = '登录失败：服务器暂时不可用，请稍后再试'
    }
  } catch (error) {
    const status = Number(error?.status)
    if (status === 400 || status === 401) {
      loginError.value = '邮箱或密码错误，请检查后重试'
    } else if (status === 403) {
      loginError.value = '该账号没有管理后台登录权限'
    } else {
      loginError.value = '登录失败，请检查账号信息后重试'
    }
  } finally {
    loginLoading.value = false
    if (!authToken.value) retryStatus.value = ''
  }
}

function onLoginSuccess(token) {
  // 触发 Edge/Chrome 密码管理器保存提示
  try {
    if (navigator.credentials && loginEmail.value && loginPassword.value) {
      navigator.credentials.store(
        new PasswordCredential({ id: loginEmail.value, password: loginPassword.value, name: loginEmail.value })
      ).catch(() => {}) // 静默忽略不支持的情况
    }
  } catch {}

  authToken.value = token
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token)
  loginEmail.value = ''
  loginPassword.value = ''
  loginError.value = ''
  retryStatus.value = ''

  // 进度条完成 + fadeOut
  loader.progressValue.value = 1
  loader.progressBuffer.value = 1
  loader.fadeOutProgress()
}

// ===== 模块切换（由 NavigationRail 通过 route.query.tab 驱动） =====
// 未知 tab 回退 dashboard，避免空白内容区
const VALID_MODULES = ['dashboard', 'articles', 'cards', 'pages', 'navigation', 'media', 'settings']
const activeModule = computed(() =>
  VALID_MODULES.includes(route.query.tab) ? route.query.tab : 'dashboard'
)

// 登录后确保 URL 有 tab 参数
watch([authToken, () => route.query.tab], ([token, tab]) => {
  if (token && route.path === '/admin' && !tab) {
    router.replace({ path: '/admin', query: { tab: 'dashboard' } })
  }
}, { immediate: true })

// ===== Token 过期自动跳登录 =====
function handleAuthExpired() {
  authToken.value = ''
  sessionStorage.removeItem(ADMIN_TOKEN_KEY)
}

onMounted(() => {
  // 监听全局 401 事件（由 articleService checkAdminResponse 派发）
  window.addEventListener('auth:expired', handleAuthExpired)

  // 验证现有 token 是否仍然有效
  if (authToken.value) {
    strapiAdminMe(authToken.value).catch((error) => {
      if (error instanceof AuthExpiredError) {
        handleAuthExpired()
      } else {
        // 网络异常或临时 5xx 不代表 token 失效，保留会话供模块重试。
        console.warn('[AdminView] 暂时无法验证当前会话:', error?.message)
      }
    })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('auth:expired', handleAuthExpired)
})
</script>

<style scoped>
/* ===== Admin View 根容器 ===== */
.admin-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

/* ===== 登录↔内容切换过渡（Vue Transition） ===== */
.admin-switch-enter-active {
  transition: opacity 200ms var(--md-sys-motion-easing-emphasized-decelerate);
}

.admin-switch-leave-active {
  transition: opacity 150ms var(--md-sys-motion-easing-emphasized-accelerate);
}

.admin-switch-enter-from,
.admin-switch-leave-to {
  opacity: 0;
}

/* ===== Tab 切换过渡 ===== */
.admin-tab-enter-active {
  transition: opacity 200ms var(--md-sys-motion-easing-emphasized-decelerate);
}

.admin-tab-leave-active {
  transition: opacity 150ms var(--md-sys-motion-easing-emphasized-accelerate);
}

.admin-tab-enter-from,
.admin-tab-leave-to {
  opacity: 0;
}

/* ===== 登录页 ===== */
.admin-login {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  padding: 48px 24px;
  position: relative;
  flex: 1;
}

/* ===== 隐藏原生 input（供浏览器密码管理器识别，不显示在 UI 中） ===== */
.admin-login__native-input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
  opacity: 0;
}

/* ======== 缓冲进度条 ======== */
/* 只覆盖右侧内容区域，不占用 nav rail (80px) */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #6750a4);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, #e6e0e9);
  transition: opacity var(--md-sys-motion-duration-medium2) var(--md-sys-motion-easing-standard-decelerate);
}

.loading-progress--fading {
  opacity: 0;
}

.admin-login__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 420px;
  width: 100%;
  padding: 48px 32px;
  border-radius: var(--md-sys-shape-corner-extra-large);
  background: var(--md-sys-color-surface-container-low, #f8f1f6);
  transition: opacity var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-standard);
  animation: login-card-enter var(--md-sys-motion-duration-short2) linear var(--md-sys-motion-duration-short2) both;
}

.admin-login__card--loading {
  opacity: 0.85;
}

@keyframes login-card-enter {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.admin-login__icon {
  font-size: 48px;
  color: var(--md-sys-color-primary, #6750a4);
  margin-bottom: 16px;
}

.admin-login__title {
  font-family: var(--md-sys-typescale-headline-m-font-family);
  font-size: var(--md-sys-typescale-headline-m-font-size);
  font-weight: var(--md-sys-typescale-headline-m-font-weight);
  letter-spacing: var(--md-sys-typescale-headline-m-letter-spacing);
  line-height: var(--md-sys-typescale-headline-m-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-headline-m-font-variation-GRAD), "opsz" var(--md-sys-typescale-headline-m-font-variation-opsz);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
}

.admin-login__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0 0 32px;
  text-align: center;
  line-height: 1.5;
}

.admin-login__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.admin-login__submit {
  margin-top: 8px;
  width: 100%;
}

.admin-login__hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.admin-login__hint a {
  color: var(--md-sys-color-primary, #6750a4);
  text-decoration: none;
}

.admin-login__hint a:hover {
  text-decoration: underline;
}

.login-error {
  font-size: 13px;
  color: var(--md-sys-color-error, #b3261e);
}

/* ===== 重试状态提示 ===== */
.login-retry-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 8px 16px;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
}

.login-retry-status__icon {
  font-size: 18px;
  color: var(--md-sys-color-on-tertiary-container, #31111d);
  animation: spin 1.5s linear infinite;
}

.login-retry-status__text {
  font-family: var(--md-sys-typescale-body-m-font-family);
  font-size: var(--md-sys-typescale-body-m-font-size);
  font-weight: var(--md-sys-typescale-body-m-font-weight);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ===== 已登录内容区 ===== */
.admin-content {
  flex: 1;
  min-height: 100%;
}

/* ===== 移动端：nav rail 隐藏，progress bar 全宽 ===== */
@media (max-width: 840px) {
  .loading-progress {
    left: 0;
    width: 100%;
  }
}

/* ===== 暗色主题 ===== */
:global([data-theme="dark"]) .admin-login__card {
  background: var(--md-sys-color-surface-container-low, #1d1b20);
}

:global([data-theme="dark"]) .login-retry-status {
  background: var(--md-sys-color-tertiary-container, #31111d);
}

:global([data-theme="dark"]) .login-retry-status__icon,
:global([data-theme="dark"]) .login-retry-status__text {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}
</style>
