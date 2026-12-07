<template>
  <div class="admin-dashboard">
    <!-- ======== 缓冲进度条 ======== -->
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <!-- ======== 骨架屏 ======== -->
    <div v-if="!loader.dataLoaded.value" class="skeleton-container">
      <section class="dashboard-greeting">
        <div class="skeleton skeleton--title"></div>
        <div class="skeleton skeleton--subtitle"></div>
      </section>
      <section class="dashboard-section">
        <div class="stats-grid">
          <div class="skeleton skeleton--stat-card" v-for="i in 4" :key="i"></div>
        </div>
      </section>
      <section class="dashboard-section">
        <div class="skeleton skeleton--section-title"></div>
        <div class="skeleton skeleton--card-wide"></div>
      </section>
      <section class="dashboard-section">
        <div class="skeleton skeleton--section-title"></div>
        <div class="skeleton-list">
          <div class="skeleton skeleton--list-item"></div>
          <div class="skeleton skeleton--list-item"></div>
          <div class="skeleton skeleton--list-item"></div>
        </div>
      </section>
      <section class="dashboard-section">
        <div class="skeleton skeleton--section-title"></div>
        <div class="quick-actions-grid">
          <div class="skeleton skeleton--action-card" v-for="i in 4" :key="i"></div>
        </div>
      </section>
    </div>

    <!-- ======== 加载失败 ======== -->
    <div v-else-if="loader.loadError.value" class="dashboard-load-error" role="alert">
      <span class="material-symbols-rounded">cloud_off</span>
      <h1>概览加载失败</h1>
      <p>文章数据加载失败，请检查网络或服务器状态后重试。</p>
      <button type="button" class="dashboard-load-error__retry" @click="loadArticles">
        <span class="material-symbols-rounded">refresh</span>
        <span>重新加载</span>
      </button>
    </div>

    <!-- ======== 真实内容 ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">

      <!-- ======== 顶部导航栏（共享组件） ======== -->
      <AdminTopbar @new-article="onQuickAction('new-article')" @search="goToArticleSearch" />

      <!-- 内容区统一 padding -->
      <div class="dashboard-body">

        <!-- 1. 问候模块 -->
        <section class="dashboard-greeting">
          <h1 class="dashboard-greeting__title">{{ greetingText }}，{{ adminName || '管理员' }}</h1>
          <p class="dashboard-greeting__subtitle">这是您博客的最新动态。</p>
        </section>

        <!-- 2. Stats 统计概览 -->
        <section class="dashboard-section dashboard-stats" aria-label="博客统计">
          <div class="stats-grid">
            <button
              v-for="card in statCards"
              :key="card.key"
              class="stat-card"
              type="button"
              :aria-label="`查看${card.label}`"
              @click="onStatClick(card)"
            >
              <div class="stat-card__icon" :class="`stat-card__icon--${card.mod}`">
                <span class="material-symbols-rounded">{{ card.icon }}</span>
              </div>
              <div class="stat-card__text">
                <span class="stat-card__value">{{ card.value }}</span>
                <span class="stat-card__label">{{ card.label }}</span>
              </div>
            </button>
          </div>
        </section>

        <!-- 3. 继续写作 — 用最近编辑的文章做占位 -->
        <section v-if="continueArticle" class="dashboard-section">
          <h2 class="dashboard-section__title">继续写作</h2>
          <div class="continue-card">
            <div class="continue-card__thumb">
              <span class="material-symbols-rounded continue-card__thumb-icon">
                {{ continueArticle.status === 'published' ? 'article' : 'edit_note' }}
              </span>
            </div>
            <div class="continue-card__body">
              <span class="continue-card__title">{{ continueArticle.title || '(无标题)' }}</span>
              <span class="continue-card__desc">{{ continueArticle.description || '暂无描述' }}</span>
              <span class="continue-card__meta">最近编辑：{{ formatRelativeTime(continueArticle.updatedAt) }}</span>
            </div>
            <div class="continue-card__actions">
              <button type="button" class="continue-card__action" aria-label="继续写作" @click="onContinueWriting(continueArticle)">
                <span>继续写作</span>
                <span class="material-symbols-rounded">arrow_forward</span>
              </button>
            </div>
          </div>
        </section>

        <!-- 4. Recent articles -->
        <section class="dashboard-section">
          <div class="dashboard-section__header">
            <h2 class="dashboard-section__title">最近文章</h2>
            <button class="dashboard-section__link" @click="goToArticles">
              查看全部 <span class="material-symbols-rounded">arrow_forward</span>
            </button>
          </div>
          <div class="recent-list" v-if="recentArticles.length">
            <div
              v-for="(art, idx) in recentArticles"
              :key="art.documentId"
              class="recent-item"
              :class="{ 'recent-item--last': idx === recentArticles.length - 1 }"
              role="button"
              tabindex="0"
              :aria-label="`编辑文章：${art.title || '无标题'}`"
              @click="onArticleClick(art)"
              @keydown.enter.prevent="onArticleClick(art)"
              @keydown.space.prevent="onArticleClick(art)"
            >
              <!-- 封面图占位 -->
              <div class="recent-item__thumb" :class="getArticleThumbClass(art)">
                <span class="material-symbols-rounded">{{ art.status === 'published' ? 'article' : 'edit_note' }}</span>
              </div>
              <!-- 标题+描述 -->
              <div class="recent-item__body">
                <span class="recent-item__title">{{ art.title || '(无标题)' }}</span>
                <span class="recent-item__desc">{{ art.description || '暂无描述' }}</span>
              </div>
              <!-- 状态 -->
              <span
                class="recent-item__status"
                :class="art.status === 'published' ? 'recent-item__status--published' : 'recent-item__status--draft'"
              >
                {{ art.status === 'published' ? '已发布' : '草稿' }}
              </span>
              <!-- 日期 -->
              <span class="recent-item__date">{{ formatDate(art.date || art.createdAt) }}</span>
              <!-- 分类标签 -->
              <div class="recent-item__tags" v-if="art.tags && art.tags.length">
                <AdminTag
                  v-for="(tag, ti) in getVisibleTags(art.tags)"
                  :key="ti"
                  :label="tag"
                />
              </div>
            </div>
          </div>
          <div v-else class="empty-state">
            <span class="material-symbols-rounded empty-state__icon">article</span>
            <p class="empty-state__text">暂无文章</p>
          </div>
        </section>

        <!-- 5. Quick actions -->
        <section class="dashboard-section dashboard-section--last">
          <h2 class="dashboard-section__title">快捷操作</h2>
          <div class="quick-actions-grid">
            <button class="quick-action-card" @click="onQuickAction('new-article')">
              <div class="quick-action-card__icon quick-action-card__icon--purple">
                <span class="material-symbols-rounded">edit</span>
              </div>
              <div class="quick-action-card__text">
                <span class="quick-action-card__name">新建文章</span>
                <span class="quick-action-card__desc">开始撰写新文章</span>
              </div>
            </button>
            <button class="quick-action-card" @click="onQuickAction('upload-media')">
              <div class="quick-action-card__icon quick-action-card__icon--green">
                <span class="material-symbols-rounded">image</span>
              </div>
              <div class="quick-action-card__text">
                <span class="quick-action-card__name">上传媒体</span>
                <span class="quick-action-card__desc">添加图片或文件</span>
              </div>
            </button>
            <button class="quick-action-card" @click="onQuickAction('new-category')">
              <div class="quick-action-card__icon quick-action-card__icon--orange">
                <span class="material-symbols-rounded">folder</span>
              </div>
              <div class="quick-action-card__text">
                <span class="quick-action-card__name">新建分类</span>
                <span class="quick-action-card__desc">创建新分类</span>
              </div>
            </button>
            <button class="quick-action-card" disabled title="数据分析功能尚未开放">
              <div class="quick-action-card__icon quick-action-card__icon--blue">
                <span class="material-symbols-rounded">bar_chart</span>
              </div>
              <div class="quick-action-card__text">
                <span class="quick-action-card__name">数据分析</span>
                <span class="quick-action-card__desc">功能尚未开放</span>
              </div>
            </button>
            <button class="quick-action-card" @click="onQuickAction('api-docs')">
              <div class="quick-action-card__icon quick-action-card__icon--teal">
                <span class="material-symbols-rounded">api</span>
              </div>
              <div class="quick-action-card__text">
                <span class="quick-action-card__name">API 调试</span>
                <span class="quick-action-card__desc">GraphQL 控制台</span>
              </div>
            </button>
          </div>
        </section>

      </div><!-- /.dashboard-body -->
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { cmListAll, strapiAdminMe } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { useAdminToast } from '@/composables/useAdminToast'
import '@material/web/progress/linear-progress'
import AdminTopbar from './AdminTopbar.vue'
import AdminTag from './AdminTag.vue'

const UID = 'api::article.article'
const router = useRouter()
const { showToast } = useAdminToast()

const props = defineProps({ token: { type: String, required: true } })

// ===== 共享加载控制器 =====
const loader = useAdminLoader()

const articles = ref([])

// ===== 媒体文件总数（用于统计卡片） =====
const mediaCount = ref(null)

// ===== 统计概览 =====
const articleStats = computed(() => {
  const total = articles.value.length
  const published = articles.value.filter(a => a.status === 'published').length
  return { total, published, drafts: total - published }
})

const statCards = computed(() => [
  { key: 'total', icon: 'article', label: '文章总数', value: articleStats.value.total, mod: 'purple', tab: 'articles', filter: 'all' },
  { key: 'published', icon: 'check_circle', label: '已发布', value: articleStats.value.published, mod: 'green', tab: 'articles', filter: 'published' },
  { key: 'drafts', icon: 'edit_note', label: '草稿', value: articleStats.value.drafts, mod: 'orange', tab: 'articles', filter: 'draft' },
  { key: 'media', icon: 'image', label: '媒体文件', value: mediaCount.value ?? '—', mod: 'blue', tab: 'media' },
])

// ===== 管理员名称 =====
const adminName = ref('')

// ===== 问候语 =====
const greetingText = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return '早上好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

// ===== 最近文章（按更新时间倒序取前 3 篇） =====
const recentArticles = computed(() => {
  return [...articles.value]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 3)
})

// ===== Continue writing — 优先后取草稿，无草稿则取最近编辑的文章 =====
const continueArticle = computed(() => {
  const sorted = [...articles.value]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
  // 优先草稿
  const draft = sorted.find(a => a.status !== 'published')
  if (draft) return draft
  // 无草稿则取最近编辑的文章
  return sorted[0] || null
})

// ===== 数据加载 =====
const LIST_PARAMS = { pageSize: 100, sort: ['updatedAt:desc', 'createdAt:desc'] }

function loadArticles() {
  return loader.loadWithRetry(
    props.token, UID, LIST_PARAMS,
    (results) => { articles.value = results },
    undefined,
    cmListAll,
  )
}

// ===== 获取管理员名称 =====
async function loadAdminName() {
  try {
    const user = await strapiAdminMe(props.token)
    const first = user.firstname || ''
    const last = user.lastname || ''
    const full = `${first} ${last}`.trim()
    if (full) adminName.value = full
    else if (user.username) adminName.value = user.username
    else if (user.email) adminName.value = user.email.split('@')[0]
    else adminName.value = '管理员'
  } catch (e) {
    adminName.value = '管理员'
    console.warn('[AdminDashboard] 获取管理员信息失败:', e.message)
  }
}

onMounted(() => {
  loadArticles()
  loadAdminName()
  loadMediaCount()
})

// ===== 媒体文件总数（失败时保持 null，卡片显示占位符） =====
async function loadMediaCount() {
  try {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api').replace(/\/api$/, '')
    const res = await fetch(`${apiBase}/upload/files`, {
      headers: { Authorization: `Bearer ${props.token}` },
    })
    if (res.status === 401) window.dispatchEvent(new CustomEvent('auth:expired'))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    mediaCount.value = Array.isArray(data)
      ? data.length
      : (data.pagination?.total ?? data.results?.length ?? data.data?.length ?? 0)
  } catch (e) {
    mediaCount.value = null
    console.warn('[AdminDashboard] 获取媒体总数失败:', e.message)
  }
}

// ===== 路由跳转 =====
function goToArticles() {
  router.push('/admin?tab=articles')
}

function goToArticleSearch() {
  router.push({ path: '/admin', query: { tab: 'articles', focusSearch: '1' } })
}

function onContinueWriting(art) {
  router.push(`/admin?tab=articles&editDocId=${art.documentId}`)
}

function onArticleClick(art) {
  router.push(`/admin?tab=articles&editDocId=${art.documentId}`)
}

function onStatClick(card) {
  router.push({
    path: '/admin',
    query: { tab: card.tab, ...(card.filter ? { filter: card.filter } : {}) },
  })
}

function onQuickAction(action) {
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api'
  const root = apiBase.replace(/\/api$/, '')
  switch (action) {
    case 'new-article':
      router.push('/admin?tab=articles&action=new')
      break
    case 'api-docs':
      window.open(`${root}/graphql`, '_blank')
      break
    case 'upload-media':
      // 导航到内嵌媒体库模块
      router.push('/admin?tab=media')
      break
    case 'new-category':
      // 分类/标签在文章编辑器「设置 → 标签」中维护，跳转过去并提示
      router.push('/admin?tab=articles')
      showToast('标签 / 分类在文章编辑器的「设置 → 标签」中维护', 'info')
      break
    case 'view-analytics':
      showToast('数据分析功能即将上线', 'info')
      break
  }
}

// ===== 工具方法 =====
function formatDate(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

function formatRelativeTime(isoStr) {
  if (!isoStr) return ''
  const now = Date.now()
  const then = new Date(isoStr).getTime()
  const diffMs = now - then
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return '刚刚'
  if (diffMin < 60) return `${diffMin} 分钟前`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} 小时前`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 30) return `${diffDay} 天前`
  return formatDate(isoStr)
}

function getArticleThumbClass(art) {
  if (art.status === 'published') return 'recent-item__thumb--purple'
  return 'recent-item__thumb--orange'
}

// 标签：最多显示2个
function getVisibleTags(tags) {
  if (!tags || !tags.length) return []
  return tags.slice(0, 2)
}
</script>

<style scoped>
/* ===== 根容器 ===== */
.admin-dashboard {
  background: var(--md-sys-color-surface, #fffbfe);
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
}

/* ===== 进度条 ===== */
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
.loading-progress--fading { opacity: 0; }

@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

/* ===== 加载失败 ===== */
.dashboard-load-error {
  min-height: 360px;
  padding: 48px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
  box-sizing: border-box;
}
.dashboard-load-error > .material-symbols-rounded { font-size: 40px; color: var(--md-sys-color-on-surface-variant); }
.dashboard-load-error h1 { margin: 0; font-size: 24px; color: var(--md-sys-color-on-surface); }
.dashboard-load-error p { margin: 0; font-size: 14px; color: var(--md-sys-color-on-surface-variant); }
.dashboard-load-error__retry {
  min-height: 40px;
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary);
  color: var(--md-sys-color-on-primary);
  font: inherit;
  cursor: pointer;
}

/* ===== fadeIn 动画 ===== */
.content-fadein {
  animation: dashboard-fadein var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized-decelerate) var(--md-sys-motion-duration-short2) both;
}
@keyframes dashboard-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== 骨架屏 ===== */
.skeleton-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 80px;
}

.skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-high, #ece6f0) 25%, var(--md-sys-color-outline-variant, #e6e0e9) 50%, var(--md-sys-color-surface-container-high, #ece6f0) 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s linear infinite;
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton--title { width: 40%; height: 32px; border-radius: var(--md-sys-shape-corner-small); }
.skeleton--subtitle { width: 55%; height: 16px; border-radius: var(--md-sys-shape-corner-small); margin-top: 8px; }
.skeleton--section-title { width: 25%; height: 20px; border-radius: var(--md-sys-shape-corner-small); margin-bottom: 16px; }
.skeleton--card-wide { width: 100%; height: 180px; border-radius: var(--md-sys-shape-corner-large); }
.skeleton--list-item { width: 100%; height: 80px; border-radius: var(--md-sys-shape-corner-none); }
.skeleton-list .skeleton--list-item:first-child { border-radius: var(--md-sys-shape-corner-large) var(--md-sys-shape-corner-large) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none); }
.skeleton-list .skeleton--list-item:last-child { border-radius: var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-large) var(--md-sys-shape-corner-large); }
.skeleton-list .skeleton--list-item:only-child { border-radius: var(--md-sys-shape-corner-large); }
.skeleton--action-card { height: 80px; border-radius: var(--md-sys-shape-corner-medium); }
.skeleton--stat-card { height: 88px; border-radius: var(--md-sys-shape-corner-medium); }

/* ===== 内容区：居中布局 ===== */
.dashboard-body {
  max-width: 1280px;
  margin: 0 auto;
  padding: 40px 80px 8px;
}

/* ===== 问候模块 ===== */
.dashboard-greeting {
  margin-bottom: 0;
}
.dashboard-greeting__title {
  font-size: 28px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
  line-height: 1.3;
}
.dashboard-greeting__subtitle {
  font-size: 14px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
  line-height: 1.5;
}

/* ===== 通用 section ===== */
.dashboard-section {
  margin-top: 32px;
}
.dashboard-section--last {
  margin-bottom: 0;
}
.dashboard-section__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.dashboard-section__title {
  font-size: 20px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 16px;
}
/* 标题在 header 内时，margin 由 header 控制 */
.dashboard-section__header .dashboard-section__title {
  margin-bottom: 0;
}
.dashboard-section__link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-primary, #6750a4);
  padding: 4px 0;
  font-family: inherit;
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.dashboard-section__link:hover { opacity: 0.8; }
.dashboard-section__link .material-symbols-rounded {
  font-size: 16px;
}

/* ================================================================
   Stats 统计概览卡片
   ================================================================ */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
}
.stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.stat-card:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}
.stat-card__icon {
  width: 44px;
  height: 44px;
  border-radius: var(--md-sys-shape-corner-medium);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.stat-card__icon .material-symbols-rounded { font-size: 22px; }
.stat-card__icon--purple { background: var(--md-sys-color-primary-container, #eaddff); }
.stat-card__icon--purple .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #21005d); }
.stat-card__icon--green { background: var(--md-sys-color-tertiary-container, #ffd8e4); }
.stat-card__icon--green .material-symbols-rounded { color: var(--md-sys-color-on-tertiary-container, #31111d); }
.stat-card__icon--orange { background: var(--md-sys-color-secondary-container, #e8def8); }
.stat-card__icon--orange .material-symbols-rounded { color: var(--md-sys-color-on-secondary-container, #1d192b); }
.stat-card__icon--blue { background: var(--md-sys-color-primary-container, #eaddff); }
.stat-card__icon--blue .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #21005d); }
.stat-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.stat-card__value {
  font-size: 28px;
  font-weight: 600;
  line-height: 32px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}
.stat-card__label {
  font-size: 13px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.4;
  white-space: nowrap;
}

/* ================================================================
   Continue writing 卡片
   ================================================================ */
.continue-card {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 24px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-large);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  position: relative;
}
.continue-card__thumb {
  width: 220px;
  height: 140px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: linear-gradient(135deg, var(--md-sys-color-primary, #6750a4) 0%, var(--md-sys-color-secondary, #625b71) 50%, var(--md-sys-color-tertiary, #7d5260) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.continue-card__thumb-icon {
  font-size: 40px;
  color: rgba(255, 255, 255, 0.4);
}
.continue-card__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.continue-card__title {
  font-size: 20px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  line-height: 28px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 12px;
}
.continue-card__desc {
  font-size: 14px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 16px;
}
.continue-card__meta {
  font-size: 13px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* 右侧操作列 */
.continue-card__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 16px;
  flex-shrink: 0;
  align-self: stretch;
  justify-content: flex-end;
  padding-top: 4px;
  padding-bottom: 4px;
}

/* 三点菜单 */
.continue-card__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.continue-card__menu:hover { background: var(--md-sys-color-surface-container-high, #ece6f0); }
.continue-card__menu .material-symbols-rounded {
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* 继续写作按钮 — M3 tonal button（secondary-container + 药丸形 + state layer） */
.continue-card__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 24px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  flex-shrink: 0;
  white-space: nowrap;
}
.continue-card__action:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}
.continue-card__action .material-symbols-rounded {
  font-size: 16px;
}

/* ================================================================
   Recent articles 列表
   ================================================================ */
.recent-list {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-large);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  overflow: hidden;
}
.recent-item {
  display: grid;
  grid-template-columns: 48px 1fr 96px 100px 160px;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  border-bottom: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
}
.recent-item:last-child,
.recent-item--last {
  border-bottom: none;
}
.recent-item:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}
.recent-item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: -2px;
}

/* 封面图占位 — 48x48, 圆角8px */
.recent-item__thumb {
  width: 48px;
  height: 48px;
  border-radius: var(--md-sys-shape-corner-small);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.recent-item__thumb .material-symbols-rounded {
  font-size: 20px;
  color: var(--md-sys-color-surface-container, #f3edf7);
}
.recent-item__thumb--purple {
  background: linear-gradient(135deg, var(--md-sys-color-primary, #6750a4), var(--md-sys-color-secondary, #625b71));
}
.recent-item__thumb--orange {
  background: linear-gradient(135deg, var(--md-sys-color-tertiary, #7d5260), var(--md-sys-color-secondary, #625b71));
}

/* 文字区域 */
.recent-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.recent-item__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.recent-item__desc {
  font-size: 14px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 状态标签 — 20px圆角 pill */
.recent-item__status {
  font-size: 12px;
  font-weight: 500;
  padding: 4px 12px;
  border-radius: var(--md-sys-shape-corner-button);
  white-space: nowrap;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.recent-item__status--published {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}
.recent-item__status--draft {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

/* 日期 */
.recent-item__date {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  white-space: nowrap;
}

/* 分类标签组 */
.recent-item__tags {
  display: flex;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

/* 三点菜单 */
.recent-item__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.recent-item__menu:hover { background: var(--md-sys-color-surface-container-high, #ece6f0); }
.recent-item__menu .material-symbols-rounded {
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* ===== 空状态 ===== */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 48px 32px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-large);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.empty-state__icon {
  font-size: 40px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.empty-state__text {
  font-size: 14px;
  margin: 0;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* ================================================================
   Quick actions 网格
   ================================================================ */
.quick-actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 24px;
}
.quick-action-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  height: 80px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.quick-action-card:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}
.quick-action-card:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.quick-action-card:disabled:hover {
  background: var(--md-sys-color-surface-container, #f3edf7);
}
.stat-card:focus-visible,
.quick-action-card:focus-visible,
.continue-card__action:focus-visible,
.dashboard-section__link:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* 图标容器：44x44, 10px圆角 */
.quick-action-card__icon {
  width: 44px;
  height: 44px;
  border-radius: var(--md-sys-shape-corner-medium);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.quick-action-card__icon .material-symbols-rounded {
  font-size: 20px;
}
.quick-action-card__icon--purple {
  background: var(--md-sys-color-secondary-container, #e8def8);
}
.quick-action-card__icon--purple .material-symbols-rounded { color: var(--md-sys-color-on-secondary-container, #1d192b); }
.quick-action-card__icon--green {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
}
.quick-action-card__icon--green .material-symbols-rounded { color: var(--md-sys-color-on-tertiary-container, #31111d); }
.quick-action-card__icon--orange {
  background: var(--md-sys-color-primary-container, #eaddff);
}
.quick-action-card__icon--orange .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #21005d); }
.quick-action-card__icon--blue {
  background: var(--md-sys-color-secondary-container, #e8def8);
}
.quick-action-card__icon--blue .material-symbols-rounded { color: var(--md-sys-color-on-secondary-container, #1d192b); }
.quick-action-card__icon--teal {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
}
.quick-action-card__icon--teal .material-symbols-rounded { color: var(--md-sys-color-on-tertiary-container, #31111d); }

.quick-action-card__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.quick-action-card__name {
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  line-height: 20px;
}
.quick-action-card__desc {
  font-size: 13px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.4;
}

/* ================================================================
   响应式
   ================================================================ */
@media (max-width: 1294px) {
  .quick-actions-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .dashboard-body {
    padding: 32px 32px 8px;
  }
  .recent-item {
    grid-template-columns: 48px 1fr 80px 90px 120px;
  }
}

@media (max-width: 1100px) {
  .stats-grid { grid-template-columns: repeat(2, 1fr); }
  .recent-item {
    grid-template-columns: 48px 1fr 80px 90px;
  }
  .recent-item__tags { display: none; }
}

@media (max-width: 840px) {
  .dashboard-body {
    padding: 24px 24px 8px;
  }
  .continue-card__thumb { width: 160px; height: 100px; }
  .continue-card__thumb-icon { font-size: 28px; }
  .recent-item {
    grid-template-columns: 48px 1fr 80px;
  }
  .recent-item__date { display: none; }
}

@media (max-width: 600px) {
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .quick-actions-grid {
    grid-template-columns: 1fr;
  }
  .dashboard-greeting__title { font-size: 24px; }
  .dashboard-body {
    padding: 20px 16px 8px;
  }
  .recent-item {
    grid-template-columns: 40px 1fr auto;
    gap: 10px;
  }
  .recent-item__desc { display: none; }
  .recent-item__thumb { width: 40px; height: 40px; }
  .continue-card {
    flex-direction: column;
    align-items: flex-start;
  }
  .continue-card__thumb { width: 100%; height: 140px; }
  .continue-card__actions { flex-direction: row; align-self: stretch; justify-content: flex-end; align-items: center; }
}
</style>

<style>
/* ================================================================
   暗色主题 — 非 scoped 块 — M3 token 统一配色
   ================================================================ */

/* ---- 根容器 ---- */
[data-theme="dark"] .admin-dashboard {
  background: var(--md-sys-color-surface-dim, #141314);
}

/* ---- 骨架屏 ---- */
[data-theme="dark"] .skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-low, #1c1b1f) 25%, var(--md-sys-color-surface-container-high, #2b2930) 50%, var(--md-sys-color-surface-container-low, #1c1b1f) 75%);
  background-size: 200% 100%;
}

/* ---- 问候 ---- */
[data-theme="dark"] .dashboard-greeting__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .dashboard-greeting__subtitle {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ---- Section 标题 ---- */
[data-theme="dark"] .dashboard-section__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .dashboard-section__link {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ---- Stats 统计卡片 ---- */
[data-theme="dark"] .stat-card {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .stat-card:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .stat-card__icon--purple { background: var(--md-sys-color-primary-container, #4f378b); }
[data-theme="dark"] .stat-card__icon--purple .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #eaddff); }
[data-theme="dark"] .stat-card__icon--green { background: var(--md-sys-color-tertiary-container, #633b48); }
[data-theme="dark"] .stat-card__icon--green .material-symbols-rounded { color: var(--md-sys-color-on-tertiary-container, #ffd8e4); }
[data-theme="dark"] .stat-card__icon--orange { background: var(--md-sys-color-secondary-container, #4a4458); }
[data-theme="dark"] .stat-card__icon--orange .material-symbols-rounded { color: var(--md-sys-color-on-secondary-container, #e8def8); }
[data-theme="dark"] .stat-card__icon--blue { background: var(--md-sys-color-primary-container, #4f378b); }
[data-theme="dark"] .stat-card__icon--blue .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #eaddff); }

[data-theme="dark"] .stat-card__value { color: var(--md-sys-color-on-surface, #e6e1e5); }
[data-theme="dark"] .stat-card__label { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

/* ---- Continue writing 卡片 ---- */
[data-theme="dark"] .continue-card {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .continue-card__thumb {
  background: linear-gradient(135deg, var(--md-sys-color-surface-container-high, #2b2930) 0%, var(--md-sys-color-surface-container-highest, #36343b) 100%);
}

[data-theme="dark"] .continue-card__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .continue-card__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .continue-card__meta {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .continue-card__menu:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .continue-card__menu .material-symbols-rounded {
  color: var(--md-sys-color-outline, #938f99);
}

/* continue 按钮: secondary-container token 自动翻转，暗色无需覆盖 */

/* ---- Recent articles 列表 ---- */
[data-theme="dark"] .recent-list {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .recent-item {
  background: var(--md-sys-color-surface-container, #211f26);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .recent-item:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .recent-item__thumb--purple {
  background: linear-gradient(135deg, var(--md-sys-color-surface-container-high, #2b2930), var(--md-sys-color-surface-container-highest, #36343b));
}

[data-theme="dark"] .recent-item__thumb--orange {
  background: linear-gradient(135deg, var(--md-sys-color-tertiary-container, #633b48), var(--md-sys-color-surface-container-highest, #36343b));
}

[data-theme="dark"] .recent-item__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .recent-item__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .recent-item__status--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .recent-item__status--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .recent-item__date {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .recent-item__menu:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .recent-item__menu .material-symbols-rounded {
  color: var(--md-sys-color-outline, #938f99);
}

/* ---- 空状态 ---- */
[data-theme="dark"] .empty-state {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .empty-state__icon {
  color: var(--md-sys-color-outline, #938f99);
}

/* ---- Quick actions ---- */
[data-theme="dark"] .quick-action-card {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .quick-action-card:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .quick-action-card__icon--purple {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}
[data-theme="dark"] .quick-action-card__icon--purple .material-symbols-rounded { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

[data-theme="dark"] .quick-action-card__icon--green {
  background: var(--md-sys-color-tertiary-container, #633b48);
}
[data-theme="dark"] .quick-action-card__icon--green .material-symbols-rounded { color: var(--md-sys-color-on-tertiary-container, #ffd8e4); }

[data-theme="dark"] .quick-action-card__icon--orange {
  background: var(--md-sys-color-secondary-container, #4a4458);
}
[data-theme="dark"] .quick-action-card__icon--orange .material-symbols-rounded { color: var(--md-sys-color-on-secondary-container, #e8def8); }

[data-theme="dark"] .quick-action-card__icon--blue {
  background: var(--md-sys-color-primary-container, #4f378b);
}
[data-theme="dark"] .quick-action-card__icon--blue .material-symbols-rounded { color: var(--md-sys-color-on-primary-container, #eaddff); }

[data-theme="dark"] .quick-action-card__icon--teal {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}
[data-theme="dark"] .quick-action-card__icon--teal .material-symbols-rounded { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

[data-theme="dark"] .quick-action-card__name {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .quick-action-card__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}


</style>
