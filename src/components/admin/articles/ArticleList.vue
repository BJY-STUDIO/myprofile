<template>
  <div class="am-list-wrapper">
    <!-- 顶部栏（共享组件） -->
    <AdminTopbar @new-article="$emit('create')" @search="focusArticleSearch" />

    <!-- 两栏布局：子导航 + 主内容 -->
    <div class="am-layout">
      <!-- ======== 二级子导航面板 ======== -->
      <aside class="am-subnav">
        <!-- Articles 分组 -->
        <div class="am-subnav__group">
          <div class="am-subnav__group-header">
            <span class="am-subnav__group-title">文章</span>
            <span class="material-symbols-rounded am-subnav__group-icon">edit_note</span>
          </div>
          <button
            v-for="item in subnavArticles"
            :key="item.value"
            class="am-subnav__item"
            :class="{ 'am-subnav__item--active': activeSubnav === item.value }"
            @click="activeSubnav = item.value; publishedFilter = item.filter; categoryFilter = ''; currentPage = 1"
          >
            <span class="am-subnav__item-label">{{ item.label }}</span>
            <span class="am-subnav__item-count">{{ item.count }}</span>
          </button>
        </div>

        <!-- Categories 分组 -->
        <div class="am-subnav__divider"></div>
        <div class="am-subnav__group">
          <div class="am-subnav__group-header">
            <span class="am-subnav__group-title am-subnav__group-title--small">分类</span>
            <button class="am-subnav__group-edit" aria-label="编辑分类颜色" @click="openTagColorDialog">
              <span class="material-symbols-rounded">edit</span>
            </button>
          </div>
          <button
            v-for="item in visibleCategories"
            :key="item.value"
            class="am-subnav__item"
            :class="{ 'am-subnav__item--active': categoryFilter.toLowerCase() === item.value }"
            @click="categoryFilter === item.label ? (categoryFilter = '') : (categoryFilter = item.label); activeSubnav = 'category-' + item.value; publishedFilter = 'all'; currentPage = 1"
          >
            <span class="am-subnav__cat-dot" :style="{ background: item.color }"></span>
            <span class="am-subnav__item-label">{{ item.label }}</span>
            <span class="am-subnav__item-count">{{ item.count }}</span>
          </button>
          <button
            v-if="subnavCategories.length > 5"
            class="am-subnav__expand"
            @click="categoryLimit = categoryLimit === 5 ? subnavCategories.length : 5"
          >
            <span class="am-subnav__expand-dots">{{ categoryLimit === 5 ? '•••' : '收起' }}</span>
          </button>
        </div>
      </aside>

      <!-- ======== 主内容区 ======== -->
      <div class="am-main">
        <!-- 页面标题 -->
        <div class="am-page-header">
          <h1 class="am-page-header__title">{{ pageTitle }}</h1>
          <p class="am-page-header__subtitle">共 {{ filteredArticles.length }} 篇文章</p>
        </div>

        <!-- 筛选栏 -->
        <div class="am-filter-bar">
          <div class="am-filter-bar__search">
            <span class="material-symbols-rounded">search</span>
            <input ref="searchInputRef" v-model="searchQuery" type="search" aria-label="搜索文章" placeholder="搜索文章…" class="am-filter-bar__search-input" />
          </div>
          <button class="am-sort-btn" @click="toggleSort">
            <span class="material-symbols-rounded">{{ sortAsc ? 'arrow_upward' : 'arrow_downward' }}</span>
            <span>发布日期排序</span>
          </button>
        </div>

        <!-- 文章列表表格 -->
        <div v-if="filteredArticles.length" class="am-table">
          <!-- 文章行 -->
          <div
            v-for="art in paginatedArticles"
            :key="art.documentId"
            class="am-article-row"
            :class="{ 'am-article-row--selected': selectedIds.has(art.documentId) }"
            @click="onRowClick(art)"
          >
            <label class="am-checkbox" @click.stop>
              <input type="checkbox" :checked="selectedIds.has(art.documentId)" :aria-label="'选择文章：' + (art.title || '无标题')" @change="toggleSelect(art.documentId)" />
              <span class="am-checkbox__box"></span>
            </label>
            <div class="am-article-row__col-article">
              <div class="am-article-row__thumb" :class="isArticlePublished(art) ? 'am-article-row__thumb--published' : 'am-article-row__thumb--draft'">
                <span class="material-symbols-rounded">{{ isArticlePublished(art) ? 'article' : 'edit_note' }}</span>
              </div>
              <div class="am-article-row__info">
                <span class="am-article-row__title">{{ art.title || '(无标题)' }}</span>
                <span class="am-article-row__desc">{{ art.description || '暂无描述' }}</span>
              </div>
            </div>
            <span class="am-article-row__col-status">
              <span class="am-status-tag" :class="isArticlePublished(art) ? 'am-status-tag--published' : 'am-status-tag--draft'">
                {{ isArticlePublished(art) ? '已发布' : '草稿' }}
              </span>
            </span>
            <span class="am-article-row__col-date">{{ formatDate(art.date || art.createdAt) }}</span>
            <span class="am-article-row__col-readtime">{{ getReadTime(art.content) }}</span>
            <span class="am-article-row__col-tags">
              <AdminTag
                v-for="(tag, ti) in getVisibleTags(art.tags)"
                :key="ti"
                :label="tag"
              />
              <span v-if="getTagOverflowCount(art.tags) > 0" class="am-tag-overflow">+{{ getTagOverflowCount(art.tags) }}</span>
              <span v-else-if="art.tags && art.tags.length === 0" class="am-article-row__col-tags-placeholder">—</span>
            </span>
            <button class="am-article-row__menu" @click.stop="onRowClick(art)" :aria-label="'编辑文章：' + (art.title || '无标题')" title="编辑文章">
              <span class="material-symbols-rounded">edit</span>
            </button>
          </div>
        </div>

        <!-- 底部批量操作栏 + 分页（独立容器，位于表格外部） -->
        <div v-if="filteredArticles.length" class="am-bottom-bar">
          <div class="am-bottom-bar__left">
            <label class="am-checkbox">
              <input type="checkbox" :checked="allSelected" aria-label="选择本页文章" @change="toggleSelectAll($event)" />
              <span class="am-checkbox__box"></span>
            </label>
            <span class="am-bottom-bar__count">已选 {{ selectedIds.size }} 项</span>
            <div class="am-bottom-bar__actions">
              <template v-if="publishedFilter === 'trash'">
                <button class="am-bottom-bar__btn" :disabled="bulkBusy || selectedIds.size === 0" @click="bulkRestore">
                  <span class="material-symbols-rounded">restore_from_trash</span>
                  恢复
                </button>
                <button class="am-bottom-bar__btn am-bottom-bar__btn--danger" :disabled="bulkBusy || selectedIds.size === 0" @click="bulkDelete">
                  <span class="material-symbols-rounded">delete_forever</span>
                  彻底删除
                </button>
              </template>
              <template v-else>
                <button class="am-bottom-bar__btn" :disabled="bulkBusy || selectedIds.size === 0" @click="bulkPublish">
                  <span class="material-symbols-rounded">publish</span>
                  {{ bulkBusy ? '发布中…' : '发布' }}
                </button>
                <button class="am-bottom-bar__btn" :disabled="bulkBusy || selectedIds.size === 0" @click="selectedIds.clear()">取消选择</button>
                <button class="am-bottom-bar__btn am-bottom-bar__btn--danger" :disabled="bulkBusy || selectedIds.size === 0" @click="bulkDelete">
                  <span class="material-symbols-rounded">delete</span>
                  移至回收站
                </button>
              </template>
            </div>
          </div>
          <div class="am-pagination">
            <button class="am-pagination__btn" :disabled="currentPage <= 1" aria-label="上一页" @click="currentPage--">
              <span class="material-symbols-rounded">chevron_left</span>
            </button>
            <button
              v-for="p in pageNumbers"
              :key="p"
              class="am-pagination__page"
              :class="{ 'am-pagination__page--active': p === currentPage }"
              @click="currentPage = p"
            >{{ p }}</button>
            <button class="am-pagination__btn" :disabled="currentPage >= totalPages" aria-label="下一页" @click="currentPage++">
              <span class="material-symbols-rounded">chevron_right</span>
            </button>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-else class="am-empty">
          <span class="material-symbols-rounded am-empty__icon">article</span>
          <p class="am-empty__title">{{ emptyTitle }}</p>
          <p class="am-empty__desc">{{ emptyDescription }}</p>
        </div>
      </div>
    </div>

    <!-- Tag 颜色编辑对话框 -->
    <div v-if="showTagColorDialog" class="am-native-dialog-overlay" @click.self="closeTagColorDialog">
      <div ref="tagColorDialogRef" class="am-native-dialog am-native-dialog--wide" role="dialog" aria-modal="true" aria-labelledby="tag-color-dialog-title" tabindex="-1">
        <div id="tag-color-dialog-title" class="am-native-dialog__headline">编辑分类颜色</div>
        <div class="am-native-dialog__content">
          <div class="am-tag-color-list">
            <div
              v-for="cat in subnavCategories"
              :key="cat.value"
              class="am-tag-color-row"
            >
              <span class="am-subnav__cat-dot" :style="{ background: PRESET_COLORS[customTagColors[cat.value] !== undefined ? customTagColors[cat.value] : getTagColorIndex(cat.label)].color }"></span>
              <span class="am-tag-color-label">{{ cat.label }}</span>
              <div class="am-tag-color-options">
                <button
                  v-for="(preset, pi) in PRESET_COLORS"
                  :key="pi"
                  type="button"
                  class="tag-color-dot-btn"
                  :class="{ 'tag-color-dot-btn--active': (customTagColors[cat.value] !== undefined ? customTagColors[cat.value] : getTagColorIndex(cat.label)) === pi }"
                  :style="{ background: preset.color }"
                  @click="customTagColors[cat.value] = pi; saveCustomTagColors()"
                  :aria-label="cat.label + ' 颜色 ' + (pi + 1)"
                  :aria-pressed="(customTagColors[cat.value] !== undefined ? customTagColors[cat.value] : getTagColorIndex(cat.label)) === pi"
                ></button>
              </div>
            </div>
          </div>
        </div>
        <div class="am-native-dialog__actions">
          <button type="button" class="am-native-dialog__btn" data-dialog-initial-focus @click="closeTagColorDialog">完成</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cmPublish } from '@/services/articleService'
import { useAdminToast } from '@/composables/useAdminToast'
import { useArticleTrash } from '@/composables/useArticleTrash'
import { useDialogFocus } from '@/composables/useDialogFocus'
import AdminTopbar from '../AdminTopbar.vue'
import AdminTag from '../AdminTag.vue'

const props = defineProps({
  articles: { type: Array, default: () => [] },
  token: { type: String, required: true },
  reload: { type: Function, required: true },
})
const emit = defineEmits(['create', 'edit', 'bulk-delete-forever'])
const route = useRoute()
const router = useRouter()

const searchInputRef = ref(null)
const showTagColorDialog = ref(false)
const tagColorDialogRef = ref(null)

function openTagColorDialog() {
  showTagColorDialog.value = true
}

function closeTagColorDialog() {
  showTagColorDialog.value = false
}

useDialogFocus(showTagColorDialog, tagColorDialogRef, closeTagColorDialog)

async function focusArticleSearch() {
  await nextTick()
  const input = searchInputRef.value
  if (!input) return
  input.focus({ preventScroll: true })
  input.select()
  if (route.query.focusSearch === '1') {
    const query = { ...route.query }
    delete query.focusSearch
    await router.replace({ path: route.path, query })
  }
}

watch(() => route.query.focusSearch, focus => {
  if (focus === '1') focusArticleSearch()
}, { immediate: true })

// 双向绑定：父级通过 v-model:published-filter 注入/同步筛选状态（含 Dashboard 路由跳转）
const publishedFilter = defineModel('publishedFilter', { default: 'all' })

const UID = 'api::article.article'

const { trashedArticlesOf, moveToTrash, restoreFromTrash, removeFromTrash } = useArticleTrash()
const { showToast } = useAdminToast()

// ===== 列表视图状态 =====
const searchQuery = ref('')
const sortAsc = ref(true)
const categoryFilter = ref('')
const currentPage = ref(1)
const pageSize = 7
const selectedIds = ref(new Set())
const bulkBusy = ref(false)

// ===== 二级子导航状态 =====
const activeSubnav = ref('all')

// ===== Categories 折叠状态 =====
const categoryLimit = ref(5)

const visibleCategories = computed(() => {
  return subnavCategories.value.slice(0, categoryLimit.value)
})

// ===== 回收站视图 =====
const trashedArticles = computed(() => trashedArticlesOf(props.articles))

// ===== tag→分类颜色映射 =====
const PRESET_COLORS = [
  { color: '#3b82f6', bg: '#EFF8FF', text: '#3b82f6', darkBg: '#1e3a5f', darkText: '#60a5fa' },
  { color: '#4f46e5', bg: '#F5F3FF', text: '#4f46e5', darkBg: '#48484a', darkText: '#C7C7CC' },
  { color: 'var(--md-sys-color-tertiary, #7d5260)', bg: '#ECFDF3', text: 'var(--md-sys-color-tertiary, #7d5260)', darkBg: '#06381f', darkText: '#34d399' },
  { color: '#8b5cf6', bg: '#F5F3FF', text: '#8b5cf6', darkBg: '#48484a', darkText: '#AEAEB2' },
  { color: '#f59e0b', bg: '#FFF6ED', text: '#f59e0b', darkBg: '#3a2200', darkText: '#fbbf24' },
  { color: 'var(--md-sys-color-error, #b3261e)', bg: '#FEF2F2', text: 'var(--md-sys-color-error, #b3261e)', darkBg: '#450a0a', darkText: '#fca5a5' },
  { color: '#06b6d4', bg: '#ECFEFF', text: '#06b6d4', darkBg: '#083344', darkText: '#67e8f9' },
  { color: '#ec4899', bg: '#FDF2F8', text: '#ec4899', darkBg: '#500724', darkText: '#f9a8d4' },
]

const customTagColors = ref({})
try {
  const stored = localStorage.getItem('admin-tag-colors')
  if (stored) customTagColors.value = JSON.parse(stored)
} catch {}

function saveCustomTagColors() {
  localStorage.setItem('admin-tag-colors', JSON.stringify(customTagColors.value))
  window.dispatchEvent(new CustomEvent('admin-tag-colors-changed'))
}

function getTagColorSet(tagLabel) {
  const key = tagLabel.toLowerCase()
  if (customTagColors.value[key] !== undefined) return PRESET_COLORS[customTagColors.value[key]]
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash)
  return PRESET_COLORS[Math.abs(hash) % PRESET_COLORS.length]
}

function getTagColorIndex(tagLabel) {
  const key = tagLabel.toLowerCase()
  if (customTagColors.value[key] !== undefined) return customTagColors.value[key]
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash)
  return Math.abs(hash) % PRESET_COLORS.length
}

function showNotice(msg, isError = false) {
  showToast(msg, isError ? 'error' : 'success')
}

// ===== 筛选 =====
const activeArticles = computed(() => {
  const trashed = new Set(trashedArticles.value.map(a => a.documentId))
  return props.articles.filter(a => !trashed.has(a.documentId))
})

const filteredArticles = computed(() => {
  let result = publishedFilter.value === 'trash'
    ? [...trashedArticles.value]
    : [...activeArticles.value]
  if (publishedFilter.value === 'published') result = result.filter(a => a.status === 'published')
  if (publishedFilter.value === 'draft') result = result.filter(a => a.status !== 'published')
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(a =>
      (a.title || '').toLowerCase().includes(q) ||
      (a.description || '').toLowerCase().includes(q)
    )
  }
  if (categoryFilter.value) {
    const cat = categoryFilter.value.toLowerCase()
    result = result.filter(a => {
      const tags = Array.isArray(a.tags) ? a.tags : []
      return tags.some(t => (t || '').toLowerCase() === cat)
    })
  }
  result = [...result].sort((a, b) => {
    const da = new Date(a.date || a.publishedAt || a.createdAt || 0).getTime()
    const db = new Date(b.date || b.publishedAt || b.createdAt || 0).getTime()
    return sortAsc.value ? da - db : db - da
  })
  return result
})

const publishedCount = computed(() => activeArticles.value.filter(a => a.status === 'published').length)
const draftCount = computed(() => activeArticles.value.filter(a => a.status !== 'published').length)

function isArticlePublished(art) {
  return art && art.status === 'published'
}

function findOriginalIndex(art) {
  return props.articles.findIndex(a => a.documentId === art.documentId)
}

function onRowClick(art) {
  const idx = findOriginalIndex(art)
  if (idx >= 0) emit('edit', idx)
}

// ===== 二级子导航数据 =====
const subnavArticles = computed(() => [
  { label: '全部文章', value: 'all', count: activeArticles.value.length, filter: 'all' },
  { label: '草稿', value: 'drafts', count: draftCount.value, filter: 'draft' },
  { label: '已发布', value: 'published', count: publishedCount.value, filter: 'published' },
  { label: '回收站', value: 'trash', count: trashedArticles.value.length, filter: 'trash' },
])

// 外部筛选（如 Dashboard 统计卡）与侧栏标题、选中态保持同步。
watch(publishedFilter, (filter) => {
  activeSubnav.value = subnavArticles.value.find(item => item.filter === filter)?.value || 'all'
}, { immediate: true })

const subnavCategories = computed(() => {
  const tagMap = {}
  activeArticles.value.forEach(a => {
    const tags = Array.isArray(a.tags) ? a.tags : []
    tags.forEach(t => {
      const display = t.trim()
      if (!display) return
      const key = display.toLowerCase()
      if (!tagMap[key]) tagMap[key] = { label: display, value: key, count: 0, color: getTagColorSet(display).color }
      tagMap[key].count++
    })
  })
  return Object.values(tagMap).sort((a, b) => b.count - a.count)
})

// ===== 分页 =====
// 页面标题跟随当前筛选（分类筛选时显示分类名）
const pageTitle = computed(() => {
  if (categoryFilter.value) return categoryFilter.value
  const current = subnavArticles.value.find(i => i.value === activeSubnav.value)
  return current ? current.label : '全部文章'
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredArticles.value.length / pageSize)))
const paginatedArticles = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredArticles.value.slice(start, start + pageSize)
})
const pageNumbers = computed(() => {
  const pages = []
  for (let i = 1; i <= totalPages.value; i++) pages.push(i)
  return pages
})

watch([searchQuery, categoryFilter, publishedFilter], () => {
  currentPage.value = 1
  selectedIds.value = new Set()
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

watch(filteredArticles, (visibleArticles) => {
  const visibleIds = new Set(visibleArticles.map(a => a.documentId))
  selectedIds.value = new Set([...selectedIds.value].filter(id => visibleIds.has(id)))
})

const emptyTitle = computed(() => {
  if (publishedFilter.value === 'trash') return '回收站为空'
  if (searchQuery.value || categoryFilter.value) return '没有匹配的文章'
  return '暂无文章'
})

const emptyDescription = computed(() => {
  if (publishedFilter.value === 'trash') return '移至回收站的文章会显示在这里'
  if (searchQuery.value || categoryFilter.value) return '请调整搜索词或筛选条件'
  return '点击右上角「新建文章」创建第一篇文章'
})

// ===== 选择 =====
const allSelected = computed(() => {
  if (!paginatedArticles.value.length) return false
  return paginatedArticles.value.every(a => selectedIds.value.has(a.documentId))
})

function toggleSelectAll(event) {
  const checked = event.target.checked
  if (checked) {
    paginatedArticles.value.forEach(a => selectedIds.value.add(a.documentId))
  } else {
    paginatedArticles.value.forEach(a => selectedIds.value.delete(a.documentId))
  }
  selectedIds.value = new Set(selectedIds.value)
}

function toggleSelect(documentId) {
  if (selectedIds.value.has(documentId)) {
    selectedIds.value.delete(documentId)
  } else {
    selectedIds.value.add(documentId)
  }
  selectedIds.value = new Set(selectedIds.value)
}

// ===== 恢复（从回收站恢复到主列表） =====
function restoreArticle(art) {
  restoreFromTrash(art.documentId)
  selectedIds.value = new Set([...selectedIds.value].filter(id => id !== art.documentId))
  showNotice('文章已从回收站恢复')
}

async function bulkRestore() {
  const trashIds = new Set(trashedArticles.value.map(a => a.documentId))
  const ids = [...selectedIds.value].filter(id => trashIds.has(id))
  for (const id of ids) {
    restoreFromTrash(id)
  }
  selectedIds.value = new Set()
  showNotice(`已恢复 ${ids.length} 篇文章`)
}

// ===== 批量操作 =====
async function bulkPublish() {
  const visibleIds = new Set(filteredArticles.value.map(a => a.documentId))
  const ids = [...selectedIds.value].filter(id => visibleIds.has(id))
  const failedIds = []
  let publishedCount = 0
  let refreshFailed = false
  bulkBusy.value = true
  try {
    for (const id of ids) {
      const art = props.articles.find(a => a.documentId === id)
      if (!art || isArticlePublished(art)) continue
      try {
        await cmPublish(props.token, UID, id)
        publishedCount++
      } catch {
        failedIds.push(id)
      }
    }
    try {
      await props.reload()
    } catch {
      refreshFailed = true
    }
    selectedIds.value = new Set(failedIds)
    const failureCount = failedIds.length
    if (failureCount || refreshFailed) {
      const details = [
        publishedCount ? `已发布 ${publishedCount} 篇` : '',
        failureCount ? `${failureCount} 篇发布失败，可重试` : '',
        refreshFailed ? '列表刷新失败，请重试' : '',
      ].filter(Boolean)
      showNotice(details.join('；'), true)
    } else {
      showNotice(`已批量发布 ${publishedCount} 篇文章`)
    }
  } finally {
    bulkBusy.value = false
  }
}

async function bulkDelete() {
  if (publishedFilter.value === 'trash') {
    const trashIds = new Set(trashedArticles.value.map(a => a.documentId))
    const ids = [...selectedIds.value].filter(id => trashIds.has(id))
    if (ids.length) emit('bulk-delete-forever', ids)
    return
  }
  const ids = [...selectedIds.value]
  for (const id of ids) {
    moveToTrash(id)
  }
  showNotice(`已将 ${ids.length} 篇文章移入回收站`)
  selectedIds.value = new Set()
}

function toggleSort() {
  sortAsc.value = !sortAsc.value
}

// ===== 辅助函数 =====
function formatDate(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

// ===== tags 列溢出计算 =====
const tagsColWidth = ref(180)
let tagsResizeObserver = null

function measureTagsColWidth() {
  const el = document.querySelector('.am-article-row__col-tags')
  if (el) {
    tagsColWidth.value = el.clientWidth
  }
}

function estimateTagWidth(tag) {
  const hasCJK = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/.test(tag)
  const charWidth = hasCJK ? 12 : 6.8
  return 24 + tag.length * charWidth
}

const TAG_GAP = 6
function estimateBadgeWidth(count) {
  return 16 + String(count).length * 7
}

function calcVisibleTags(tags) {
  if (!tags || !tags.length) return { visible: [], overflow: 0 }
  const available = tagsColWidth.value
  const widths = tags.map(t => estimateTagWidth(t))
  const totalWidth = widths.reduce((s, w) => s + w, 0) + (tags.length - 1) * TAG_GAP

  if (totalWidth <= available) {
    return { visible: tags, overflow: 0 }
  }

  let count = tags.length
  while (count > 1) {
    count--
    const tagsWidth = widths.slice(0, count).reduce((s, w) => s + w, 0) + (count - 1) * TAG_GAP
    const badgeWidth = estimateBadgeWidth(tags.length - count)
    if (tagsWidth + TAG_GAP + badgeWidth <= available) {
      return { visible: tags.slice(0, count), overflow: tags.length - count }
    }
  }
  const oneTagWidth = widths[0] + estimateBadgeWidth(tags.length - 1) + TAG_GAP
  if (oneTagWidth <= available && tags.length > 1) {
    return { visible: [tags[0]], overflow: tags.length - 1 }
  }
  return { visible: [tags[0]], overflow: tags.length - 1 }
}

function getVisibleTags(tags) {
  return calcVisibleTags(tags).visible
}

function getTagOverflowCount(tags) {
  return calcVisibleTags(tags).overflow
}

function getReadTime(content) {
  if (!content) return '1 分钟阅读'
  const cjk = (content.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length
  const enWords = content.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.ceil((cjk + enWords) / 250))
  return `${minutes} 分钟阅读`
}

// ===== tags 列宽度测量 =====
onMounted(() => {
  nextTick(() => {
    measureTagsColWidth()
    const tagsCol = document.querySelector('.am-article-row__col-tags')
    if (tagsCol) {
      tagsResizeObserver = new ResizeObserver(() => measureTagsColWidth())
      tagsResizeObserver.observe(tagsCol)
    }
  })
})

onBeforeUnmount(() => {
  if (tagsResizeObserver) {
    tagsResizeObserver.disconnect()
    tagsResizeObserver = null
  }
})
</script>
