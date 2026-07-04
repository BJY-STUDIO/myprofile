<template>
  <div class="card-style-manager">
    <!-- ======== 缓冲进度条 ======== -->
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <div class="section-title">
      <h2>卡片样式管理</h2>
      <md-filled-tonal-button @click="onCreateSection">
        <span class="material-symbols-rounded" slot="icon">add</span>
        新建分区
      </md-filled-tonal-button>
    </div>

    <!-- 操作提示 -->
    <div v-if="operationMessage" class="operation-notice" :class="{ 'operation-notice--error': operationError }">
      <span class="material-symbols-rounded operation-notice__icon">{{ operationError ? 'error' : 'check_circle' }}</span>
      <span class="operation-notice__text">{{ operationMessage }}</span>
    </div>

    <!-- ======== 骨架屏（约束到视口高度，防止加载期溢出产生滚动条） ======== -->
    <div v-if="!loader.dataLoaded.value" class="skeleton-container">
      <div class="section-list">
        <div v-for="n in 3" :key="'sk-' + n" class="section-card section-card--skeleton">
          <div class="section-card__header">
            <div class="section-card__info">
              <div class="section-card__title-row">
                <span class="skeleton" style="height:18px;width:35%;"></span>
                <span class="skeleton" style="height:20px;width:48px;border-radius:8px;"></span>
              </div>
              <div class="section-card__meta">
                <span class="skeleton" style="height:12px;width:70px;"></span>
                <span class="skeleton" style="height:12px;width:56px;"></span>
                <span class="skeleton" style="height:12px;width:50px;"></span>
              </div>
            </div>
            <div class="section-card__actions section-card__actions--skeleton">
              <span class="skeleton" style="width:40px;height:40px;border-radius:20px;"></span>
              <span class="skeleton" style="width:40px;height:40px;border-radius:20px;"></span>
              <span class="skeleton" style="width:40px;height:40px;border-radius:20px;"></span>
              <span class="skeleton" style="width:40px;height:40px;border-radius:20px;"></span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ======== 真实内容（fadeIn） ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <!-- 分区列表 -->
      <div v-if="sections.length" class="section-list">
        <div v-for="(sec, i) in sections" :key="sec.documentId" class="section-card">
          <div class="section-card__header">
            <div class="section-card__info">
              <div class="section-card__title-row">
                <span class="section-card__title">{{ sec.title || '(无标题)' }}</span>
                <span class="section-card__badge" :class="`section-card__badge--${sec.headingLevel}`">
                  {{ sec.headingLevel === 'section-header' ? '主标题' : '副标题' }}
                </span>
                <span v-if="sec.noJumplink" class="section-card__badge section-card__badge--nojumplink">
                  无跳转
                </span>
              </div>
              <div class="section-card__meta">
                <span v-if="getFeatureTitle(sec)" class="section-card__feature">
                  特色：{{ getFeatureTitle(sec) }}
                </span>
                <span class="section-card__count">{{ getArticleCount(sec) }} 篇文章</span>
                <span class="section-card__sort-order">排序：{{ sec.sortOrder ?? 0 }}</span>
              </div>
            </div>
            <div class="section-card__actions">
              <md-icon-button :disabled="i === 0" @click="onMoveSection(i, i - 1)">
                <span class="material-symbols-rounded">keyboard_arrow_up</span>
              </md-icon-button>
              <md-icon-button :disabled="i === sections.length - 1" @click="onMoveSection(i, i + 1)">
                <span class="material-symbols-rounded">keyboard_arrow_down</span>
              </md-icon-button>
              <md-icon-button @click="onEditSection(i)">
                <span class="material-symbols-rounded">edit</span>
              </md-icon-button>
              <md-icon-button @click="onRemoveSection(i)">
                <span class="material-symbols-rounded">delete</span>
              </md-icon-button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="empty-hint">暂无分区</div>
    </div>

    <!-- 编辑对话框 -->
    <md-dialog :open="showDialog" @close="showDialog = false" class="edit-dialog">
      <div slot="headline">{{ editingIndex >= 0 ? '编辑分区' : '新建分区' }}</div>
      <form slot="content" class="dialog-form" id="section-form" @submit.prevent>
        <md-outlined-text-field label="分区名称" id="sec-title" :value="form.title"></md-outlined-text-field>

        <md-outlined-select id="sec-headingLevel" label="标题级别" :value="form.headingLevel" menu-positioning="fixed">
          <md-select-option value="section-header" headline="主标题 (section-header)"></md-select-option>
          <md-select-option value="sub-heading" headline="副标题 (sub-heading)"></md-select-option>
        </md-outlined-select>

        <label class="switch-field">
          <md-switch :selected="form.noJumplink" @change="form.noJumplink = $event.target.selected"></md-switch>
          <span class="switch-field__label">无跳转链接 (noJumplink)</span>
        </label>

        <md-outlined-text-field label="排序序号" id="sec-sortOrder" :value="String(form.sortOrder ?? 0)" type="number"></md-outlined-text-field>

        <!-- 特色文章选择 -->
        <md-outlined-select id="sec-featureArticle" label="特色文章（Feature Article）" :value="form.featureArticleDocId" menu-positioning="fixed">
          <md-select-option value="" headline="— 无 —"></md-select-option>
          <md-select-option v-for="art in allArticles" :key="art.documentId" :value="art.documentId" :headline="art.title || '(无标题)'"></md-select-option>
        </md-outlined-select>

        <!-- 文章列表选择 -->
        <div class="articles-select">
          <label class="select-field__label">分区文章</label>
          <div class="articles-select__list">
            <label v-for="art in allArticles" :key="art.documentId" class="article-check">
              <md-checkbox
                :checked="form.selectedArticles.includes(art.documentId)"
                @change="onToggleArticle(art.documentId, $event.target.checked)"
              ></md-checkbox>
              <span class="article-check__label">{{ art.title || '(无标题)' }}</span>
            </label>
          </div>
        </div>
      </form>
      <div slot="actions">
        <md-text-button @click="showDialog = false">取消</md-text-button>
        <md-filled-button @click="onSaveSection" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</md-filled-button>
      </div>
    </md-dialog>

    <!-- 删除确认 -->
    <md-dialog :open="showDeleteConfirm" @close="showDeleteConfirm = false">
      <div slot="headline">确认删除</div>
      <div slot="content">确定删除分区「{{ deleteTarget?.title }}」？此操作仅删除分区配置，不会删除关联的文章。</div>
      <div slot="actions">
        <md-text-button @click="showDeleteConfirm = false">取消</md-text-button>
        <md-filled-button @click="confirmDeleteSection" :disabled="saving">删除</md-filled-button>
      </div>
    </md-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { cmList, cmCreate, cmUpdate, cmDelete } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import '@material/web/button/filled-button'
import '@material/web/button/filled-tonal-button'
import '@material/web/button/text-button'
import '@material/web/iconbutton/icon-button'
import '@material/web/dialog/dialog'
import '@material/web/textfield/outlined-text-field'
import '@material/web/select/outlined-select'
import '@material/web/select/select-option'
import '@material/web/checkbox/checkbox'
import '@material/web/switch/switch'
import '@material/web/progress/linear-progress'

const HS_UID = 'api::home-section.home-section'
const ART_UID = 'api::article.article'

const props = defineProps({ token: { type: String, required: true } })

// ===== 共享加载控制器 =====
const loader = useAdminLoader()

const sections = ref([])
const allArticles = ref([])
const saving = ref(false)
const showDialog = ref(false)
const showDeleteConfirm = ref(false)
const editingIndex = ref(-1)
const deleteTarget = ref(null)

const form = ref({
  title: '',
  headingLevel: 'sub-heading',
  noJumplink: false,
  sortOrder: 0,
  featureArticleDocId: '',
  selectedArticles: [],
})

// 操作提示
const operationMessage = ref('')
const operationError = ref(false)
let noticeTimer = null

function parseApiError(e) {
  const msg = e.message || ''
  try {
    const parsed = JSON.parse(msg)
    if (parsed.error?.status === 401 || parsed.error?.name === 'UnauthorizedError') {
      return '登录已过期，请重新登录'
    }
    if (parsed.error?.message) return parsed.error.message
  } catch { /* not JSON */ }
  if (msg.includes('401') || msg.includes('Unauthorized')) return '登录已过期，请重新登录'
  if (msg.includes('429') || msg.includes('Too Many')) return '请求过于频繁，请稍后重试'
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return '网络连接失败，请检查网络'
  if (msg.includes('timeout')) return '请求超时，请稍后重试'
  return '操作失败，请稍后重试'
}

function showNotice(msg, isError = false) {
  operationMessage.value = msg
  operationError.value = isError
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { operationMessage.value = '' }, 4000)
}

// ===== 辅助方法 =====

function getFeatureTitle(sec) {
  const fa = sec.featureArticle
  if (!fa) return ''
  if (typeof fa === 'string') {
    const art = allArticles.value.find(a => a.documentId === fa)
    return art?.title || fa
  }
  return fa.title || ''
}

function getArticleCount(sec) {
  const arts = sec.articles
  if (!arts) return 0
  if (Array.isArray(arts)) return arts.length
  return 0
}

// ===== 数据加载（带冷启动重试） =====

const HS_PARAMS = { pageSize: 100, sort: ['sortOrder:asc'] }
const ART_PARAMS = { pageSize: 100, sort: ['sortOrder:asc', 'createdAt:desc'] }

function loadAll() {
  // Sections 带进度条和重试
  loader.loadWithRetry(
    props.token, HS_UID, HS_PARAMS,
    (results) => { sections.value = results }
  )
  // Articles 静默加载（不驱动进度条，但也是初次加载需要的）
  loadAllArticles()
}

async function loadAllArticles() {
  try {
    const { results } = await cmList(props.token, ART_UID, ART_PARAMS)
    allArticles.value = results
  } catch (e) {
    console.warn('loadAllArticles failed:', e)
    // 如果 articles 加载失败，重试
    let attempt = 0
    while (attempt < 5) {
      attempt++
      const delay = Math.min(3000 * Math.pow(2, attempt - 1), 30000)
      await new Promise(resolve => setTimeout(resolve, delay))
      try {
        const { results } = await cmList(props.token, ART_UID, ART_PARAMS)
        allArticles.value = results
        return
      } catch { /* 继续 */ }
    }
  }
}

async function reloadSections() {
  await loader.silentReload(props.token, HS_UID, HS_PARAMS, (results) => {
    sections.value = results
  })
}

onMounted(loadAll)

// ===== 分区 CRUD =====

function onCreateSection() {
  editingIndex.value = -1
  form.value = {
    title: '',
    headingLevel: 'sub-heading',
    noJumplink: false,
    sortOrder: sections.value.length,
    featureArticleDocId: '',
    selectedArticles: [],
  }
  showDialog.value = true
}

function onEditSection(i) {
  const sec = sections.value[i]
  editingIndex.value = i

  let featureDocId = ''
  if (sec.featureArticle) {
    featureDocId = typeof sec.featureArticle === 'string'
      ? sec.featureArticle
      : sec.featureArticle.documentId || ''
  }

  const selectedArticles = []
  if (Array.isArray(sec.articles)) {
    for (const art of sec.articles) {
      const docId = typeof art === 'string' ? art : art.documentId
      if (docId) selectedArticles.push(docId)
    }
  }

  form.value = {
    title: sec.title || '',
    headingLevel: sec.headingLevel || 'sub-heading',
    noJumplink: sec.noJumplink || false,
    sortOrder: sec.sortOrder ?? 0,
    featureArticleDocId: featureDocId,
    selectedArticles,
  }
  showDialog.value = true
}

async function onSaveSection() {
  const title = document.getElementById('sec-title')?.value?.trim() || ''
  const headingLevel = document.getElementById('sec-headingLevel')?.value || 'sub-heading'
  const sortOrder = parseInt(document.getElementById('sec-sortOrder')?.value) || 0
  const featureArticleDocId = document.getElementById('sec-featureArticle')?.value || ''

  const { noJumplink, selectedArticles } = form.value

  if (!title) {
    showNotice('分区名称不能为空', true)
    return
  }

  const data = { title, headingLevel, noJumplink, sortOrder }

  if (featureArticleDocId) {
    data.featureArticle = { connect: [featureArticleDocId] }
  } else {
    if (editingIndex.value >= 0) {
      const sec = sections.value[editingIndex.value]
      const oldFeature = sec.featureArticle
      if (oldFeature) {
        const oldDocId = typeof oldFeature === 'string' ? oldFeature : oldFeature.documentId
        if (oldDocId) {
          data.featureArticle = { disconnect: [{ documentId: oldDocId }] }
        }
      }
    }
  }

  if (editingIndex.value >= 0) {
    const sec = sections.value[editingIndex.value]
    const oldDocIds = new Set()
    if (Array.isArray(sec.articles)) {
      for (const art of sec.articles) {
        const docId = typeof art === 'string' ? art : art.documentId
        if (docId) oldDocIds.add(docId)
      }
    }
    const newDocIds = new Set(selectedArticles)
    const connect = selectedArticles.filter(id => !oldDocIds.has(id))
    const disconnect = [...oldDocIds].filter(id => !newDocIds.has(id))

    if (connect.length > 0 || disconnect.length > 0) {
      data.articles = {}
      if (connect.length > 0) data.articles.connect = connect
      if (disconnect.length > 0) data.articles.disconnect = disconnect.map(id => ({ documentId: id }))
    }
  } else {
    if (selectedArticles.length > 0) {
      data.articles = { connect: selectedArticles }
    }
  }

  saving.value = true
  try {
    if (editingIndex.value >= 0) {
      const docId = sections.value[editingIndex.value].documentId
      await cmUpdate(props.token, HS_UID, docId, data)
      showNotice('分区已更新')
    } else {
      await cmCreate(props.token, HS_UID, data)
      showNotice('分区已创建')
    }
    showDialog.value = false
    await reloadSections()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

function onRemoveSection(i) {
  deleteTarget.value = sections.value[i]
  showDeleteConfirm.value = true
}

async function confirmDeleteSection() {
  if (!deleteTarget.value) return
  saving.value = true
  try {
    await cmDelete(props.token, HS_UID, deleteTarget.value.documentId)
    showDeleteConfirm.value = false
    deleteTarget.value = null
    showNotice('分区已删除')
    await reloadSections()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== 分区排序 =====

async function onMoveSection(from, to) {
  const moved = sections.value.splice(from, 1)[0]
  sections.value.splice(to, 0, moved)

  try {
    for (let idx = 0; idx < sections.value.length; idx++) {
      const sec = sections.value[idx]
      if (sec.documentId) {
        await cmUpdate(props.token, HS_UID, sec.documentId, { sortOrder: idx })
      }
    }
    showNotice('排序已更新')
  } catch (e) {
    showNotice(parseApiError(e), true)
    await reloadSections()
  }
}

// ===== 文章选择 =====

function onToggleArticle(docId, checked) {
  if (checked) {
    if (!form.value.selectedArticles.includes(docId)) {
      form.value.selectedArticles.push(docId)
    }
  } else {
    form.value.selectedArticles = form.value.selectedArticles.filter(id => id !== docId)
  }
}
</script>

<style scoped>
.card-style-manager {
  padding: 24px;
  min-height: 100%;
}

/* ======== 骨架屏容器 ======== */
.skeleton-container {
  max-height: 100vh;
  overflow: hidden;
}

/* ======== 缓冲进度条 ======== */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #6366F1);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, #E5E7EB);
  transition: opacity 400ms ease-out;
}

.loading-progress--fading {
  opacity: 0;
}

@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.section-title h2 {
  font-family: var(--md-sys-typescale-headline-m-font-family);
  font-size: var(--md-sys-typescale-headline-m-font-size);
  font-weight: var(--md-sys-typescale-headline-m-font-weight);
  letter-spacing: var(--md-sys-typescale-headline-m-letter-spacing);
  line-height: var(--md-sys-typescale-headline-m-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-headline-m-font-variation-GRAD), "opsz" var(--md-sys-typescale-headline-m-font-variation-opsz);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
}

.section-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
  border-radius: 16px;
  background: var(--md-sys-color-surface-container-low, #f8f1f6);
}

.section-card--skeleton {
  border-color: transparent;
}

.section-card__header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.section-card__info {
  flex: 1;
  min-width: 0;
}

.section-card__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.section-card__title {
  font-family: var(--md-sys-typescale-title-m-font-family);
  font-size: var(--md-sys-typescale-title-m-font-size);
  font-weight: var(--md-sys-typescale-title-m-font-weight);
  letter-spacing: var(--md-sys-typescale-title-m-letter-spacing);
  line-height: var(--md-sys-typescale-title-m-line-height);
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.section-card__badge {
  font-family: var(--md-sys-typescale-label-s-font-family);
  font-size: var(--md-sys-typescale-label-s-font-size);
  font-weight: var(--md-sys-typescale-label-s-font-weight);
  letter-spacing: var(--md-sys-typescale-label-s-letter-spacing);
  padding: 2px 8px;
  border-radius: 8px;
  white-space: nowrap;
}

.section-card__badge--section-header {
  background: var(--md-sys-color-primary-container, #e8def8);
  color: var(--md-sys-color-on-primary-container, #1d192b);
}

.section-card__badge--sub-heading {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

.section-card__badge--nojumplink {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

.section-card__meta {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.section-card__feature,
.section-card__count,
.section-card__sort-order {
  font-family: var(--md-sys-typescale-label-m-font-family);
  font-size: var(--md-sys-typescale-label-m-font-size);
  font-weight: var(--md-sys-typescale-label-m-font-weight);
  letter-spacing: var(--md-sys-typescale-label-m-letter-spacing);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.section-card__actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}

.section-card__actions--skeleton {
  display: flex;
  gap: 2px;
}

.empty-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-family: var(--md-sys-typescale-body-m-font-family);
  font-size: var(--md-sys-typescale-body-m-font-size);
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 400px;
  max-width: 560px;
}

.select-field__label {
  font-size: var(--md-sys-typescale-label-small-font-size, 11px);
  font-weight: var(--md-sys-typescale-label-small-font-weight, 500);
  letter-spacing: var(--md-sys-typescale-label-small-letter-spacing, 0.5px);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.switch-field {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.switch-field__label {
  font-family: var(--md-sys-typescale-body-m-font-family);
  font-size: var(--md-sys-typescale-body-m-font-size);
  font-weight: var(--md-sys-typescale-body-m-font-weight);
  letter-spacing: var(--md-sys-typescale-body-m-letter-spacing);
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.articles-select {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.articles-select__list {
  max-height: 240px;
  overflow-y: auto;
  border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
  border-radius: 12px;
  padding: 8px;
}

.article-check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}

.article-check:hover {
  background: var(--md-sys-color-surface-container, #ece7e9);
}

.article-check md-checkbox {
  flex-shrink: 0;
}

.article-check__label {
  font-size: var(--md-sys-typescale-body-medium-font-size, 14px);
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

/* 操作提示 */
.operation-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 10px;
  background: #ECFDF5;
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 10000;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  animation: noticeSlideIn 300ms cubic-bezier(0.2, 0, 0, 1);
}

.operation-notice--error {
  background: #FEF2F2;
}

.operation-notice__icon {
  font-size: 18px;
  color: #065F46;
}

.operation-notice--error .operation-notice__icon {
  color: #DC2626;
}

.operation-notice__text {
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  color: #065F46;
}

.operation-notice--error .operation-notice__text {
  color: #991B1B;
}

/* ======== fadeIn 动画 ======== */
/* 仅用纯 opacity，不用 translateY 避免布局抖动 */
.content-fadein {
  animation: admin-fadein 200ms linear 200ms both;
}

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
}
</style>
