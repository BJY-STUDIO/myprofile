<template>
  <div class="article-manager">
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
      <div class="skeleton skeleton--page-title"></div>
      <div class="skeleton skeleton--subtitle"></div>
      <div class="skeleton skeleton--filter-bar"></div>
      <div class="skeleton-list">
        <div class="skeleton skeleton--row" v-for="n in 5" :key="n"></div>
      </div>
      <div class="skeleton skeleton--bottom-bar"></div>
    </div>

    <!-- ======== 加载失败 ======== -->
    <div v-else-if="loader.loadError.value" class="am-load-error" role="alert">
      <span class="material-symbols-rounded am-load-error__icon">cloud_off</span>
      <h1 class="am-load-error__title">文章加载失败</h1>
      <p class="am-load-error__desc">{{ parseApiError(loader.loadError.value) }}，请重试。</p>
      <button type="button" class="am-load-error__retry" @click="loadArticles">
        <span class="material-symbols-rounded">refresh</span>
        重新加载
      </button>
    </div>

    <!-- ======== 真实内容 ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <ArticleList
        v-if="editingIndex === -1"
        :articles="articles"
        :token="token"
        :reload="reloadArticles"
        v-model:published-filter="showPublishedFilter"
        @create="onCreate"
        @edit="onEdit"
        @bulk-delete-forever="onBulkDeleteForever"
      />
      <ArticleEditor
        v-else
        :form="form"
        :saving="saving"
        :articles="articles"
        :token="token"
        :editor-transition="editorTransition"
        :last-saved-at="lastSavedAt"
        :is-trash="showPublishedFilter === 'trash'"
        @save="onEditorSave"
        @close="closeEditor"
        @remove="onEditorRemove"
      />
    </div>

    <!-- 删除确认 -->
    <div v-if="showDeleteConfirm" class="am-native-dialog-overlay" @click.self="closeDeleteDialog">
      <div ref="deleteDialogRef" class="am-native-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description" tabindex="-1">
        <div id="delete-dialog-title" class="am-native-dialog__headline">永久删除</div>
        <div id="delete-dialog-description" class="am-native-dialog__content">
          <template v-if="deleteTarget?.documentId === '__bulk__'">
            确定永久删除 {{ deleteTarget?.title }}？此操作不可撤销，文章将被彻底删除且无法恢复。
          </template>
          <template v-else>
            确定永久删除文章「{{ deleteTarget?.title }}」？此操作不可撤销，文章将被彻底删除且无法恢复。
          </template>
        </div>
        <div class="am-native-dialog__actions">
          <button type="button" class="am-native-dialog__btn" data-dialog-initial-focus @click="closeDeleteDialog" :disabled="saving">取消</button>
          <button type="button" class="am-native-dialog__btn am-native-dialog__btn--danger" @click="confirmDelete" :disabled="saving">{{ saving ? '删除中…' : '永久删除' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cmCreate, cmUpdate, cmDelete, cmPublish, cmUnpublish, cmListAll, AuthExpiredError } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { useAdminToast } from '@/composables/useAdminToast'
import { useArticleTrash } from '@/composables/useArticleTrash'
import { useDialogFocus } from '@/composables/useDialogFocus'
import '@material/web/progress/linear-progress'
import ArticleList from './articles/ArticleList.vue'
import ArticleEditor from './articles/ArticleEditor.vue'

const UID = 'api::article.article'

const props = defineProps({ token: { type: String, required: true } })
const route = useRoute()
const router = useRouter()

const loader = useAdminLoader()
const { showToast } = useAdminToast()
const { moveToTrash, removeFromTrash, trashedArticlesOf } = useArticleTrash()

const articles = ref([])
const saving = ref(false)
const showDeleteConfirm = ref(false)
const deleteDialogRef = ref(null)
const deleteTarget = ref(null)
const pendingBulkIds = ref([])
const editingIndex = ref(-1)
const editingDocumentId = ref('')
const editorTransition = ref('')
const lastSavedAt = ref('')
const showPublishedFilter = ref('all')

function closeDeleteDialog() {
  if (saving.value) return
  showDeleteConfirm.value = false
}

useDialogFocus(showDeleteConfirm, deleteDialogRef, closeDeleteDialog)

const form = ref({
  title: '',
  slug: '',
  description: '',
  content: '',
  date: '',
  tagsDisplay: '',
  isPublished: false,
  featuredImage: '',
  featuredImageAlt: '',
  showUpNext: true,
  relatedArticles: [],
})

// ===== API 错误解析 =====
function parseApiError(e) {
  if (e instanceof AuthExpiredError) return '登录已过期，请重新登录'
  const msg = e.message || ''
  try {
    const parsed = JSON.parse(msg)
    if (parsed.error?.status === 401 || parsed.error?.name === 'UnauthorizedError') return '登录已过期，请重新登录'
    if (parsed.error?.message) return parsed.error.message
  } catch {}
  if (msg.includes('401') || msg.includes('Unauthorized')) return '登录已过期，请重新登录'
  if (msg.includes('429') || msg.includes('Too Many')) return '请求过于频繁，请稍后重试'
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return '网络连接失败，请检查网络'
  if (msg.includes('timeout')) return '请求超时，请稍后重试'
  return '操作失败，请稍后重试'
}

function showNotice(msg, isError = false) {
  showToast(msg, isError ? 'error' : 'success')
}

// ===== 数据加载 =====
const LIST_PARAMS = { pageSize: 100, sort: ['createdAt:desc'] }

function loadArticles() {
  loader.loadWithRetry(
    props.token, UID, LIST_PARAMS,
    (results) => { articles.value = results },
    undefined,
    cmListAll,
  )
}

async function reloadArticles() {
  await loader.silentReload(props.token, UID, LIST_PARAMS, (results) => {
    articles.value = results
  }, cmListAll)
}

onMounted(() => {
  loadArticles()
})

// Dashboard 统计卡通过 query 指定文章筛选；非法值回退到全部文章。
watch(() => route.query.filter, (filter) => {
  const next = ['published', 'draft', 'trash'].includes(filter) ? filter : 'all'
  if (showPublishedFilter.value !== next) showPublishedFilter.value = next
}, { immediate: true })

// 从 Dashboard 跳转：自动打开指定文章编辑器 / 新建文章
watch([articles, () => route.query.editDocId, () => route.query.action], ([arts, docId, action]) => {
  if (editingIndex.value !== -1) return
  if (docId && arts.length > 0) {
    const idx = arts.findIndex(a => a.documentId === docId)
    if (idx >= 0) {
      onEdit(idx)
      router.replace({ query: { ...route.query, editDocId: undefined } })
      return
    }
  }
  if (action === 'new') {
    onCreate()
    router.replace({ query: { ...route.query, action: undefined } })
  }
}, { immediate: true })

// ===== 编辑操作 =====
function onCreate() {
  editorTransition.value = 'enter'
  editingIndex.value = -2
  editingDocumentId.value = ''
  form.value = {
    title: '',
    slug: '',
    description: '',
    content: '',
    date: new Date().toISOString().slice(0, 10),
    tagsDisplay: '',
    isPublished: false,
    featuredImage: '',
    featuredImageAlt: '',
    showUpNext: true,
    relatedArticles: [],
  }
  lastSavedAt.value = ''
  setTimeout(() => { editorTransition.value = '' }, 350)
}

function onEdit(i) {
  if (i < 0 || i >= articles.value.length) return
  const art = articles.value[i]
  editorTransition.value = 'enter'
  editingIndex.value = i
  editingDocumentId.value = art.documentId
  const tags = Array.isArray(art.tags) ? art.tags : []
  const rawRelated = art.relatedArticles
  const relatedArticles = Array.isArray(rawRelated) && rawRelated.length > 0
    ? rawRelated.map(a => typeof a === 'object' && a !== null
      ? { slug: a.slug || '', title: a.title || '' }
      : { slug: String(a), title: '' }
    )
    : []
  form.value = {
    title: art.title || '',
    slug: art.slug || '',
    description: art.description || '',
    content: art.content || '',
    date: art.date || (art.createdAt ? art.createdAt.slice(0, 10) : ''),
    tagsDisplay: tags.join(', '),
    isPublished: art.status === 'published',
    featuredImage: art.featuredImage || '',
    featuredImageAlt: art.featuredImageAlt || '',
    showUpNext: art.showUpNext !== false,
    relatedArticles,
  }
  lastSavedAt.value = ''
  setTimeout(() => { editorTransition.value = '' }, 350)
}

function closeEditor() {
  editorTransition.value = 'leave'
  editingIndex.value = -1
  editingDocumentId.value = ''
  setTimeout(() => { editorTransition.value = '' }, 300)
}

function onEditorSave({ publish }) {
  form.value.isPublished = publish
  saveArticle()
}

function onEditorRemove() {
  const index = articles.value.findIndex(a => a.documentId === editingDocumentId.value)
  onRemove(index >= 0 ? index : editingIndex.value)
}

// ===== 保存 =====
function collectFormData() {
  const title = form.value.title.trim()
  const slug = form.value.slug.trim()
  const description = form.value.description.trim()
  const content = form.value.content
  const date = form.value.date || null
  const tags = form.value.tagsDisplay
    ? form.value.tagsDisplay.split(/[,，]/).map(t => t.trim()).filter(Boolean)
    : []
  const featuredImage = form.value.featuredImage || undefined
  const featuredImageAlt = form.value.featuredImageAlt || undefined
  const showUpNext = form.value.showUpNext
  const relatedArticles = form.value.relatedArticles.map(a => a.slug)
  return { title, slug, description, content, date, tags, featuredImage, featuredImageAlt, showUpNext, relatedArticles }
}

async function saveArticle() {
  const data = collectFormData()
  const currentArticle = articles.value.find(a => a.documentId === editingDocumentId.value)
    || articles.value[editingIndex.value]
  const wasPublished = currentArticle?.status === 'published'
  const wantPublished = form.value.isPublished
  saving.value = true
  try {
    let docId = editingDocumentId.value || currentArticle?.documentId || ''
    if (docId) {
      await cmUpdate(props.token, UID, docId, data)
    } else {
      const result = await cmCreate(props.token, UID, data)
      docId = result.documentId
      if (!docId) throw new Error('创建文章后未返回文档标识')
      // 先持久化新文章标识；即使后续刷新失败，重试也只能更新，不能重复创建。
      editingDocumentId.value = docId
    }
    if (wantPublished && !wasPublished) {
      await cmPublish(props.token, UID, docId)
    } else if (!wantPublished && wasPublished) {
      await cmUnpublish(props.token, UID, docId)
    }
    showNotice(wantPublished ? (wasPublished ? '文章已保存' : '文章已发布') : '草稿已保存')
    lastSavedAt.value = '刚刚'
    setTimeout(() => { lastSavedAt.value = '2 分钟前' }, 120000)
    try {
      await reloadArticles()
      const index = articles.value.findIndex(a => a.documentId === docId)
      if (index >= 0) editingIndex.value = index
    } catch {
      showNotice('文章已保存，但列表刷新失败，请重试', true)
    }
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== 删除 =====
function onRemove(i) {
  const art = articles.value[i]
  if (!art) return
  if (showPublishedFilter.value === 'trash') {
    deleteTarget.value = art
    showDeleteConfirm.value = true
  } else {
    moveToTrash(art.documentId)
    if (editingIndex.value >= 0) {
      editingIndex.value = -1
      editingDocumentId.value = ''
      editorTransition.value = 'leave'
      setTimeout(() => { editorTransition.value = '' }, 360)
    }
    showNotice('文章已移入回收站')
  }
}

function onBulkDeleteForever(ids) {
  const trashIds = new Set(trashedArticlesOf(articles.value).map(a => a.documentId))
  const validIds = [...new Set(ids)].filter(id => trashIds.has(id))
  if (!validIds.length) {
    showNotice('请重新选择当前回收站中的文章', true)
    return
  }
  pendingBulkIds.value = validIds
  deleteTarget.value = { title: `${validIds.length} 篇文章`, documentId: '__bulk__' }
  showDeleteConfirm.value = true
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  saving.value = true
  const target = deleteTarget.value
  try {
    if (target.documentId === '__bulk__') {
      // 对话框打开期间状态可能变化，执行前再次限定为当前回收站项目。
      const trashIds = new Set(trashedArticlesOf(articles.value).map(a => a.documentId))
      const ids = pendingBulkIds.value.filter(id => trashIds.has(id))
      if (!ids.length) {
        showDeleteConfirm.value = false
        deleteTarget.value = null
        pendingBulkIds.value = []
        showNotice('所选文章已不在回收站，请刷新后重试', true)
        return
      }
      const deletedIds = []
      const failedIds = []
      for (const id of ids) {
        try {
          await cmDelete(props.token, UID, id)
          deletedIds.push(id)
          removeFromTrash(id)
        } catch {
          failedIds.push(id)
        }
      }
      let refreshFailed = false
      try {
        await reloadArticles()
      } catch {
        refreshFailed = true
      }
      pendingBulkIds.value = failedIds
      if (failedIds.length) {
        deleteTarget.value = { title: `${failedIds.length} 篇文章`, documentId: '__bulk__' }
      } else {
        showDeleteConfirm.value = false
        deleteTarget.value = null
      }
      const details = [
        deletedIds.length ? `已永久删除 ${deletedIds.length} 篇` : '',
        failedIds.length ? `${failedIds.length} 篇删除失败，可重试` : '',
        refreshFailed ? '列表刷新失败，请重试' : '',
      ].filter(Boolean)
      showNotice(details.join('；'), failedIds.length > 0 || refreshFailed)
    } else {
      const targetId = target.documentId
      await cmDelete(props.token, UID, targetId)
      removeFromTrash(targetId)
      showDeleteConfirm.value = false
      if (editingDocumentId.value === targetId) {
        editingIndex.value = -1
        editingDocumentId.value = ''
      }
      deleteTarget.value = null
      try {
        await reloadArticles()
        showNotice('文章已永久删除')
      } catch {
        showNotice('文章已永久删除，但列表刷新失败，请重试', true)
      }
    }
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}
</script>

<style>
.article-manager {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  min-height: 100dvh;
  background: #F8F9FD;
}

/* ======== 初始加载错误 ======== */
.am-load-error {
  min-height: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 24px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  text-align: center;
}

.am-load-error__icon {
  font-size: 40px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-bottom: 8px;
}

.am-load-error__title {
  margin: 0;
  font-size: 22px;
  line-height: 28px;
}

.am-load-error__desc {
  margin: 0;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 14px;
  line-height: 20px;
}

.am-load-error__retry {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;
  padding: 0 20px;
  border: 0;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  font: inherit;
  cursor: pointer;
}

.am-load-error__retry:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff));
}

/* ======== 缓冲进度条 ======== */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, var(--md-sys-color-primary, #6750a4));
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, var(--md-sys-color-outline-variant, #e6e0e9));
  transition: opacity var(--md-sys-motion-duration-medium2) var(--md-sys-motion-easing-standard-decelerate);
}

.loading-progress--fading {
  opacity: 0;
}

/* ======== 骨架屏 ======== */
.skeleton-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 32px 48px;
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

.skeleton--page-title {
  height: 28px;
  width: 200px;
  border-radius: var(--md-sys-shape-corner-small);
}

.skeleton--subtitle {
  height: 16px;
  width: 130px;
  border-radius: var(--md-sys-shape-corner-small);
}

.skeleton--filter-bar {
  height: 40px;
  width: 100%;
  margin-top: 4px;
  border-radius: var(--md-sys-shape-corner-small);
}

.skeleton-list {
  display: flex;
  flex-direction: column;
}

.skeleton--row {
  height: 80px;
  width: 100%;
  border-radius: var(--md-sys-shape-corner-none);
}

.skeleton-list .skeleton--row:first-child {
  border-radius: var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none);
}

.skeleton-list .skeleton--row:last-child {
  border-radius: var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-medium) var(--md-sys-shape-corner-medium);
}

.skeleton-list .skeleton--row:only-child {
  border-radius: var(--md-sys-shape-corner-medium);
}

.skeleton--bottom-bar {
  height: 48px;
  width: 100%;
  border-radius: var(--md-sys-shape-corner-small);
  margin-top: 4px;
}

/* ======== 两栏布局 ======== */
.am-layout {
  display: flex;
  flex: 1;
  min-height: 0;
}

/* ======== 二级子导航面板 ======== */
.am-subnav {
  width: 264px;
  flex-shrink: 0;
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border-radius: var(--md-sys-shape-corner-medium);
  margin: 16px 0 16px 16px;
  padding: 16px 0;
  border: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
  overflow-y: auto;
  align-self: flex-start;
  position: sticky;
  top: 0;
  max-height: 100dvh;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline, #cac4d0) transparent;
}

.am-subnav::-webkit-scrollbar {
  width: 6px;
}

.am-subnav::-webkit-scrollbar-track {
  background: transparent;
}

.am-subnav::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-outline, #cac4d0);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

.am-subnav__group {
  padding: 0 16px;
}

.am-subnav__group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px;
}

.am-subnav__group-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.am-subnav__group-title--small {
  font-size: 16px;
}

.am-subnav__group-icon {
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-right: 6px;
}

.am-subnav__group-edit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  border-radius: var(--md-sys-shape-corner-extra-small);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  transition: all var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.am-subnav__group-edit:hover {
  background-color: var(--md-sys-color-surface-container-high, #ece6f0);
}

.am-subnav__group-edit .material-symbols-rounded {
  font-size: 16px;
}

.am-subnav__item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: none;
  background: transparent;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 14px;
  color: #374151;
  cursor: pointer;
  transition: all var(--md-sys-motion-duration-short1);
  font-family: inherit;
  width: 100%;
  text-align: left;
}

.am-subnav__item:hover {
  background-color: var(--md-sys-color-surface, #fffbfe);
}

.am-subnav__item--active {
  background-color: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.am-subnav__item--active .am-subnav__item-count {
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.am-subnav__item-label {
  flex: 1;
}

.am-subnav__item-count {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.am-subnav__cat-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  flex-shrink: 0;
}

.am-subnav__divider {
  height: 1px;
  background-color: var(--md-sys-color-surface-container-high, #ece6f0);
  margin: 12px 16px;
}

.am-subnav__expand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 32px;
  margin-top: 4px;
  border: none;
  background: transparent;
  border-radius: var(--md-sys-shape-corner-small);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short1);
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  padding: 0;
}

.am-subnav__expand:hover {
  background-color: var(--md-sys-color-surface-container-high, #ece6f0);
}

.am-subnav__expand-dots {
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 14px;
  letter-spacing: 2px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  user-select: none;
}

/* tag 颜色编辑对话框中的颜色点按钮 */
.am-tag-color-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.am-tag-color-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.am-tag-color-label {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.am-tag-color-options {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}

.tag-color-dot-btn {
  width: 20px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-full);
  border: 2px solid transparent;
  cursor: pointer;
  transition: all var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  padding: 0;
}
.tag-color-dot-btn:hover {
  transform: scale(1.2);
}
.tag-color-dot-btn--active {
  border-color: var(--md-sys-color-on-surface, #1c1b1f);
  box-shadow: 0 0 0 1px var(--md-sys-color-surface-container, #f3edf7);
}

/* ======== 主内容区 ======== */
.am-main {
  flex: 1;
  padding: 16px 24px;
  min-width: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline, #cac4d0) transparent;
}

.am-main::-webkit-scrollbar {
  width: 6px;
}

.am-main::-webkit-scrollbar-track {
  background: transparent;
}

.am-main::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-outline, #cac4d0);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

/* ======== 页面标题 ======== */
.am-page-header {
  margin-bottom: 16px;
}

.am-page-header__title {
  font-size: 24px;
  font-weight: 700;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
  line-height: 32px;
}

.am-page-header__subtitle {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
  line-height: 20px;
}

/* ======== 筛选栏 ======== */
.am-filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  justify-content: space-between;
}

.am-filter-bar__search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border-radius: var(--md-sys-shape-corner-full);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  flex: 0 1 360px;
}

.am-filter-bar__search .material-symbols-rounded {
  font-size: 16px;
  color: var(--md-sys-color-outline, #cac4d0);
}

.am-filter-bar__search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  color: #374151;
  flex: 1;
  min-width: 0;
  font-family: inherit;
}

.am-filter-bar__search-input::placeholder {
  color: var(--md-sys-color-outline, #cac4d0);
}

.am-sort-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  font-family: inherit;
}

.am-sort-btn:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-on-primary, #ffffff) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.am-sort-btn .material-symbols-rounded {
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* ======== 文章列表表格（M3 outlined 容器：边框分层，无阴影） ======== */
.am-table {
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
  border-radius: var(--md-sys-shape-corner-medium);
  overflow: hidden;
}

/* ======== 文章行（无表头） ======== */
.am-article-row {
  display: grid;
  grid-template-columns: 40px 1fr 110px 110px 90px 180px 40px;
  align-items: center;
  height: 88px;
  padding: 0 16px;
  border-bottom: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short1);
  gap: 12px;
}

.am-article-row:last-of-type {
  border-bottom: none;
}

.am-article-row:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-on-primary, #ffffff) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.am-article-row--selected {
  background-color: var(--md-sys-color-secondary-container, #e8def8);
}

.am-article-row--selected:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}

/* Article column with thumbnail + title/desc */
.am-article-row__col-article {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.am-article-row__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: var(--md-sys-shape-corner-medium);
  flex-shrink: 0;
}

.am-article-row__thumb--published {
  background-color: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-tertiary, #7d5260);
}

.am-article-row__thumb--draft {
  background-color: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.am-article-row__thumb .material-symbols-rounded {
  font-size: 28px;
}

.am-article-row__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.am-article-row__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 22px;
}

.am-article-row__desc {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 18px;
}

.am-article-row__col-date,
.am-article-row__col-readtime {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.am-article-row__col-tags {
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
}

.am-article-row__col-tags .admin-tag {
  flex-shrink: 0;
}

.am-tag-overflow {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-button);
  font-size: 11px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  background-color: var(--md-sys-color-surface-container-high, #ece6f0);
  white-space: nowrap;
  flex-shrink: 0;
}

.am-article-row__col-tags-placeholder {
  font-size: 14px;
  color: var(--md-sys-color-outline, #cac4d0);
}

.am-article-row__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  background: transparent;
  border-radius: var(--md-sys-shape-corner-full);
  color: var(--md-sys-color-outline, #cac4d0);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.am-article-row__menu:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-on-primary, #ffffff) 92%, var(--md-sys-color-on-surface, #1c1b1f));
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.am-article-row__menu .material-symbols-rounded {
  font-size: 16px;
}

/* ======== 自定义复选框 ======== */
.am-checkbox {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  width: 20px;
  height: 20px;
}

.am-checkbox input {
  position: absolute;
  opacity: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  margin: 0;
  z-index: 1;
}

.am-checkbox__box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1px solid var(--md-sys-color-outline, #cac4d0);
  border-radius: var(--md-sys-shape-corner-extra-small);
  background-color: var(--md-sys-color-on-primary, #ffffff);
  transition: all var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.am-checkbox__box::after {
  content: '';
  width: 10px;
  height: 10px;
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border-radius: var(--md-sys-shape-corner-none);
  opacity: 0;
  transform: scale(0);
  transition: all var(--md-sys-motion-duration-short1);
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0, 43% 62%);
}

.am-checkbox input:checked ~ .am-checkbox__box {
  background-color: var(--md-sys-color-primary, #6750a4);
  border-color: var(--md-sys-color-primary, #6750a4);
}

.am-checkbox input:checked ~ .am-checkbox__box::after {
  opacity: 1;
  transform: scale(1);
}

.am-checkbox input:focus-visible ~ .am-checkbox__box {
  box-shadow: 0 0 0 3px rgba(103, 80, 164, 0.2);
}

/* ======== 状态标签 ======== */
.am-status-tag {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 4px 12px;
  border-radius: var(--md-sys-shape-corner-button);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

/* ======== 底部批量操作栏 + 分页（独立容器） ======== */
.am-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 16px;
  margin-top: 12px;
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
  border-radius: var(--md-sys-shape-corner-medium);
  gap: 12px;
}

.am-bottom-bar__left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.am-bottom-bar__count {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.am-bottom-bar__actions {
  display: flex;
  gap: 8px;
}

.am-bottom-bar__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-on-primary, #ffffff);
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  font-family: inherit;
}

.am-bottom-bar__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.am-bottom-bar__btn:not(:disabled):hover {
  background-color: color-mix(in srgb, var(--md-sys-color-on-primary, #ffffff) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.am-bottom-bar__btn--icon {
  padding: 0;
  width: 40px;
  justify-content: center;
}

.am-bottom-bar__btn .material-symbols-rounded {
  font-size: 16px;
}

.am-bottom-bar__btn--danger {
  color: var(--md-sys-color-error, #b3261e);
}

.am-bottom-bar__btn--danger:not(:disabled):hover {
  background-color: color-mix(in srgb, var(--md-sys-color-on-primary, #ffffff) 92%, var(--md-sys-color-error, #b3261e));
}

/* ======== 分页 ======== */
.am-pagination {
  display: flex;
  align-items: center;
  gap: 4px;
}

.am-pagination__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-full);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  transition: all var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.am-pagination__btn:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.am-pagination__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.am-pagination__btn .material-symbols-rounded {
  font-size: 16px;
}

.am-pagination__page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  height: 40px;
  padding: 0 8px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  font-family: inherit;
}

.am-pagination__page:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.am-pagination__page--active {
  background-color: var(--md-sys-color-secondary-container, #e8def8);
  border-color: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.am-pagination__page--active:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

/* ======== 空状态 ======== */
.am-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 32px;
  background-color: var(--md-sys-color-on-primary, #ffffff);
  border: 1px solid var(--md-sys-color-surface-container-high, #ece6f0);
  border-radius: var(--md-sys-shape-corner-medium);
}

.am-empty__icon {
  font-size: 48px;
  color: var(--md-sys-color-outline, #cac4d0);
  opacity: 0.5;
  margin-bottom: 16px;
}

.am-empty__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
}

.am-empty__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

/* ======== 编辑器区域 ======== */
.ed {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  overflow: hidden;
}

/* 编辑器进入：从右侧滑入 + 淡入 */
.ed--enter {
  animation: editor-slide-in var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized-decelerate) both;
}

@keyframes editor-slide-in {
  from {
    opacity: 0;
    transform: translateX(32px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* 列表进入：轻微淡入 + 上移 */
.am-list--enter {
  animation: list-fade-in var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-emphasized-decelerate) both;
}

.am-list-wrapper {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

@keyframes list-fade-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 无障碍：减少动画偏好 */
@media (prefers-reduced-motion: reduce) {
  .ed--enter,
  .am-list--enter,
  .ed-preview-overlay--enter,
  .ed-preview-overlay--leave {
    animation: none;
  }
}

/* ======== 编辑器 Topbar ======== */
.ed-topbar {
  display: flex;
  flex-direction: column;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-bottom: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  flex-shrink: 0;
}

/* Row 1: Search + Action buttons */
.ed-topbar__row1 {
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 16px;
  gap: 12px;
}

.ed-topbar__search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 320px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container, #f3edf7);
  flex-shrink: 0;
}

.ed-topbar__search .material-symbols-rounded {
  font-size: 14px;
  color: var(--md-sys-color-outline, #79747e);
}

.ed-topbar__search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  flex: 1;
  min-width: 0;
  font-family: inherit;
}

.ed-topbar__search-input::placeholder {
  color: var(--md-sys-color-outline, #79747e);
}

.ed-topbar__search-button {
  cursor: pointer;
  font-family: inherit;
  text-align: left;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-topbar__search-button:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-topbar__search-label {
  flex: 1;
  min-width: 0;
  font-size: 13px;
}


.ed-topbar__search-shortcut {
  font-size: 11px;
  font-weight: 500;
  color: var(--md-sys-color-outline, #79747e);
  flex-shrink: 0;
}

.ed-topbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  flex-shrink: 0;
}

/* Row 2: Breadcrumb + Save status */
.ed-topbar__row2 {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 16px;
  gap: 8px;
}

.ed-topbar__breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.ed-topbar__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-full);
  flex-shrink: 0;
}

.ed-topbar__back:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.ed-topbar__back .material-symbols-rounded {
  font-size: 16px;
}

.ed-topbar__crumb {
  font-size: 14px;
  font-weight: 400;
  font-family: inherit;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  white-space: nowrap;
  border: 0;
  background: transparent;
  padding: 6px 4px;
  border-radius: var(--md-sys-shape-corner-small);
}

.ed-topbar__crumb:hover {
  color: var(--md-sys-color-primary, #6750a4);
}

.ed-topbar__chevron {
  font-size: 10px;
  color: var(--md-sys-color-outline, #79747e);
}

.ed-topbar__current {
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-topbar__badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.ed-topbar__badge--draft {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.ed-topbar__badge--published {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

.ed-topbar__save {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.ed-topbar__save-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-topbar__save-check {
  font-size: 12px;
  color: var(--md-sys-color-tertiary, #7d5260);
}

/* ======== 编辑器通用按钮 ======== */
.ed-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 20px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  font-family: inherit;
}

.ed-btn .material-symbols-rounded {
  font-size: 14px;
}

.ed-btn__chevron {
  font-size: 10px;
}

.ed-btn--outlined {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-color: var(--md-sys-color-outline-variant, #e6e0e9);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-btn--outlined:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.ed-btn--filled {
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  border-color: transparent;
}

.ed-btn--filled:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff));
}

.ed-btn--filled:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ed-btn--sm {
  padding: 0 16px;
  height: 32px;
  font-size: 12px;
}

.ed-btn--icon-only {
  padding: 0;
  width: 40px;
  height: 40px;
  justify-content: center;
}

/* ======== 编辑器三栏主体 ======== */
.ed-body {
  display: grid;
  grid-template-columns: 260px 1fr 320px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #FAFAFC;
}

/* ======== 左栏：大纲 Outline ======== */
.ed-outline {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-right: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-outline__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 12px;
  flex-shrink: 0;
}

.ed-outline__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.ed-outline__add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-extra-small);
}

.ed-outline__add:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-outline__add .material-symbols-rounded {
  font-size: 14px;
}

.ed-outline__list {
  padding: 0 8px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ed-outline__item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 6px 8px;
  border: none;
  background: none;
  cursor: pointer;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  text-align: left;
  gap: 6px;
  transition: background 0.12s;
}

.ed-outline__item:hover {
  background: var(--md-sys-color-surface, #fffbfe);
}

.ed-outline__item--h3 {
  padding-left: 16px;
  font-weight: 400;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-outline__item-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-outline__item-remove {
  visibility: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: none;
  background: none;
  color: var(--md-sys-color-outline, #79747e);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-extra-small);
  flex-shrink: 0;
}

.ed-outline__item-remove .material-symbols-rounded {
  font-size: 12px;
}

.ed-outline__item:hover .ed-outline__item-remove {
  visibility: visible;
}

.ed-outline__empty {
  padding: 24px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--md-sys-color-outline, #79747e);
}

/* ======== 中栏：主编辑区 ======== */
.ed-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--md-sys-color-surface-container, #f3edf7);
}

/* 格式化工具栏 */
.ed-toolbar {
  display: flex;
  align-items: center;
  padding: 4px 16px;
  height: 40px;
  border-bottom: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  gap: 4px;
  flex-shrink: 0;
}

.ed-toolbar__left {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.ed-toolbar__right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  margin-left: auto;
}

.ed-toolbar__heading-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  height: 32px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
  white-space: nowrap;
}

.ed-toolbar__heading-btn:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-toolbar__heading-btn .material-symbols-rounded {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* Unified dropdown animate — all dropdown menus share this class */
.ed-dropdown-animate {
  opacity: 0;
  max-height: 0;
  overflow: hidden;
  border-width: 0;
  box-shadow: none;
  padding: 0;
  transition: opacity 0.18s var(--md-sys-motion-easing-standard), max-height 0.22s var(--md-sys-motion-easing-standard), border-width 0s 0.22s, box-shadow 0s 0.22s;
}

.ed-dropdown-animate--open {
  opacity: 1;
  max-height: 300px;
  overflow-y: auto;
  border-width: 1px;
  box-shadow: var(--md-sys-elevation-2);
  transition: opacity 0.18s var(--md-sys-motion-easing-standard), max-height 0.22s var(--md-sys-motion-easing-standard), border-width 0s 0s, box-shadow 0s 0s;
}

/* Heading dropdown menu specific — inherits pad from animate open state */
.ed-toolbar__heading-menu.ed-dropdown-animate--open {
  padding: 4px 0;
  box-shadow: var(--md-sys-elevation-2);
}

/* Heading dropdown */
.ed-toolbar__heading-wrap {
  position: relative;
}

.ed-toolbar__heading-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  min-width: 160px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  z-index: 100;
}

.ed-toolbar__heading-option {
  display: block;
  width: 100%;
  padding: 6px 14px;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.ed-toolbar__heading-option:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-toolbar__heading-option--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.ed-toolbar__heading-preview {
  display: block;
}

.ed-toolbar__heading-preview--paragraph { font-size: 14px; font-weight: 400; }
.ed-toolbar__heading-preview--h2 { font-size: 18px; font-weight: 600; }
.ed-toolbar__heading-preview--h3 { font-size: 16px; font-weight: 600; }
.ed-toolbar__heading-preview--h4 { font-size: 14px; font-weight: 600; }

.ed-toolbar__icon-btn--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.ed-toolbar__divider {
  width: 1px;
  height: 20px;
  background: var(--md-sys-color-outline-variant, #e6e0e9);
  margin: 0 8px;
  align-self: center;
}

.ed-toolbar__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 14px;
  transition: background 0.12s;
}

.ed-toolbar__icon-btn:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.ed-toolbar__icon-btn .material-symbols-rounded {
  font-size: 16px;
}

/* 内容区 */
.ed-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-content__title {
  width: 100%;
  padding: 24px 48px 0;
  border: none;
  background: transparent;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 36px;
  font-weight: 700;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  outline: none;
  line-height: 1.2;
}

.ed-content__title::placeholder {
  color: var(--md-sys-color-outline, #79747e);
}

.ed-content__excerpt {
  width: 100%;
  padding: 8px 48px 0;
  border: none;
  background: transparent;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  outline: none;
  line-height: 1.5;
}

.ed-content__excerpt::placeholder {
  color: var(--md-sys-color-outline, #79747e);
}

.ed-content__editor-body {
  flex: 1;
  min-height: 300px;
  overflow: hidden;
  display: flex;
}

.ed-content__editor-body--edit {
  display: block;
}

.ed-content__editor-body--preview {
  display: block;
  overflow-y: auto;
}

.ed-content__editor-body--split {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.ed-content__editor-body--split .ed-content__textarea {
  border-right: 1px solid var(--md-sys-color-surface-container, #f3edf7);
}

.ed-content__textarea {
  width: 100%;
  height: 100%;
  min-height: 400px;
  padding: 16px 48px 24px;
  border: none;
  background: var(--md-sys-color-surface-container, #f3edf7);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-family: 'Google Sans', 'Noto Sans SC', 'Google Sans Mono', monospace;
  font-size: 15px;
  line-height: 1.7;
  resize: none;
  outline: none;
  box-sizing: border-box;
  tab-size: 2;
}

.ed-content__preview {
  width: 100%;
  padding: 16px 48px 24px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  overflow-y: auto;
  min-height: 400px;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 15px;
  line-height: 1.7;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* 底部状态栏 */
.ed-bottombar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  height: 36px;
  border-top: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  background: var(--md-sys-color-surface-container, #f3edf7);
  flex-shrink: 0;
}

.ed-bottombar__left {
  display: flex;
  align-items: center;
}

.ed-bottombar__mode-label {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  height: 28px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 12px;
  font-weight: 500;
  border-radius: var(--md-sys-shape-corner-extra-small);
  cursor: default;
}

.ed-bottombar__right {
  display: flex;
  align-items: center;
  gap: 24px;
}

.ed-bottombar__stat {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  white-space: nowrap;
}

.ed-bottombar__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 2px 8px;
  height: 28px;
  border: none;
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-extra-small);
  text-decoration: none;
}

.ed-bottombar__icon-btn:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-bottombar__icon-btn .material-symbols-rounded {
  font-size: 14px;
}

/* ======== 右栏：文档设置 ======== */
.ed-settings {
  min-width: 0;
  box-sizing: border-box;
  background: #FAFAFC;
  border-left: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-settings__header {
  padding: 14px 16px 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  flex-shrink: 0;
}

.ed-settings__content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Settings card wrapper */
.ed-settings__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-medium);
}

.ed-settings__section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ed-settings__section-arrow {
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: transform var(--md-sys-motion-duration-short2);
}

.ed-settings__section-arrow--open {
  transform: rotate(180deg);
}

.ed-settings__section--collapsible {
  cursor: pointer;
  padding: 12px 16px;
  border-top: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
}

.ed-settings__section--collapsible:hover .ed-settings__section-title {
  color: var(--md-sys-color-primary, #6750a4);
}

/* Collapsible body — smooth expand/collapse animation */
.ed-settings__collapsible-body {
  max-height: 0;
  overflow: hidden;
  transition: max-height var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard);
}

.ed-settings__collapsible-body--open {
  max-height: 200px;
}

.ed-settings__collapsible-body--more.ed-settings__collapsible-body--open {
  max-height: 600px;
  overflow-y: auto;
}

/* ===== Toggle switch (Up Next 控制) ===== */
.ed-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ed-toggle-row__label {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.4;
}

.ed-toggle-switch {
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: var(--md-sys-shape-corner-medium);
  border: none;
  cursor: pointer;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  flex-shrink: 0;
  padding: 0;
}

.ed-toggle-switch--on {
  background: var(--md-sys-color-primary, #6750a4);
}

.ed-toggle-switch__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container, #f3edf7);
  transition: transform var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.ed-toggle-switch--on .ed-toggle-switch__thumb {
  transform: translateX(20px);
}

/* ===== Related articles list & search ===== */
.ed-related-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0;
}

.ed-related-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: var(--md-sys-color-surface, #fffbfe);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  gap: 8px;
}

.ed-related-item__title {
  font-size: 13px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.ed-related-item__remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  cursor: pointer;
  color: var(--md-sys-color-outline, #79747e);
  flex-shrink: 0;
  padding: 0;
  transition: background 0.15s, color 0.15s;
}

.ed-related-item__remove:hover {
  background: #FEE2E2;
  color: var(--md-sys-color-error, #b3261e);
}

.ed-related-item__remove .material-symbols-rounded {
  font-size: 16px;
}

.ed-related-search {
  position: relative;
  margin-top: 6px;
}

.ed-related-dropdown {
  position: fixed;
  left: 0;
  right: 0;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  box-shadow: var(--md-sys-elevation-2);
  max-height: 240px;
  overflow-y: auto;
}

.ed-related-dropdown__loading {
  padding: 10px 12px;
  font-size: 13px;
  color: var(--md-sys-color-outline, #79747e);
}

.ed-related-dropdown__item {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}

.ed-related-dropdown__item:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-related-dropdown__title {
  font-size: 13px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-related-dropdown__slug {
  font-size: 11px;
  color: var(--md-sys-color-outline, #79747e);
  margin-top: 2px;
}

.ed-settings__section--danger {
  padding: 16px;
  border-top: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-surface-container, #f3edf7);
  background: var(--md-sys-color-surface-container, #f3edf7);
}

/* Dropdown */
.ed-settings__dropdown {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 0 12px;
  height: 32px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container, #f3edf7);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 13px;
  cursor: pointer;
  gap: 8px;
}

.ed-settings__dropdown:hover {
  border-color: var(--md-sys-color-outline, #79747e);
}

.ed-settings__dropdown--sub {
  color: var(--md-sys-color-outline, #79747e);
  margin-top: 8px;
}

.ed-settings__dropdown .material-symbols-rounded {
  font-size: 14px;
}

.ed-settings__dropdown-arrow {
  margin-left: auto;
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* Status dot */
.ed-settings__status-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--md-sys-shape-corner-full);
  flex-shrink: 0;
}

.ed-settings__status-dot--draft {
  background: #F97316;
}

.ed-settings__status-dot--published {
  background: var(--md-sys-color-tertiary, #7d5260);
}

/* Dropdown wrapper — positions the floating menu relative to the button */
.ed-settings__dropdown-wrap {
  position: relative;
}

/* Dropdown menu */
.ed-settings__dropdown-menu {
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container, #f3edf7);
  z-index: 10;
}

/* Open state specific overrides for settings dropdown */
.ed-settings__dropdown-menu.ed-dropdown-animate--open {
  padding: 0;
}

.ed-settings__dropdown-menu button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  background: none;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}

.ed-settings__dropdown-menu button:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.ed-settings__helper {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
  font-weight: 400;
}

/* Date input — calendar picker */
.ed-settings__date-input-wrap {
  display: flex;
  align-items: center;
  height: 32px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-surface-container, #f3edf7);
  overflow: hidden;
  transition: border-color 0.15s;
}

.ed-settings__date-input-wrap:focus-within {
  border-color: var(--md-sys-color-primary, #6750a4);
}

.ed-settings__date-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  flex-shrink: 0;
}

.ed-settings__date-input {
  flex: 1;
  height: 100%;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: transparent;
  padding: 0 4px 0 0;
  font-family: inherit;
  min-width: 0;
}

.ed-settings__date-input::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.5;
}

.ed-settings__date-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  color: var(--md-sys-color-outline, #79747e);
  cursor: pointer;
  padding: 0;
  margin-right: 2px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  flex-shrink: 0;
}

.ed-settings__date-clear:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-settings__date-clear .material-symbols-rounded {
  font-size: 14px;
}

/* Tags */
.ed-settings__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ed-settings__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  height: 28px;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 12px;
  font-weight: 500;
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.ed-settings__tag-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: none;
  background: none;
  color: var(--md-sys-color-primary, #6750a4);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-extra-small);
  padding: 0;
}

.ed-settings__tag-remove:hover {
  background: rgba(103, 80, 164, 0.15);
}

.ed-settings__tag-remove .material-symbols-rounded {
  font-size: 12px;
}

.ed-settings__tag-add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  height: 28px;
  border: none;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
}

.ed-settings__tag-add:hover {
  background: var(--md-sys-color-outline-variant, #e6e0e9);
}

.ed-settings__tag-add .material-symbols-rounded {
  font-size: 14px;
}

.ed-settings__tag-input-row {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}

.ed-settings__tag-input {
  flex: 1;
  padding: 0 10px;
  height: 32px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 12px;
  outline: none;
  background: var(--md-sys-color-surface-container, #f3edf7);
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.ed-settings__tag-input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
}

.ed-settings__tag-input-confirm {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
}

.ed-settings__tag-input-confirm .material-symbols-rounded {
  font-size: 16px;
}

/* Featured image */
.ed-settings__featured {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ed-settings__featured-placeholder {
  width: 100%;
  height: 120px;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  border-radius: var(--md-sys-shape-corner-small);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--md-sys-color-outline, #79747e);
  cursor: pointer;
  font-size: 12px;
}

.ed-settings__featured-placeholder .material-symbols-rounded {
  font-size: 32px;
}

.ed-settings__featured-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.ed-settings__alt-label {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-top: 4px;
  font-weight: 400;
}

.ed-settings__alt-input {
  width: 100%;
  padding: 0 10px;
  height: 32px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 12px;
  outline: none;
  background: var(--md-sys-color-surface-container, #f3edf7);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  box-sizing: border-box;
}

.ed-settings__alt-input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
}

.ed-settings__alt-input::placeholder {
  color: var(--md-sys-color-outline, #79747e);
}

.ed-settings__textarea-field {
  height: auto;
  min-height: 32px;
  padding: 6px 10px;
  line-height: 1.5;
  resize: vertical;
}

.ed-settings__textarea-field:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
}

/* Delete button */
.ed-settings__delete-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  height: 32px;
  border: none;
  background: none;
  color: var(--md-sys-color-error, #b3261e);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-small);
  width: 100%;
}

.ed-settings__delete-btn:hover {
  background: var(--md-sys-color-error-container, #f9dedc);
}

.ed-settings__delete-btn .material-symbols-rounded {
  font-size: 14px;
}

/* Empty state */
/* ======== 操作提示 ======== */
.operation-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 10000;
  box-shadow: var(--md-sys-elevation-1);
  animation: noticeSlideIn var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized-decelerate);
}

.operation-notice--error {
  background: var(--md-sys-color-error-container, #f9dedc);
}

.operation-notice__icon {
  font-size: 18px;
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

.operation-notice--error .operation-notice__icon {
  color: var(--md-sys-color-error, #b3261e);
}

.operation-notice__text {
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

.operation-notice--error .operation-notice__text {
  color: #991B1B;
}

/* ======== 原生对话框 ======== */
.am-native-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  animation: dialog-overlay-in 150ms var(--md-sys-motion-easing-emphasized-decelerate);
}

@keyframes dialog-overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.am-native-dialog {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-medium);
  padding: 24px;
  width: 100%;
  min-width: 0;
  max-width: 480px;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  box-sizing: border-box;
  box-shadow: var(--md-sys-elevation-3);
  animation: dialog-content-in var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized-decelerate);
}

.am-native-dialog--wide {
  min-width: 0;
  max-width: 560px;
}

@keyframes dialog-content-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.am-native-dialog__headline {
  font-size: 18px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 12px;
}

.am-native-dialog__content {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.6;
  margin: 0 0 24px;
}

.am-native-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.am-native-dialog__btn {
  padding: 8px 20px;
  border: none;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  color: #374151;
  transition: all var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  font-family: inherit;
}

.am-native-dialog__btn:hover {
  background: var(--md-sys-color-outline-variant, #e6e0e9);
}

.am-native-dialog__btn:focus-visible,
.ed-dialog button:focus-visible,
.ed-preview-toolbar__btn:focus-visible,
.ed-topbar__crumb:focus-visible,
.ed-topbar__search-button:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

.am-native-dialog__btn--danger {
  background: var(--md-sys-color-error, #b3261e);
  color: var(--md-sys-color-on-error, #ffffff);
}

.am-native-dialog__btn--danger:hover {
  background: var(--md-sys-color-error, #b3261e);
}

.am-native-dialog__btn--danger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: var(--md-sys-color-error, #b3261e);
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
}

/* ======== fadeIn 动画 ======== */
.content-fadein {
  animation: admin-fadein var(--md-sys-motion-duration-short2) linear var(--md-sys-motion-duration-short2) both;
}

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ======== 响应式 ======== */
@media (max-width: 1280px) {
  .am-subnav {
    width: 220px;
  }

  .am-article-row {
    grid-template-columns: 40px 1fr 100px 100px 80px 150px 40px;
    gap: 8px;
  }
}

@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

@media (max-width: 1024px) {
  .am-subnav {
    display: none;
  }

  .am-article-row {
    grid-template-columns: 40px 1fr 90px 80px 40px;
  }

  .am-article-row__col-readtime,
  .am-article-row__col-tags {
    display: none;
  }

  .am-main {
    padding: 16px;
  }
}

@media (max-width: 768px) {
  .am-article-row {
    grid-template-columns: 32px 1fr 70px 40px;
    height: 72px;
    gap: 8px;
  }

  .am-article-row__col-readtime,
  .am-article-row__col-tags,
  .am-article-row__col-status {
    display: none;
  }

  .am-article-row__thumb {
    width: 36px;
    height: 36px;
  }

  .am-article-row__thumb .material-symbols-rounded {
    font-size: 18px;
  }

  .am-filter-bar {
    flex-wrap: wrap;
  }

  .am-bottom-bar {
    flex-direction: column;
    height: auto;
    padding: 8px 12px;
    gap: 8px;
  }
}

@media (max-width: 1294px) {
  .ed-body {
    grid-template-columns: minmax(0, 1fr) 320px;
  }
  .ed-outline {
    display: none;
  }
}

@media (max-width: 840px) {
  .ed-body {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
    overflow-x: hidden;
  }
  .ed-main {
    min-height: 620px;
    overflow: visible;
  }
  .ed-content {
    overflow: visible;
  }
  .ed-settings {
    display: flex;
    overflow: visible;
    border-left: none;
    border-top: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  }
  .ed-settings__collapsible-body--more.ed-settings__collapsible-body--open {
    max-height: none;
    overflow: visible;
  }
  .ed-toolbar__left {
    overflow-x: auto;
    scrollbar-width: none;
  }
  .ed-toolbar__left::-webkit-scrollbar {
    display: none;
  }
  .ed-toolbar__left > * {
    flex-shrink: 0;
  }
  .ed-topbar__search {
    display: none;
  }
  .ed-topbar__actions {
    width: 100%;
  }
  .ed-topbar__actions .ed-btn {
    flex: 1;
    min-width: 0;
    justify-content: center;
    padding: 0 12px;
  }
  .ed-content__title,
  .ed-content__excerpt,
  .ed-content__textarea,
  .ed-content__preview {
    padding-left: 24px;
    padding-right: 24px;
  }
}

@media (max-width: 600px) {
  .ed-topbar__row1,
  .ed-topbar__row2 {
    padding-left: 12px;
    padding-right: 12px;
  }
  .ed-topbar__actions {
    gap: 4px;
  }
  .ed-topbar__actions .material-symbols-rounded,
  .ed-topbar__save {
    display: none;
  }
  .ed-content__title,
  .ed-content__excerpt,
  .ed-content__textarea,
  .ed-content__preview {
    padding-left: 16px;
    padding-right: 16px;
  }
  .ed-content__title {
    font-size: 28px;
  }
  .ed-bottombar {
    padding: 0 12px;
    gap: 8px;
  }
  .ed-bottombar__right {
    gap: 8px;
  }
  .ed-settings__content {
    padding: 12px;
  }
  .am-native-dialog {
    padding: 20px;
  }
  .am-tag-color-row {
    flex-wrap: wrap;
  }
  .am-tag-color-options {
    width: 100%;
    justify-content: flex-start;
    padding-left: 18px;
  }
}

/* ── 图片插入对话框 ── */
.ed-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0,0,0,0.32);
  display: flex;
  align-items: center;
  justify-content: center;
}
.ed-dialog {
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-radius: var(--md-sys-shape-corner-extra-large);
  width: 480px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  box-shadow: var(--md-sys-elevation-3);
}
.ed-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
}
.ed-dialog__title {
  font-size: 16px;
  font-weight: 600;
  color: #1c1b1f;
}
.ed-dialog__close {
  width: 32px;
  height: 32px;
  border: none;
  background: none;
  cursor: pointer;
  border-radius: var(--md-sys-shape-corner-full);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #49454f;
}
.ed-dialog__close:hover {
  background: #f3f0f4;
}
.ed-dialog__body {
  padding: 0 20px 16px;
}
.ed-dialog__label {
  display: block;
  font-size: 12px;
  font-weight: 500;
  color: #49454f;
  margin-bottom: 6px;
}
.ed-dialog__input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #cac4d0;
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 14px;
  color: #1c1b1f;
  background: var(--md-sys-color-surface-container, #f3edf7);
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
}
.ed-dialog__input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
}
.ed-dialog__divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0;
  color: #49454f;
  font-size: 12px;
}
.ed-dialog__divider::before,
.ed-dialog__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #cac4d0;
}
.ed-dialog__upload-area {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px;
  border: 1.5px dashed #cac4d0;
  border-radius: var(--md-sys-shape-corner-medium);
  cursor: pointer;
  font-size: 14px;
  color: #49454f;
  transition: border-color 0.15s, background 0.15s;
  width: 100%;
  background: transparent;
  font-family: inherit;
}
.ed-dialog__upload-area:hover {
  border-color: var(--md-sys-color-primary, #6750a4);
  background: #f5f3ff;
}
.ed-dialog__upload-area--loading {
  pointer-events: none;
  opacity: 0.7;
}
.ed-dialog__preview {
  margin-top: 12px;
  border-radius: var(--md-sys-shape-corner-medium);
  overflow: hidden;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
}
.ed-dialog__preview img {
  display: block;
  width: 100%;
  max-height: 200px;
  object-fit: contain;
  background: #fafafa;
}
.ed-dialog__preview-error {
  padding: 8px 12px;
  font-size: 13px;
  color: var(--md-sys-color-error, #b3261e);
}
.ed-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
}

/* ── 编辑器预览中的 mio-image-elem ── */
.ed-content__preview :deep(.mio-image-elem) {
  display: block;
  margin: 24px 0;
  overflow: hidden;
}
.ed-content__preview :deep(.mio-image-elem figure) {
  display: flex;
  flex-direction: column;
  margin: 0;
}
.ed-content__preview :deep(.mio-image-elem .bordered) {
  display: flex;
  border-radius: var(--md-sys-shape-corner-large);
  overflow: hidden;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  line-height: 0;
  font-size: 0;
}
.ed-content__preview :deep(.mio-image-elem .bordered img) {
  display: block;
  width: 100%;
  border-radius: var(--md-sys-shape-corner-none);
  margin: 0;
}
.ed-content__preview :deep(.mio-image-elem figcaption) {
  display: flex;
  flex-direction: column;
}
.ed-content__preview :deep(.mio-image-elem .caption) {
  font-family: 'Google Sans Text', 'Noto Sans SC', sans-serif;
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  line-height: 20px;
  margin: 6px 10px 0;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
</style>

<!-- 非scoped样式：硬编码颜色 + 暗色主题覆盖 -->
<style>
/* ======== 状态标签颜色 ======== */
.am-status-tag--published {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

.am-status-tag--draft {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.am-status-tag--scheduled {
  background: var(--md-sys-color-primary-container, #eaddff);
  color: var(--md-sys-color-on-primary-container, #21005d);
}

/* ======== 暗色主题：状态标签 ======== */
[data-theme="dark"] .am-status-tag--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .am-status-tag--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .am-status-tag--scheduled {
  background: var(--md-sys-color-primary-container, #4f378b);
  color: var(--md-sys-color-on-primary-container, #eaddff);
}

/* ======== 暗色主题：缩略图 ======== */
[data-theme="dark"] .am-article-row__thumb--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .am-article-row__thumb--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

/* ======== 暗色主题：全局背景 ======== */
[data-theme="dark"] .article-manager {
  background: var(--md-sys-color-surface-dim, #141314);
}

/* ======== 暗色主题：子导航面板 ======== */
[data-theme="dark"] .am-subnav {
  background-color: var(--md-sys-color-surface-container, #211f26);
  scrollbar-color: var(--md-sys-color-surface-container-high, #2b2930) transparent;
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .am-subnav__group-title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-subnav__group-edit,
[data-theme="dark"] .am-subnav__group-edit:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__item {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-subnav__item:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__item--active {
  background-color: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .am-subnav__item--active .am-subnav__item-count {
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .am-subnav__item-count {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-subnav__divider {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__expand:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__expand-dots {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .tag-color-dot-btn--active {
  border-color: var(--md-sys-color-on-surface, #e6e1e5);
  box-shadow: 0 0 0 1px var(--md-sys-color-surface-container, #211f26);
}

/* ======== 暗色主题：主内容区 ======== */
[data-theme="dark"] .am-main {
  scrollbar-color: var(--md-sys-color-surface-container-high, #2b2930) transparent;
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
}

/* ======== 暗色主题：页面标题 ======== */
[data-theme="dark"] .am-page-header__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-page-header__subtitle {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：筛选栏 ======== */
[data-theme="dark"] .am-filter-bar__search {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-filter-bar__search-input {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-filter-bar__search-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-filter-bar__search .material-symbols-rounded {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-sort-btn {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-sort-btn:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-sort-btn .material-symbols-rounded {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：文章列表 ======== */
[data-theme="dark"] .am-table {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row {
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .am-article-row--selected {
  background-color: var(--md-sys-color-secondary-container, #4a4458);
}

[data-theme="dark"] .am-article-row--selected:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-secondary-container, #4a4458) 92%, var(--md-sys-color-on-secondary-container, #e8def8));
}

[data-theme="dark"] .am-article-row__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-article-row__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-article-row__col-date,
[data-theme="dark"] .am-article-row__col-readtime {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-article-row__col-tags-placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-tag-overflow {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row__menu {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-article-row__menu:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：复选框 ======== */
[data-theme="dark"] .am-checkbox__box {
  border-color: var(--md-sys-color-surface-container-high, #2b2930);
  background-color: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .am-checkbox input:checked ~ .am-checkbox__box {
  background-color: var(--md-sys-color-on-surface-variant, #cac4d0);
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：底部栏 ======== */
[data-theme="dark"] .am-bottom-bar {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-bottom-bar__count {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-bottom-bar__btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-bottom-bar__btn:not(:disabled):hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .am-bottom-bar__btn--danger {
  color: var(--md-sys-color-error, #f2b8b5);
}

[data-theme="dark"] .am-bottom-bar__btn--danger:not(:disabled):hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-error, #f2b8b5));
}

/* ======== 暗色主题：分页 ======== */
[data-theme="dark"] .am-pagination__btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__btn:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page--active {
  background-color: var(--md-sys-color-secondary-container, #4a4458);
  border-color: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .am-pagination__page--active:hover {
  background-color: color-mix(in srgb, var(--md-sys-color-secondary-container, #4a4458) 92%, var(--md-sys-color-on-secondary-container, #e8def8));
}

/* ======== 暗色主题：空状态 ======== */
[data-theme="dark"] .am-empty {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-empty__icon {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-empty__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-empty__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：操作提示 ======== */
[data-theme="dark"] .operation-notice {
  background: var(--md-sys-color-tertiary-container, #633b48);
}

[data-theme="dark"] .operation-notice--error {
  background: var(--md-sys-color-error-container, #8c1d18);
}

[data-theme="dark"] .operation-notice__icon {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .operation-notice--error .operation-notice__icon {
  color: var(--md-sys-color-error, #f2b8b5);
}

[data-theme="dark"] .operation-notice__text {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .operation-notice--error .operation-notice__text {
  color: var(--md-sys-color-on-error-container, #f9dedc);
}

/* ======== 暗色主题：骨架屏 ======== */
[data-theme="dark"] .skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container, #211f26) 25%, var(--md-sys-color-outline-variant, #49454f) 50%, var(--md-sys-color-surface-container, #211f26) 75%);
  background-size: 200% 100%;
}

/* ======== 暗色主题：原生对话框 ======== */
[data-theme="dark"] .am-native-dialog {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .am-native-dialog__headline {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-native-dialog__content {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-native-dialog__btn {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-native-dialog__btn:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

/* dialog danger: error/on-error token 自动翻转，暗色无需覆盖 */

/* ======== 暗色主题：编辑器 ======== */
[data-theme="dark"] .ed-topbar {
  background: var(--md-sys-color-surface-container, #211f26);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-topbar__search {
  background: var(--md-sys-color-surface-dim, #141314);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-topbar__search-input {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-topbar__search-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-topbar__back {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__back:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .ed-topbar__crumb {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__crumb:hover {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__chevron {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-topbar__current {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-topbar__badge--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .ed-topbar__badge--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .ed-topbar__save-status {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__save-check {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .ed-body {
  background: var(--md-sys-color-surface-dim, #141314);
}

[data-theme="dark"] .ed-outline {
  background: var(--md-sys-color-surface-container, #211f26);
  border-right-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-outline__add {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-outline__add:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__item {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-outline__item:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__item--h3 {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-outline__item-remove {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-outline__empty {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-main {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-toolbar {
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__icon-btn:hover,
[data-theme="dark"] .ed-toolbar__heading-btn:hover,
[data-theme="dark"] .ed-bottombar__icon-btn:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toolbar__heading-menu {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-option {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__heading-option:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-option--active {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .ed-toolbar__icon-btn {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toolbar__icon-btn:hover {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__icon-btn--active {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .ed-toolbar__divider {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-content__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-content__title::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-content__excerpt {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__excerpt::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-content__textarea {
  background: var(--md-sys-color-surface-dim, #141314);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__preview {
  background: var(--md-sys-color-surface-dim, #141314);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* 内联预览中的代码块（editorMarked 渲染为普通 <pre><code>，无 mio-code-snippet）*/
.ed-content__preview pre {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 15px;
  font-weight: 500;
  line-height: 32px;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-large);
  padding: 16px 24px;
  margin: 24px 0;
  overflow-x: auto;
  white-space: pre;
  word-break: normal;
  overflow-wrap: normal;
}

.ed-content__preview pre code {
  font-family: inherit;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  font-variation-settings: inherit;
  background: none;
  border: none;
  padding: 0;
  border-radius: var(--md-sys-shape-corner-none);
  color: inherit;
}

.ed-content__preview code {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 14px;
  font-weight: 500;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: var(--md-sys-color-on-surface, #e6e1e5);
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-content__preview pre {
  background: var(--md-sys-color-surface-dim, #141314);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: #EEFFFF;
}

[data-theme="dark"] .ed-content__preview pre code {
  background: none;
  color: inherit;
}

[data-theme="dark"] .ed-content__preview code {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-content__title::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-bottombar {
  border-top-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-bottombar__mode-label {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-bottombar__stat {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-bottombar__icon-btn {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings {
  background: var(--md-sys-color-surface-dim, #141314);
  border-left-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__header {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__section {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__section-title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__section-arrow {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__section--collapsible {
  border-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-settings__section--collapsible:hover .ed-settings__section-title {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-row__label {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-switch {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-toggle-switch--on {
  background: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-switch__thumb {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-related-item {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-related-item__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-related-item__remove:hover {
  background: var(--md-sys-color-error-container, #8c1d18);
  color: var(--md-sys-color-error, #f2b8b5);
}

[data-theme="dark"] .ed-related-dropdown {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  box-shadow: var(--md-sys-elevation-2);
}

[data-theme="dark"] .ed-related-dropdown__item:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .ed-related-dropdown__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-related-dropdown__slug {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__section--danger {
  border-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-settings__dropdown {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__dropdown:hover {
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__dropdown-menu {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-dropdown-animate--open {
  box-shadow: var(--md-sys-elevation-2);
}

[data-theme="dark"] .ed-toolbar__heading-menu.ed-dropdown-animate--open {
  box-shadow: var(--md-sys-elevation-2);
}

[data-theme="dark"] .ed-settings__dropdown-menu button {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__dropdown-menu button:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__helper {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input-wrap {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input-wrap:focus-within {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__date-icon {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__date-input::-webkit-calendar-picker-indicator {
  filter: invert(1);
}

[data-theme="dark"] .ed-settings__date-clear:hover {
  background: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .ed-settings__tag-remove {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__tag-remove:hover {
  background: rgba(142, 142, 147, 0.15);
}

[data-theme="dark"] .ed-settings__tag-add {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag-add:hover {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__tag-input {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__tag-input:focus {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag-input-confirm {
  background: var(--md-sys-color-primary, #d0bcff);
  color: var(--md-sys-color-on-primary, #381e72);
}

[data-theme="dark"] .ed-settings__featured-placeholder {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__alt-label {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__alt-input {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__alt-input:focus {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__alt-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__delete-btn:hover {
  background: var(--md-sys-color-error-container, #8c1d18);
}

[data-theme="dark"] .ed-btn--outlined {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-btn--outlined:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .ed-btn--filled {
  background: var(--md-sys-color-primary, #d0bcff);
  color: var(--md-sys-color-on-primary, #381e72);
}

[data-theme="dark"] .ed-btn--filled:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #d0bcff) 92%, var(--md-sys-color-on-primary, #381e72));
}

[data-theme="dark"] .ed-btn--filled:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ======== 暗色主题：编辑器面板滚动条 ======== */
[data-theme="dark"] .ed-outline::-webkit-scrollbar-track,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-track,
[data-theme="dark"] .ed-content::-webkit-scrollbar-track,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .ed-outline::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-content::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-outline, #938f99);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

[data-theme="dark"] .ed-outline::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-content::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-thumb:hover {
  background: var(--md-sys-color-outline, #938f99);
}

/* 暗色主题：preview 文字颜色确保可读 */
[data-theme="dark"] .ed-content__preview {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：文章列表滚动条 ======== */
[data-theme="dark"] .am-main::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb:hover {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

/* ======== 博客预览弹窗（完全复刻 BlogArticleView 发布页面布局）===== */
.ed-preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: var(--md-sys-color-surface-container, #f3edf7);
  display: flex;
  flex-direction: column;
}

/* 预览对话框进入：从底部滑入 + 淡入 */
.ed-preview-overlay--enter {
  animation: preview-slide-in var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized-decelerate) both;
}

/* 预览对话框离开：向下滑出 + 淡出 */
.ed-preview-overlay--leave {
  animation: preview-slide-out var(--md-sys-motion-duration-short3) var(--md-sys-motion-easing-standard-accelerate) both;
}

@keyframes preview-slide-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes preview-slide-out {
  from {
    opacity: 1;
    transform: translateY(0);
  }
  to {
    opacity: 0;
    transform: translateY(24px);
  }
}

.ed-preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  height: 56px;
  min-height: 56px;
  border-bottom: 1px solid var(--md-sys-color-outline-variant, #e7e0ec);
  background: var(--md-sys-color-surface-container, #f3edf7);
  flex-shrink: 0;
}

.ed-preview-toolbar__label {
  font-size: 16px;
  font-weight: 600;
  color: #1C1B1F;
}

.ed-preview-toolbar__right {
  display: flex;
  gap: 8px;
}

/* 可滚动内容区 */
.ed-preview-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

/* ---- mio-header（对照 BlogArticleView：双列 grid）---- */
.ed-preview-mio-header {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 0;
}

/* primary-container（对照 BlogArticleView：渐变背景 + padding）*/
.ed-preview-primary-container {
  display: flex;
  margin: 0;
  padding: 56px;
  border-radius: var(--md-sys-shape-corner-extra-large);
  background: var(--md-sys-color-surface-container-low, #f8f1f6);
  background-repeat: no-repeat;
  background-position: 0 50%;
  background-size: cover;
  min-height: 544px;
}

.ed-preview-wrapper {
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 840px;
  margin: 0;
}

/* date（对照 BlogArticleView .date）*/
.ed-preview-date {
  font-family: var(--md-sys-typescale-article-desc-font-family);
  font-size: var(--md-sys-typescale-article-desc-font-size);
  font-weight: var(--md-sys-typescale-article-desc-font-weight);
  line-height: var(--md-sys-typescale-article-desc-line-height);
  color: #1C1B1F;
  margin: 0 0 16px;
  display: block;
}

/* title block（对照 BlogArticleView .title）*/
.ed-preview-title-block h1 {
  font-family: var(--md-sys-typescale-article-hero-font-family);
  font-size: var(--md-sys-typescale-article-hero-font-size);
  font-weight: var(--md-sys-typescale-article-hero-font-weight);
  line-height: var(--md-sys-typescale-article-hero-line-height);
  letter-spacing: var(--md-sys-typescale-article-hero-letter-spacing);
  color: #1C1B1F;
  margin: 0 0 8px;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-hero-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-hero-font-variation-opsz);
}

/* description（对照 BlogArticleView .description）*/
.ed-preview-description {
  font-family: var(--md-sys-typescale-article-desc-font-family);
  font-size: var(--md-sys-typescale-article-desc-font-size);
  font-weight: var(--md-sys-typescale-article-desc-font-weight);
  line-height: var(--md-sys-typescale-article-desc-line-height);
  color: #1C1B1F;
}

/* split-asset-image（对照 BlogArticleView：渐变占位）*/
.ed-preview-split-asset-image {
  display: flex;
  position: relative;
  justify-content: center;
  border: 1px solid var(--md-sys-color-surface-variant, #e8e0e8);
  border-radius: var(--md-sys-shape-corner-extra-large);
  background-repeat: no-repeat;
  background-size: cover;
  overflow: hidden;
  min-height: 544px;
}

.ed-preview-split-asset-image__foreground {
  display: flex;
  position: absolute;
  align-self: stretch;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    135deg,
    var(--md-sys-color-primary-container, #eaddff) 0%,
    var(--md-sys-color-secondary-container, #e8def8) 50%,
    var(--md-sys-color-tertiary-container, #ffd8e4) 100%
  );
  background-repeat: no-repeat;
  background-position: 50% 50%;
  background-size: contain;
}

/* ---- content-container（对照 BlogArticleView）---- */
.ed-preview-blog-content-container {
  display: flex;
  flex-direction: row-reverse;
  justify-content: center;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

.ed-preview-blog-section {
  flex: 1 1 0%;
  min-width: 0;
  max-width: 840px;
}

/* authors（对照 BlogArticleView .authors）*/
.ed-preview-authors {
  margin: 80px 24px 0;
}

.ed-preview-overline {
  font-family: var(--md-sys-typescale-label-s-font-family);
  font-size: var(--md-sys-typescale-label-s-font-size);
  font-weight: var(--md-sys-typescale-label-s-font-weight);
  line-height: var(--md-sys-typescale-label-s-line-height);
  letter-spacing: var(--md-sys-typescale-label-s-letter-spacing);
  font-variation-settings: "GRAD" var(--md-sys-typescale-label-s-font-variation-GRAD), "opsz" var(--md-sys-typescale-label-s-font-variation-opsz);
  color: var(--md-sys-color-on-surface-variant, #4d4256);
  margin: 0 0 16px;
}

.ed-preview-byline {
  display: flex;
  align-items: center;
  gap: 0;
  margin-top: 8px;
  font-family: var(--md-sys-typescale-article-body-font-family);
}

.ed-preview-author-avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  object-fit: cover;
  flex-shrink: 0;
}

.ed-preview-author-info {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  margin-left: 24px;
}

.ed-preview-author-name {
  font-family: var(--md-sys-typescale-title-m-font-family);
  font-size: var(--md-sys-typescale-title-m-font-size);
  font-weight: var(--md-sys-typescale-title-m-font-weight);
  line-height: var(--md-sys-typescale-title-m-line-height);
  color: #1C1B1F;
}

.ed-preview-author-role {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-preview-author-role::before {
  content: ', ';
}

/* separator（对照 BlogArticleView .separator）*/
.ed-preview-separator {
  border: none;
  border-top: 1px solid var(--md-sys-color-outline-variant, #e8e0e8);
  margin: 80px 24px 56px;
}

/* ================================================================
   ed-preview-blog-content — 完全复用 BlogArticleView .blog-content 样式
   ================================================================ */
.ed-preview-blog-content {
  font-family: var(--md-sys-typescale-article-body-font-family);
  padding: 0 24px;
  color: #1C1B1F;
}

/* h2.linkable（m3Renderer 输出的 h2 带 linkable class） */
.ed-preview-blog-content h2.linkable {
  font-family: var(--md-sys-typescale-article-h2-font-family);
  font-size: var(--md-sys-typescale-article-h2-font-size);
  font-weight: var(--md-sys-typescale-article-h2-font-weight);
  line-height: var(--md-sys-typescale-article-h2-line-height);
  color: #1C1B1F;
  margin: 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h2-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h2-font-variation-opsz);
}

/* 兜底：没有 linkable class 的 h2 */
.ed-preview-blog-content h2 {
  font-family: var(--md-sys-typescale-article-h2-font-family);
  font-size: var(--md-sys-typescale-article-h2-font-size);
  font-weight: var(--md-sys-typescale-article-h2-font-weight);
  line-height: var(--md-sys-typescale-article-h2-line-height);
  color: #1C1B1F;
  margin: 48px 0 16px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h2-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h2-font-variation-opsz);
}

.ed-preview-blog-content h3 {
  font-family: var(--md-sys-typescale-article-h3-font-family);
  font-size: var(--md-sys-typescale-article-h3-font-size);
  font-weight: var(--md-sys-typescale-article-h3-font-weight);
  line-height: var(--md-sys-typescale-article-h3-line-height);
  color: #1C1B1F;
  margin: 48px 0 16px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h3-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h3-font-variation-opsz);
}

.ed-preview-blog-content h4 {
  font-family: var(--md-sys-typescale-article-h4-font-family);
  font-size: var(--md-sys-typescale-article-h4-font-size);
  font-weight: var(--md-sys-typescale-article-h4-font-weight);
  line-height: var(--md-sys-typescale-article-h4-line-height);
  color: #1C1B1F;
  margin: 32px 0 12px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h4-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h4-font-variation-opsz);
}

.ed-preview-blog-content h5 {
  font-family: var(--md-sys-typescale-article-h5-font-family);
  font-size: var(--md-sys-typescale-article-h5-font-size);
  font-weight: var(--md-sys-typescale-article-h5-font-weight);
  line-height: var(--md-sys-typescale-article-h5-line-height);
  color: #1C1B1F;
  margin: 24px 0 8px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h5-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h5-font-variation-opsz);
}

.ed-preview-blog-content h6 {
  font-family: var(--md-sys-typescale-article-h6-font-family);
  font-size: var(--md-sys-typescale-article-h6-font-size);
  font-weight: var(--md-sys-typescale-article-h6-font-weight);
  line-height: var(--md-sys-typescale-article-h6-line-height);
  color: #1C1B1F;
  margin: 24px 0 8px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h6-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h6-font-variation-opsz);
}

.ed-preview-blog-content p {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: #1C1B1F;
  margin-bottom: 24px;
}

/* ol 药丸数字徽章 */
.ed-preview-blog-content ol {
  padding-left: 0;
  list-style: none;
  counter-reset: item 0;
  margin-top: 16px;
}

.ed-preview-blog-content ol > li {
  margin-top: 4px;
  margin-bottom: 20px;
  margin-left: 36px;
  counter-increment: item 1;
}

.ed-preview-blog-content ol > li::before {
  font-family: var(--md-sys-typescale-article-ol-badge-font-family);
  font-size: var(--md-sys-typescale-article-ol-badge-font-size);
  font-weight: var(--md-sys-typescale-article-ol-badge-font-weight);
  letter-spacing: var(--md-sys-typescale-article-ol-badge-letter-spacing);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-ol-badge-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-ol-badge-font-variation-opsz);
  display: block;
  width: 24px;
  height: 32px;
  margin-top: -4px;
  margin-right: 10px;
  margin-left: -36px;
  float: left;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-inverse-surface, #323032);
  color: var(--md-sys-color-inverse-on-surface, #f2f2f2);
  line-height: 32px;
  text-align: center;
  content: counter(item);
}

/* ul 星形子弹 */
.ed-preview-blog-content ul {
  list-style: none;
  padding-left: 0;
  margin-left: 22px;
  margin-top: 16px;
}

.ed-preview-blog-content ul li {
  position: relative;
  margin-bottom: 16px;
}

.ed-preview-blog-content ul li::before {
  display: inline-block;
  position: absolute;
  top: calc((var(--md-sys-typescale-article-body-line-height, 24px) - 8px) / 2);
  left: -16px;
  width: 8px;
  height: 8px;
  transform: rotate(calc(var(--rotation, 0) * 36deg));
  background-image: url("data:image/svg+xml,%3Csvg width='8' height='8' viewBox='0 0 8 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4.95843 0.279933C5.5378 -0.353974 6.58452 0.173492 6.41974 1.01632L6.05454 2.88412C5.99767 3.17501 6.09646 3.47451 6.31525 3.67447L7.72007 4.95843C8.35397 5.5378 7.82651 6.58452 6.98368 6.41974L5.11588 6.05454C4.82499 5.99767 4.52549 6.09646 4.32553 6.31525L3.04157 7.72007C2.4622 8.35397 1.41548 7.82651 1.58026 6.98368L1.94545 5.11588C2.00233 4.82499 1.90354 4.52549 1.68475 4.32553L0.279933 3.04157C-0.353974 2.4622 0.173492 1.41548 1.01632 1.58026L2.88412 1.94545C3.17501 2.00233 4.47451 1.90354 3.67447 1.68475L4.95843 0.279933Z' fill='%231E1E1C'/%3E%3C/svg%3E");
  line-height: 0;
  text-align: center;
  content: "";
}

.ed-preview-blog-content li {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: #1C1B1F;
}

.ed-preview-blog-content strong {
  font-weight: 600;
  color: #1C1B1F;
}

/* inline code */
.ed-preview-blog-content code {
  font-family: var(--md-sys-typescale-article-code-font-family);
  font-size: var(--md-sys-typescale-article-code-font-size);
  font-weight: var(--md-sys-typescale-article-code-font-weight);
  line-height: var(--md-sys-typescale-article-code-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-code-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-code-font-variation-opsz);
  background: var(--md-sys-color-surface-container, #ece7e9);
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  color: #1C1B1F;
}

/* ================================================================
   mio-code-snippet + CodeMirror（对照 BlogArticleView 完整样式）
   ================================================================ */
.ed-preview-blog-content mio-code-snippet {
  display: block;
  margin-top: 56px;
  margin-bottom: 0;
}

.ed-preview-blog-content .mio-code-snippet__container {
  display: block;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror {
  box-sizing: border-box;
  height: auto;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-surface-variant, #e8e0e8);
  border-radius: var(--md-sys-shape-corner-large);
  color: #2e383c;
  line-height: normal;
  position: relative;
  overflow: hidden;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-scroll {
  overflow-x: auto;
  overflow-y: hidden;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-lines {
  padding: 4px 0;
  cursor: text;
  min-height: 1px;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-code {
  margin: 12px 0;
  outline: none;
}

.ed-preview-blog-content .mio-code-snippet__container pre.CodeMirror-line {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 15px;
  font-weight: 500;
  line-height: 32px;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  padding: 0 4px 0 24px;
  margin: 0;
  border-radius: var(--md-sys-shape-corner-none);
  border: none;
  background: transparent;
  color: inherit;
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
}

/* cm-s-neo 语法高亮（亮色）*/
.ed-preview-blog-content .cm-s-neo .cm-variable,
.ed-preview-blog-content .cm-s-neo .cm-qualifier {
  color: #047d65;
}

.ed-preview-blog-content .cm-s-neo .cm-keyword,
.ed-preview-blog-content .cm-s-neo .cm-property {
  color: #1d75b3;
}

.ed-preview-blog-content .cm-s-neo .cm-atom,
.ed-preview-blog-content .cm-s-neo .cm-number {
  color: #75438a;
}

.ed-preview-blog-content .cm-s-neo .cm-node,
.ed-preview-blog-content .cm-s-neo .cm-tag {
  color: #9c3328;
}

.ed-preview-blog-content .cm-s-neo .cm-string {
  color: #b35e14;
}

.ed-preview-blog-content .cm-s-neo .cm-comment {
  color: #75787b;
}

.ed-preview-blog-content .cm-s-neo .cm-operator {
  color: #2e383c;
}

/* blockquote */
.ed-preview-blog-content blockquote {
  font-family: var(--md-sys-typescale-article-blockquote-font-family);
  font-size: var(--md-sys-typescale-article-blockquote-font-size);
  font-weight: var(--md-sys-typescale-article-blockquote-font-weight);
  line-height: var(--md-sys-typescale-article-blockquote-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-blockquote-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-blockquote-font-variation-opsz);
  border-left: 4px solid var(--md-sys-color-primary);
  padding-left: 20px;
  margin: 56px 0;
  color: var(--md-sys-color-on-surface-variant);
}

/* img */
.ed-preview-blog-content img {
  width: 100%;
  border-radius: var(--md-sys-shape-corner-large);
  margin: 24px 0;
}

/* mio-image-elem — M3 博客图片 figure 组件 */
.ed-preview-blog-content .mio-image-elem {
  display: block;
  overflow: hidden;
  margin: 56px 0 0 0;
}
.ed-preview-blog-content .mio-image-elem + p,
.ed-preview-blog-content .mio-image-elem + ol,
.ed-preview-blog-content .mio-image-elem + ul {
  margin-top: 56px;
}
.ed-preview-blog-content .mio-image-elem figure {
  display: flex;
  flex-direction: column;
  margin: 0;
}
.ed-preview-blog-content .mio-image-elem .bordered {
  display: flex;
  border-radius: var(--md-sys-shape-corner-large);
  overflow: hidden;
  border: 1px solid #cac4d0;
  line-height: 0;
  font-size: 0;
}
.ed-preview-blog-content .mio-image-elem .bordered img {
  display: block;
  width: 100%;
  border-radius: var(--md-sys-shape-corner-none);
  margin: 0;
}
.ed-preview-blog-content .mio-image-elem figcaption {
  display: flex;
  flex-direction: column;
}
.ed-preview-blog-content .mio-image-elem .caption {
  font-family: 'Google Sans Text', 'Noto Sans SC', sans-serif;
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  line-height: 20px;
  margin: 8px 10px 0;
  color: #49454f;
}

/* links */
.ed-preview-blog-content a {
  color: var(--md-sys-color-primary);
  text-decoration: none;
  border-radius: var(--md-sys-shape-corner-extra-small);
  padding: 1px 2px;
  transition: background-color 0.15s var(--md-sys-motion-easing-standard);
}

.ed-preview-blog-content a:hover {
  background: var(--md-sys-color-primary-container);
}

/* hr */
.ed-preview-blog-content hr {
  border: none;
  border-top: 1px solid var(--md-sys-color-outline-variant);
  margin: 48px 0;
}

/* table — 对照 M3: div.mio-table > div.table-wrapper > table */
.ed-preview-blog-content .mio-table {
  display: block;
  margin-top: 56px;
}

.ed-preview-blog-content .mio-table .table-wrapper {
  border: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  border-radius: var(--md-sys-shape-corner-extra-large);
  overflow-x: auto;
}

.ed-preview-blog-content .mio-table table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  line-height: 24px;
}

.ed-preview-blog-content .mio-table table p {
  margin-block: 0;
}

.ed-preview-blog-content .mio-table table th,
.ed-preview-blog-content .mio-table table td {
  padding: 16px 24px;
  border-top: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  border-right: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  vertical-align: middle;
  text-align: left;
}

.ed-preview-blog-content .mio-table table th {
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  font-weight: 500;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: var(--md-sys-color-surface-container-low, #f7f2fa);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-preview-blog-content .mio-table table thead:first-child tr:first-child th,
.ed-preview-blog-content .mio-table table tbody:first-child tr:first-child td,
.ed-preview-blog-content .mio-table table tbody:first-child tr:first-child th {
  border-top: 0;
}

.ed-preview-blog-content .mio-table table tr th:last-child,
.ed-preview-blog-content .mio-table table tr td:last-child {
  border-right: 0;
}

.ed-preview-blog-content .mio-table table td:empty,
.ed-preview-blog-content .mio-table table th:empty {
  border-top: 0;
}

.ed-preview-blog-content .mio-table + p {
  margin-top: 32px;
}

.ed-preview-blog-content .mio-table table td code {
  background: var(--md-sys-color-surface-container, #ece7e9);
  padding: 1px 6px;
  font-size: 13px;
}

/* ================================================================
   copy-link 样式（m3Renderer 输出包含 .block/.copy-button 等）
   完全对齐 BlogArticleView
   ================================================================ */
.ed-preview-blog-content .block {
  display: grid;
  position: relative;
  grid-template-columns: 68px auto 0px 0px;
  gap: 20px;
  margin: 80px 0 24px -90px;
}

.ed-preview-blog-content .copy-button-container {
  display: flex;
  position: relative;
  align-items: flex-start;
  justify-content: center;
  height: max-content;
  margin-left: 20px;
  margin-top: 2px;
  cursor: auto;
}

.ed-preview-blog-content .copy-button {
  display: flex;
  position: relative;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  border-radius: var(--md-sys-shape-corner-extra-large);
  opacity: 0;
  z-index: 2;
  font-size: 24px;
  line-height: 24px;
  color: #1C1B1F;
  cursor: pointer;
  overflow: hidden;
  user-select: none;
}

.ed-preview-blog-content .block:hover .copy-button,
.ed-preview-blog-content .copy-button:focus-visible,
.ed-preview-blog-content .copy-button:hover {
  opacity: 1;
}

.ed-preview-blog-content .copy-button-background {
  position: absolute;
  width: 48px;
  height: 48px;
  transition: var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  border-radius: var(--md-sys-shape-corner-extra-large);
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent);
  opacity: 0;
  pointer-events: none;
  z-index: 1;
}

.ed-preview-blog-content .copy-button:focus-visible + .copy-button-background,
.ed-preview-blog-content .copy-button:focus-visible ~ .tooltip,
.ed-preview-blog-content .copy-button:hover + .copy-button-background,
.ed-preview-blog-content .copy-button:hover ~ .tooltip {
  opacity: 1;
}

/* activated 状态：背景变色 + tooltip 切换文字 */
.ed-preview-blog-content .copy-button.activated + .copy-button-background {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip {
  width: 86px;
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip .deactivated {
  opacity: 0;
  visibility: hidden;
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip .activated {
  opacity: 1;
  visibility: visible;
}

.ed-preview-blog-content .scroll-target {
  display: block;
  position: absolute;
  width: 0;
  height: 0;
}

.ed-preview-blog-content .tooltip {
  display: block;
  position: absolute;
  bottom: -28px;
  width: 74px;
  height: 24px;
  padding: 4px 11px;
  transition: var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  border-radius: var(--md-sys-shape-corner-small);
  background: rgba(48, 48, 48, 0.8);
  color: var(--md-sys-color-inverse-on-surface, #f2f2f2);
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  letter-spacing: 0.1px;
  opacity: 0;
  pointer-events: none;
  white-space: nowrap;
}

.ed-preview-blog-content .tooltip .deactivated {
  position: absolute;
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  opacity: 1;
  visibility: visible;
}

.ed-preview-blog-content .tooltip .activated {
  position: absolute;
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  opacity: 0;
  visibility: hidden;
}

.ed-preview-blog-content .text-chunk {
  display: block;
}

/* ================================================================
   相邻兄弟选择器（对照 BlogArticleView 间距规则）
   ================================================================ */
.ed-preview-blog-content mio-code-snippet + p {
  margin-top: 32px;
}

.ed-preview-blog-content mio-code-snippet + ol,
.ed-preview-blog-content mio-code-snippet + ul,
.ed-preview-blog-content figure + ol,
.ed-preview-blog-content figure + ul {
  margin-top: 56px;
}

.ed-preview-blog-content .mio-table + p {
  margin-top: 32px;
}

/* 移动端隐藏 copy-button */
@media screen and (max-width: 1294px) {
  .ed-preview-blog-content .block {
    display: block;
    margin: 64px 0 24px 0;
  }
  .ed-preview-blog-content .copy-button-container {
    display: none;
  }
}

/* ================================================================
   暗色模式（完全对齐 BlogArticleView）
   ================================================================ */
[data-theme="dark"] .ed-preview-overlay {
  background: var(--md-sys-color-surface, #141218);
}

[data-theme="dark"] .ed-preview-toolbar {
  background: var(--md-sys-color-surface, #1c1b1f);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-preview-toolbar__label {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

/* mio-header 暗色 */
[data-theme="dark"] .ed-preview-primary-container {
  background: var(--md-sys-color-surface-container-low, #1d1b20);
}

[data-theme="dark"] .ed-preview-date,
[data-theme="dark"] .ed-preview-title-block h1,
[data-theme="dark"] .ed-preview-description {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-split-asset-image {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-split-asset-image__foreground {
  background: linear-gradient(
    135deg,
    var(--md-sys-color-primary-container, #21005d) 0%,
    var(--md-sys-color-secondary-container, #4a4458) 50%,
    var(--md-sys-color-tertiary-container, #633b48) 100%
  );
}

/* authors 暗色 */
[data-theme="dark"] .ed-preview-overline {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-author-name {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-author-role {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-separator {
  border-top-color: var(--md-sys-color-outline-variant, #49454f);
}

/* blog-content 暗色 */
[data-theme="dark"] .ed-preview-blog-content {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content h2,
[data-theme="dark"] .ed-preview-blog-content h2.linkable {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content h3 {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content p,
[data-theme="dark"] .ed-preview-blog-content li {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content blockquote {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-blog-content code {
  background: var(--md-sys-color-surface-container, #2b292b);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

/* CodeMirror 暗色 */
[data-theme="dark"] .ed-preview-blog-content .mio-code-snippet__container .CodeMirror {
  background: #212121;
  border-color: var(--md-sys-color-surface-variant, #49454f);
  color: #eeffff;
}

/* cm-s-neo + cm-s-material-darker 语法高亮（暗色）*/
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-variable,
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-qualifier,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-variable {
  color: #f07178;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-keyword,
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-property,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-keyword,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-property {
  color: #c792ea;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-number,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-number {
  color: #ff5370;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-atom,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-atom {
  color: #f78c6c;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-string,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-string {
  color: #c3e88d;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-operator,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-operator {
  color: #89ddff;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-comment,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-comment {
  color: #545454;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-tag,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-tag {
  color: #ff5370;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-def,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-def {
  color: #82aaff;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-attribute,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-attribute {
  color: #c792ea;
}

[data-theme="dark"] .ed-preview-blog-content strong {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content a {
  color: var(--md-sys-color-primary, #d0bcff);
}

[data-theme="dark"] .ed-preview-blog-content a:hover {
  background: var(--md-sys-color-primary-container, #4a3d6a);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table .table-wrapper {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table th {
  background: var(--md-sys-color-surface-container-low, #1e1b1f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table td,
[data-theme="dark"] .ed-preview-blog-content .mio-table table th {
  border-top-color: var(--md-sys-color-surface-variant, #49454f);
  border-right-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table td code {
  background: var(--md-sys-color-surface-container, #2b292b);
}

[data-theme="dark"] .ed-preview-blog-content ol > li::before {
  background: var(--md-sys-color-inverse-surface, #dadce0);
  color: var(--md-sys-color-inverse-on-surface, #1c1b1f);
}

[data-theme="dark"] .ed-preview-blog-content ul li::before {
  background-image: url("data:image/svg+xml,%3Csvg width='8' height='8' viewBox='0 0 8 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4.95843 0.279933C5.5378 -0.353974 6.58452 0.173492 6.41974 1.01632L6.05454 2.88412C5.99767 3.17501 6.09646 3.47451 6.31525 3.67447L7.72007 4.95843C8.35397 5.5378 7.82651 6.58452 6.98368 6.41974L5.11588 6.05454C4.82499 5.99767 4.52549 6.09646 4.32553 6.31525L3.04157 7.72007C2.4622 8.35397 1.41548 7.82651 1.58026 6.98368L1.94545 5.11588C2.00233 4.82499 1.90354 4.52549 1.68475 4.32553L0.279933 3.04157C-0.353974 2.4622 0.173492 1.41548 1.01632 1.58026L2.88412 1.94545C3.17501 2.00233 4.47451 1.90354 3.67447 1.68475L4.95843 0.279933Z' fill='%23E3E3E3'/%3E%3C/svg%3E");
}

/* copy-button 暗色 */
[data-theme="dark"] .ed-preview-blog-content .copy-button {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content .copy-button-background {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent);
}

[data-theme="dark"] .ed-preview-blog-content .tooltip {
  background: #fefbff;
  color: #1f1f1f;
}

/* ======== 暗色主题：图片插入对话框 ======== */
[data-theme="dark"] .ed-dialog {
  background: #2b2930;
}
[data-theme="dark"] .ed-dialog__title {
  color: #e6e1e5;
}
[data-theme="dark"] .ed-dialog__close {
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__close:hover {
  background: #3c3841;
}
[data-theme="dark"] .ed-dialog__label {
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__input {
  background: #1c1b1f;
  border-color: #49454f;
  color: #e6e1e5;
}
[data-theme="dark"] .ed-dialog__input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
}
[data-theme="dark"] .ed-dialog__divider::before,
[data-theme="dark"] .ed-dialog__divider::after {
  background: #49454f;
}
[data-theme="dark"] .ed-dialog__divider {
  color: #938f99;
}
[data-theme="dark"] .ed-dialog__upload-area {
  border-color: #49454f;
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__upload-area:hover {
  border-color: var(--md-sys-color-primary, #6750a4);
  background: rgba(103, 80, 164, 0.08);
}
[data-theme="dark"] .ed-dialog__preview {
  border-color: #49454f;
}
[data-theme="dark"] .ed-dialog__preview img {
  background: #1c1b1f;
}

/* ======== 暗色主题：编辑器预览 mio-image-elem ======== */
[data-theme="dark"] .ed-content__preview .mio-image-elem .bordered {
  border-color: #49454f;
}
[data-theme="dark"] .ed-content__preview .mio-image-elem .caption {
  color: #938f99;
}

/* ======== 暗色主题：博客预览弹窗 mio-image-elem ======== */
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem {
  overflow: hidden;
}
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem .bordered {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem .caption {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}
</style>
