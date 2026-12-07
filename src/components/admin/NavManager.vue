<template>
  <div class="nav-manager">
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
      <div class="nm-body">
        <div class="nm-list-panel">
          <div class="skeleton skeleton--title" style="width:45%;height:28px;"></div>
          <div class="skeleton skeleton--subtitle" style="width:70%;height:16px;margin-top:8px;"></div>
          <div class="skeleton" style="height:36px;width:100%;margin-top:20px;border-radius:8px;"></div>
          <div style="display:flex;gap:12px;margin-top:16px;">
            <span class="skeleton" style="height:36px;width:160px;border-radius:8px;"></span>
            <span class="skeleton" style="height:36px;width:140px;border-radius:8px;"></span>
            <span class="skeleton" style="height:36px;width:120px;border-radius:8px;"></span>
          </div>
          <div class="skeleton-list" style="margin-top:16px;">
            <div v-for="n in 5" :key="'sk-' + n" class="skeleton skeleton--list-item"></div>
          </div>
        </div>
        <div class="nm-edit-panel nm-edit-panel--skeleton">
          <div style="display:flex;flex-direction:column;gap:20px;">
            <span class="skeleton" style="height:24px;width:40%;border-radius:6px;"></span>
            <span class="skeleton" style="height:36px;width:100%;border-radius:8px;"></span>
            <span class="skeleton" style="height:36px;width:100%;border-radius:8px;"></span>
            <span class="skeleton" style="height:36px;width:100%;border-radius:8px;"></span>
            <span class="skeleton" style="height:36px;width:100%;border-radius:8px;"></span>
          </div>
        </div>
      </div>
    </div>

    <!-- ======== 加载失败 ======== -->
    <div v-else-if="loader.loadError.value" class="nm-load-error" role="alert">
      <span class="material-symbols-rounded">cloud_off</span>
      <h2>导航加载失败</h2>
      <p>{{ parseApiError(loader.loadError.value) }}，请重试。</p>
      <button type="button" class="nm-btn nm-btn--primary" @click="loadNavData">
        <span class="material-symbols-rounded">refresh</span>
        重新加载
      </button>
    </div>

    <!-- ======== 真实内容（fadeIn） ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <!-- 操作提示已统一为全局 AdminSnackbar -->

      <!-- 页面标题区（独立于卡片） -->
      <div class="nm-section-header">
        <div class="nm-section-header__row">
          <div>
            <h2>导航栏管理</h2>
            <p>管理博客导航栏中显示的菜单结构与链接。</p>
          </div>
          <span v-if="lastSavedText" class="nm-last-saved">
            <span class="material-symbols-rounded">check_circle</span>
            {{ lastSavedText }}
          </span>
        </div>
      </div>

      <!-- 双面板布局 -->
      <div class="nm-body">
        <!-- ======== 左面板：菜单列表（独立卡片） ======== -->
        <div class="nm-list-panel">
          <!-- 操作按钮行 -->
          <div class="nm-action-row">
            <button type="button" class="nm-btn nm-btn--primary" :disabled="saving" @click="onAddNav">
              <span class="material-symbols-rounded">add</span>
              添加一级菜单
            </button>
            <button
              type="button"
              class="nm-btn nm-btn--outlined"
              :disabled="saving || !editTarget || editTarget.isSub"
              :title="!editTarget || editTarget.isSub ? '请先选择一级菜单' : '在所选一级菜单下添加子菜单'"
              @click="onAddSubMenu"
            >
              <span class="material-symbols-rounded">add</span>
              添加子菜单
            </button>
            <button type="button" class="nm-btn nm-btn--outlined" @click="collapseAll">
              <span class="material-symbols-rounded">compress</span>
              全部折叠
            </button>
            <span class="nm-reorder-hint">
              <span class="material-symbols-rounded">help</span>
              <span>拖拽调整顺序</span>
            </span>
          </div>

          <!-- 菜单列表 -->
          <div v-if="navItems.length" class="nm-menu-list">
            <div v-for="(item, i) in navItems" :key="item.id" class="nm-group">
              <!-- 一级菜单行 -->
              <div
                class="nm-row nm-row--top"
                :class="{ 'nm-row--selected': isTopSelected(i), 'nm-row--expanded': expandedItems.has(item.id) }"
                role="button"
                tabindex="0"
                :aria-pressed="isTopSelected(i)"
                @click="selectTop(i)"
                @keydown.enter="selectTop(i)"
                @keydown.space.prevent="selectTop(i)"
                draggable="true"
                @dragstart="onDragStartTop(i, $event)"
                @dragend="onDragEnd"
                @dragover="onDragOverTop(i, $event)"
                @drop="onDropTop(i, $event)"
              >
                <span class="material-symbols-rounded nm-row__drag">drag_indicator</span>
                <span class="nm-row__icon-cell"><span class="material-symbols-rounded nm-row__icon">{{ item.icon }}</span></span>
                <span class="nm-row__name">{{ item.label }}</span>
                <span class="nm-tag nm-tag--top">一级菜单</span>
                <span class="nm-row__page-cell">
                  <span class="nm-tag nm-tag--page" :class="getPageTagClass(item.linkedPage || item.route)">{{ getLinkedPageLabel(item.linkedPage || getPageLabel(item.route)) }}</span>
                </span>
                <button
                  v-if="item.children?.length"
                  type="button"
                  class="nm-icon-btn nm-row__chevron-btn"
                  :title="expandedItems.has(item.id) ? '收起子菜单' : '展开子菜单'"
                  :aria-label="expandedItems.has(item.id) ? '收起子菜单' : '展开子菜单'"
                  :aria-expanded="expandedItems.has(item.id)"
                  @click.stop="toggleExpand(item.id)"
                >
                  <span class="material-symbols-rounded nm-row__chevron" :class="{ 'nm-row__chevron--open': expandedItems.has(item.id) }">chevron_right</span>
                </button>
              </div>
              <!-- 二级菜单行 -->
              <Transition name="nm-sub-list">
                <div v-if="expandedItems.has(item.id) && item.children?.length" class="nm-sub-list">
                  <div
                    v-for="(sub, j) in item.children"
                    :key="sub.id"
                    class="nm-row nm-row--sub"
                    :class="{ 'nm-row--selected': isSubSelected(i, j) }"
                    role="button"
                    tabindex="0"
                    :aria-pressed="isSubSelected(i, j)"
                    @click="selectSub(i, j)"
                    @keydown.enter="selectSub(i, j)"
                    @keydown.space.prevent="selectSub(i, j)"
                    draggable="true"
                    @dragstart="onDragStartSub(i, j, $event)"
                    @dragend="onDragEnd"
                    @dragover="onDragOverSub(i, j, $event)"
                    @drop="onDropSub(i, j, $event)"
                  >
                    <span class="material-symbols-rounded nm-row__drag">drag_indicator</span>
                    <span class="nm-row__icon-cell nm-row__icon-cell--sub"><span class="material-symbols-rounded nm-row__icon">{{ sub.icon || 'article' }}</span></span>
                    <span class="nm-row__name nm-row__name--sub">{{ sub.label }}</span>
                    <span class="nm-tag nm-tag--sub">二级菜单</span>
                    <span class="nm-row__page-cell">
                      <span class="nm-tag nm-tag--page" :class="getPageTagClass(sub.linkedPage || sub.route)">{{ getLinkedPageLabel(sub.linkedPage || getPageLabel(sub.route)) }}</span>
                    </span>
                  </div>
                </div>
              </Transition>
            </div>
          </div>

          <!-- 空状态 -->
          <div v-else class="nm-empty">
            <span class="material-symbols-rounded">menu</span>
            <p>暂无导航菜单，请点击“添加一级菜单”开始配置</p>
          </div>

          <!-- 提示栏 -->
          <div class="nm-tip">
            <span class="material-symbols-rounded">info</span>
            <span>提示：拖拽菜单可调整顺序，修改后会自动保存。</span>
          </div>
        </div>

        <!-- ======== 右面板：编辑侧栏 ======== -->
        <div v-if="editTarget" class="nm-edit-panel">
          <!-- 编辑头部 -->
          <div class="nm-edit-header">
            <div class="nm-edit-header__left">
              <span class="material-symbols-rounded nm-edit-header__icon">edit_square</span>
              <div>
                <h3>编辑菜单</h3>
                <span class="nm-edit-header__subtitle">{{ editTarget.isSub ? '二级菜单' : '一级菜单' }}</span>
              </div>
            </div>
            <div class="nm-edit-header__right">
              <button type="button" class="nm-icon-btn" @click="onDeleteEditTarget" title="删除菜单" aria-label="删除菜单">
                <span class="material-symbols-rounded">delete</span>
              </button>
              <button type="button" class="nm-icon-btn" @click="closeEditPanel" title="关闭编辑面板" aria-label="关闭编辑面板">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
          </div>

          <!-- 编辑表单 -->
          <form class="nm-edit-form" @submit.prevent>
            <!-- 菜单名称 -->
            <div class="nm-field-group">
              <label class="nm-field-label" for="nav-menu-label">菜单名称 *</label>
              <input
                id="nav-menu-label"
                type="text"
                class="nm-input"
                :value="editForm.label"
                @input="editForm.label = $event.target.value"
              />
            </div>

            <!-- 图标 -->
            <div class="nm-icon-field">
              <label class="nm-field-label">图标</label>
              <div class="nm-icon-field__row">
                <span class="material-symbols-rounded nm-icon-preview">{{ editForm.icon }}</span>
                <button type="button" class="nm-btn nm-btn--outlined nm-btn--sm" @click="toggleIconPicker">
                  <span class="material-symbols-rounded">image</span>
                  更换图标
                </button>
              </div>
              <IconPicker
                v-if="showIconPicker"
                :modelValue="editForm.icon"
                @update:modelValue="onPickIcon"
                class="nm-icon-picker"
              />
            </div>

            <!-- 相对路径 -->
            <div class="nm-field-group">
              <label class="nm-field-label" for="nav-menu-route">相对路径 *</label>
              <input
                id="nav-menu-route"
                type="text"
                class="nm-input"
                :value="editForm.route"
                @input="editForm.route = $event.target.value"
              />
              <span class="nm-field-hint">博客站点内的相对路径，例如 /blog</span>
            </div>

            <!-- 关联页面 -->
            <div class="nm-field-group">
              <label class="nm-field-label" for="nav-linked-page">关联页面 *</label>
              <div class="nm-select-wrapper">
                <button
                  type="button"
                  id="nav-linked-page"
                  class="nm-select"
                  :class="{ 'nm-select--open': linkedPageOpen }"
                  aria-haspopup="true"
                  :aria-expanded="linkedPageOpen"
                  @click="linkedPageOpen = !linkedPageOpen"
                >
                  <span :class="{ 'nm-select__placeholder': !editForm.linkedPage }">{{ getLinkedPageLabel(editForm.linkedPage) || '选择此菜单关联的页面' }}</span>
                  <span class="material-symbols-rounded nm-select__arrow">expand_more</span>
                </button>
                <Transition name="nm-dropdown">
                  <div v-if="linkedPageOpen" class="nm-dropdown">
                    <button
                      v-for="option in LINKED_PAGE_OPTIONS"
                      :key="option.value"
                      type="button"
                      class="nm-dropdown__item"
                      :class="{ 'nm-dropdown__item--active': editForm.linkedPage === option.value }"
                      @click="onLinkedPageChange(option.value); linkedPageOpen = false"
                    >{{ option.label }}</button>
                  </div>
                </Transition>
              </div>
              <span class="nm-field-hint">选择后可为已知页面自动填入路径</span>
            </div>

            <!-- Order -->
            <div class="nm-field-group">
              <label class="nm-field-label" for="nav-sort-order">排序</label>
              <input
                id="nav-sort-order"
                type="number"
                class="nm-input nm-input--small"
                min="0"
                :value="editForm.sortOrder"
                @input="editForm.sortOrder = Math.max(0, parseInt($event.target.value) || 0)"
              />
              <span class="nm-field-hint">数值越小，排序越靠前</span>
            </div>

            <!-- 二级菜单常驻（仅一级菜单显示） -->
            <label v-if="!editTarget.isSub" class="nm-switch-field" @click.prevent="editForm.persistent = !editForm.persistent">
              <button
                type="button"
                class="nm-toggle"
                :class="{ 'nm-toggle--on': editForm.persistent }"
                role="switch"
                :aria-checked="editForm.persistent"
                aria-label="宽屏下始终显示子菜单"
                @click.stop="editForm.persistent = !editForm.persistent"
              ><span class="nm-toggle__handle"></span></button>
              <span>宽屏下始终显示子菜单</span>
            </label>

            <!-- Sub Menus（仅一级菜单显示） -->
            <div v-if="!editTarget.isSub && editForm.subMenus?.length" class="nm-edit-subs">
              <div class="nm-edit-subs-header">
                <h4>子菜单</h4>
                <span class="nm-badge">{{ editForm.subMenus.length }}</span>
              </div>
              <div class="nm-edit-subs-list">
                <div
                  v-for="(sub, j) in editForm.subMenus"
                  :key="sub.id"
                  class="nm-sub-row"
                >
                  <span class="material-symbols-rounded nm-sub-row__drag">drag_indicator</span>
                  <span class="nm-sub-row__name">{{ sub.label }}</span>
                  <button
                    type="button"
                    class="nm-toggle"
                    :class="{ 'nm-toggle--on': sub.persistent !== false }"
                    role="switch"
                    :aria-checked="sub.persistent !== false"
                    :aria-label="`切换 ${sub.label} 的常驻显示`"
                    @click.stop="toggleSubInEdit(j)"
                  ><span class="nm-toggle__handle"></span></button>
                   <button type="button" class="nm-icon-btn" @click.stop="removeSubFromEdit(j)" title="删除子菜单" aria-label="删除子菜单">
                     <span class="material-symbols-rounded">close</span>
                   </button>
                </div>
              </div>
            </div>

            <!-- 添加子菜单（仅一级菜单） -->
            <button
              v-if="!editTarget.isSub"
              type="button"
              class="nm-btn nm-btn--primary nm-add-sub-btn"
              :disabled="saving"
              @click="addSubFromEdit"
            >
              <span class="material-symbols-rounded">add</span>
              添加子菜单
            </button>
          </form>
        </div>

        <!-- 无选中项时的占位面板 -->
        <div v-else class="nm-edit-panel nm-edit-panel--empty">
          <div class="nm-empty-state">
            <span class="material-symbols-rounded nm-empty-state__icon">edit_note</span>
            <p class="nm-empty-state__title">未选择菜单</p>
            <p class="nm-empty-state__desc">从左侧列表选择一个菜单，即可编辑其属性</p>
          </div>
        </div>
      </div>
    </div>

    <!-- ======== 删除确认对话框：原生 M3 焦点圈定、Escape 与焦点恢复 ======== -->
    <md-dialog
      class="nm-delete-dialog"
      :open="showDeleteConfirm"
      aria-labelledby="nav-delete-title"
      @closed="closeDeleteDialog"
    >
      <div slot="headline" id="nav-delete-title" class="nm-dialog__title">确认删除</div>
      <div slot="content" class="nm-dialog__body">{{ deleteConfirmMessage }}</div>
      <div slot="actions" class="nm-dialog__actions">
        <button type="button" class="nm-btn nm-btn--outlined" @click="closeDeleteDialog">取消</button>
        <button type="button" class="nm-btn nm-btn--danger" @click="onConfirmDelete" :disabled="saving">删除</button>
      </div>
    </md-dialog>

  </div>
</template>

<script setup>
import { ref, computed, reactive, nextTick, onMounted, onUnmounted } from 'vue'
import { useNavItems, refreshNavItems } from '@/stores/blogStore'
import {
  createNavItem,
  updateNavItemApi,
  deleteNavItemApi,
  AuthExpiredError,
} from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { useAdminToast } from '@/composables/useAdminToast'
import IconPicker from './IconPicker.vue'
import '@material/web/progress/linear-progress'
import '@material/web/dialog/dialog'

const props = defineProps({ token: { type: String, required: true } })

// ===== 共享加载控制器 =====
const loader = useAdminLoader()

const {
  navItems: getNavItems,
  optimisticAdd,
  optimisticRemove,
  optimisticAddSub,
  optimisticUpdateSub,
  optimisticRemoveSub,
  optimisticMoveNav,
  optimisticMoveSub,
} = useNavItems()

const navItems = computed(() => getNavItems())

// ===== 操作状态 =====
const saving = ref(false)
const lastSavedAt = ref(null)
const lastSavedText = computed(() => {
  if (!lastSavedAt.value) return ''
  const diff = Math.floor((Date.now() - lastSavedAt.value) / 60000)
  if (diff < 1) return '刚刚自动保存'
  if (diff < 60) return `${diff} 分钟前自动保存`
  return `${Math.floor(diff / 60)} 小时前自动保存`
})

// 定期刷新 last saved 文字
const savedTextTimer = setInterval(() => { /* trigger reactivity */ lastSavedAt.value = lastSavedAt.value }, 30000)

// ===== 数据加载（带冷启动重试） =====
function loadNavData() {
  loader.loadCustom(
    () => refreshNavItems(),
    () => {},
    (result) => result !== true
  )
}

async function reloadNavData() {
  await loader.silentReloadCustom(
    async () => {
      const refreshed = await refreshNavItems()
      if (!refreshed) throw new Error('导航刷新失败')
      return refreshed
    },
    () => {}
  )
}

onMounted(loadNavData)

// ===== API 错误解析（翻译为中文友好提示） =====
function parseApiError(e) {
  if (e instanceof AuthExpiredError) return '登录已过期，请重新登录'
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

// ===== 操作提示（委托给全局 AdminSnackbar） =====
const { showToast } = useAdminToast()
function showNotice(msg, isError = false) {
  showToast(msg, isError ? 'error' : 'success')
  if (!isError) lastSavedAt.value = Date.now()
}

// ===== 展开/折叠 =====
const expandedItems = ref(new Set())

function toggleExpand(id) {
  const s = new Set(expandedItems.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  expandedItems.value = s
}

// 默认展开所有有子菜单的项
function expandAllWithChildren() {
  const s = new Set()
  navItems.value.forEach(item => {
    if (item.children?.length) s.add(item.id)
  })
  expandedItems.value = s
}

// 首次加载后默认展开
import { watch } from 'vue'
watch(() => loader.dataLoaded.value, (loaded) => {
  if (loaded) nextTick(expandAllWithChildren)
})

// ===== 选中状态 =====
const editTarget = ref(null) // { type: 'nav'|'sub', p: number, s?: number, isSub: boolean }

const editForm = reactive({
  label: '',
  icon: '',
  route: '',
  linkedPage: '',
  sortOrder: 0,
  persistent: false,
  subMenus: [],
})

function isTopSelected(i) {
  return editTarget.value?.type === 'nav' && editTarget.value.p === i
}

function isSubSelected(i, j) {
  return editTarget.value?.type === 'sub' && editTarget.value.p === i && editTarget.value.s === j
}

let populatingEditForm = false

function populateEditForm(values) {
  populatingEditForm = true
  Object.assign(editForm, values)
  nextTick(() => { populatingEditForm = false })
}

async function selectTop(i) {
  if (!await flushAutoSave()) return
  const item = navItems.value[i]
  if (!item) return
  editTarget.value = { type: 'nav', p: i, isSub: false, documentId: item._documentId || '', navId: item.id }
  populateEditForm({
    label: item.label,
    icon: item.icon,
    route: item.route,
    linkedPage: item.linkedPage || deriveLinkedPage(item.route),
    sortOrder: i,
    persistent: item.persistent || false,
    subMenus: [...(item.children || [])],
  })
  showIconPicker.value = false
}

async function selectSub(i, j) {
  if (!await flushAutoSave()) return
  const sub = navItems.value[i]?.children?.[j]
  if (!sub) return
  editTarget.value = { type: 'sub', p: i, s: j, isSub: true, documentId: sub._documentId || '', navId: sub.id }
  populateEditForm({
    label: sub.label,
    icon: sub.icon || '',
    route: sub.route,
    linkedPage: sub.linkedPage || deriveLinkedPage(sub.route),
    sortOrder: j,
    persistent: sub.persistent || false,
    subMenus: [],
  })
  showIconPicker.value = false
}

async function closeEditPanel() {
  if (!await flushAutoSave()) return
  clearEditPanel()
}

function clearEditPanel() {
  clearTimeout(saveTimer)
  saveTimer = null
  saveDirty = false
  editTarget.value = null
  showIconPicker.value = false
}

// ===== 页面标签 =====
const PAGE_MAP = {
  '/': 'Home Page',
  '/blog': 'Blog Archive Page',
  '/about': 'About Page',
  '/projects': 'Projects Page',
  '/contact': 'Contact Page',
}

const LINKED_PAGE_OPTIONS = [
  { value: 'Home Page', label: '首页' },
  { value: 'Posts List Page', label: '文章列表页' },
  { value: 'Projects Page', label: '项目首页' },
  { value: 'Projects List Page', label: '项目列表页' },
  { value: 'About Page', label: '关于页' },
  { value: 'Blog Archive Page', label: '博客归档页' },
  { value: 'Contact Page', label: '联系页' },
  { value: 'Custom Page', label: '自定义页面' },
]

const LINKED_PAGE_LABELS = Object.fromEntries(
  LINKED_PAGE_OPTIONS.map(option => [option.value, option.label])
)

function getLinkedPageLabel(value) {
  return LINKED_PAGE_LABELS[value] || value || ''
}

function getPageLabel(route) {
  if (PAGE_MAP[route]) return PAGE_MAP[route]
  if (route.startsWith('/projects/')) return 'Projects List Page'
  if (route.startsWith('/blog') || route.startsWith('/posts')) return 'Posts List Page'
  return 'Custom Page'
}

function getPageTagClass(linkedPageOrRoute) {
  // linkedPageOrRoute 可能是存储的 linkedPage 标签（如 "Home Page"）或 route 路径
  const label = linkedPageOrRoute.includes(' ') ? linkedPageOrRoute : getPageLabel(linkedPageOrRoute)
  if (label.includes('List Page')) return 'nm-tag--list'
  if (label === 'Custom Page') return 'nm-tag--custom'
  return 'nm-tag--page'
}

function deriveLinkedPage(route) {
  return getPageLabel(route)
}

// linkedPage → route 反向映射（选择关联页面时自动填充路径）
const REVERSE_ROUTE_MAP = {
  'Home Page': '/',
  'About Page': '/about',
  'Blog Archive Page': '/blog',
  'Projects Page': '/projects',
  'Contact Page': '/contact',
}

function onLinkedPageChange(value) {
  editForm.linkedPage = value
  // 选择已知页面时自动更新路径
  if (REVERSE_ROUTE_MAP[value]) {
    editForm.route = REVERSE_ROUTE_MAP[value]
  }
  // 'Custom Page'、'Posts List Page'、'Projects List Page' 不自动更新路径
}

// ===== 自定义 Linked Page 下拉 =====
const linkedPageOpen = ref(false)

// ===== 图标选择 =====
const showIconPicker = ref(false)

function toggleIconPicker() {
  showIconPicker.value = !showIconPicker.value
}

function onPickIcon(icon) {
  editForm.icon = icon
  showIconPicker.value = false
  autoSaveEditForm()
}

// ===== 拖拽排序 =====
const dragState = reactive({ dragging: false, type: '', fromP: -1, fromS: -1 })

function onDragStartTop(i, e) {
  dragState.dragging = true
  dragState.type = 'top'
  dragState.fromP = i
  dragState.fromS = -1
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', `top-${i}`)
  e.currentTarget.style.opacity = '0.5'
}

function onDragStartSub(i, j, e) {
  dragState.dragging = true
  dragState.type = 'sub'
  dragState.fromP = i
  dragState.fromS = j
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', `sub-${i}-${j}`)
  e.currentTarget.style.opacity = '0.5'
}

function onDragEnd(e) {
  e.currentTarget.style.opacity = ''
  dragState.dragging = false
  dragState.type = ''
  dragState.fromP = -1
  dragState.fromS = -1
}

function onDragOverTop(i, e) {
  if (!dragState.dragging || dragState.type !== 'top') return
  e.preventDefault()
  e.dataTransfer.dropEffect = 'move'
}

function onDragOverSub(i, j, e) {
  if (!dragState.dragging || dragState.type !== 'sub') return
  e.preventDefault()
  e.dataTransfer.dropEffect = 'move'
}

async function onDropTop(i, e) {
  e.preventDefault()
  if (dragState.type !== 'top' || dragState.fromP === i) return
  if (!await flushAutoSave()) return
  const from = dragState.fromP
  await onMoveNav(from, i)
  // 更新编辑面板索引
  if (editTarget.value?.type === 'nav') {
    if (editTarget.value.p === from) editTarget.value.p = i
    else if (editTarget.value.p === i) editTarget.value.p = from
  }
}

async function onDropSub(i, j, e) {
  e.preventDefault()
  if (dragState.type !== 'sub') return
  // 二级菜单只能在同一个父级下拖拽
  if (dragState.fromP !== i) return
  const from = dragState.fromS
  if (from === j) return
  if (!await flushAutoSave()) return
  await onMoveSub(i, from, j)
  // 更新编辑面板索引
  if (editTarget.value?.type === 'sub' && editTarget.value.p === i) {
    if (editTarget.value.s === from) editTarget.value.s = j
    else if (editTarget.value.s === j) editTarget.value.s = from
  }
}

// ===== 自动保存 =====
let saveTimer = null
let saveDirty = false
let saveWorker = null

function autoSaveEditForm() {
  if (!editTarget.value) return
  saveDirty = true
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { void flushAutoSave() }, 800)
}

function captureSaveSnapshot() {
  const target = editTarget.value
  if (!target?.documentId) return null
  const payload = {
    title: editForm.label,
    icon: editForm.icon || (target.isSub ? 'article' : ''),
    route: editForm.route,
    navId: target.navId,
    persistent: editForm.persistent,
    linkedPage: editForm.linkedPage,
  }
  if (!target.isSub) payload.sortOrder = editForm.sortOrder
  return {
    documentId: target.documentId,
    isSub: target.isSub,
    payload,
  }
}

function syncEditTargetAfterReload() {
  const target = editTarget.value
  if (!target?.documentId) return
  if (!target.isSub) {
    const p = navItems.value.findIndex(item => item._documentId === target.documentId)
    if (p >= 0) editTarget.value = { ...target, p }
    return
  }
  for (let p = 0; p < navItems.value.length; p++) {
    const s = navItems.value[p]?.children?.findIndex(item => item._documentId === target.documentId) ?? -1
    if (s >= 0) {
      editTarget.value = { ...target, p, s }
      return
    }
  }
}

async function flushAutoSave() {
  clearTimeout(saveTimer)
  saveTimer = null
  if (saveWorker) return saveWorker
  if (!saveDirty) return true

  saveWorker = (async () => {
    let success = true
    while (saveDirty) {
      const snapshot = captureSaveSnapshot()
      if (!snapshot) {
        saveDirty = false
        break
      }
      // 请求期间的新输入会重新置为 true，并在本次请求后按最新快照补发。
      saveDirty = false
      saving.value = true
      let writeSucceeded = false
      try {
        await updateNavItemApi(props.token, snapshot.documentId, snapshot.payload)
        writeSucceeded = true
        await reloadNavData()
        syncEditTargetAfterReload()
        lastSavedAt.value = Date.now()
      } catch (e) {
        saveDirty = true
        success = false
        showNotice(writeSucceeded ? '修改已保存，但导航刷新失败，请重试' : parseApiError(e), true)
        break
      } finally {
        saving.value = false
      }
    }
    return success
  })()

  try {
    return await saveWorker
  } finally {
    saveWorker = null
  }
}

// 表单字段变化时自动保存；填充选中项时不触发保存
watch(() => [editForm.label, editForm.route, editForm.persistent, editForm.sortOrder, editForm.linkedPage], () => {
  if (!populatingEditForm && editTarget.value) autoSaveEditForm()
}, { deep: true })

// ===== 二级菜单持久性切换 =====
async function toggleSubPersistent(i, j) {
  const sub = navItems.value[i]?.children?.[j]
  if (!sub) return
  const newVal = sub.persistent === false ? true : false
  optimisticUpdateSub(i, j, { ...sub, persistent: newVal })

  const token = props.token
  if (!token || !sub._documentId) return
  try {
    await updateNavItemApi(token, sub._documentId, { persistent: newVal })
    await reloadNavData()
  } catch (e) {
    showNotice('切换失败', true)
  }
}

// 编辑面板内二级菜单开关
async function toggleSubInEdit(j) {
  if (!editTarget.value || editTarget.value.isSub) return
  const pIdx = editTarget.value.p
  const sub = editForm.subMenus[j]
  if (!sub) return
  const newVal = sub.persistent === false ? true : false
  editForm.subMenus[j] = { ...sub, persistent: newVal }
  // Sync to store
  optimisticUpdateSub(pIdx, j, { ...sub, persistent: newVal })
  const token = props.token
  if (token && sub._documentId) {
    try {
      await updateNavItemApi(token, sub._documentId, { persistent: newVal })
      await reloadNavData()
    } catch (e) {
      showNotice('切换失败', true)
    }
  }
}

// 点击外部关闭下拉
function onDocumentClick(e) {
  if (linkedPageOpen.value && !e.target.closest('.nm-select-wrapper')) {
    linkedPageOpen.value = false
  }
  if (showIconPicker.value && !e.target.closest('.nm-icon-field')) {
    showIconPicker.value = false
  }
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  clearInterval(savedTextTimer)
  void flushAutoSave()
})

// ===== 拖拽排序API =====
async function onMoveNav(from, to) {
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }
  optimisticMoveNav(from, to)
  try {
    const items = navItems.value
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx]
      if (item._documentId) await updateNavItemApi(token, item._documentId, { sortOrder: idx })
    }
  } catch (e) {
    showNotice('排序失败', true)
    await reloadNavData()
  }
}

async function onMoveSub(parentIdx, from, to) {
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }
  optimisticMoveSub(parentIdx, from, to)
  try {
    const children = navItems.value[parentIdx]?.children || []
    for (let idx = 0; idx < children.length; idx++) {
      const child = children[idx]
      if (child._documentId) await updateNavItemApi(token, child._documentId, { sortOrder: idx })
    }
  } catch (e) {
    showNotice('排序失败', true)
    await reloadNavData()
  }
}

// ===== 添加一级菜单 =====
async function onAddNav() {
  if (!await flushAutoSave()) return
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }

  const newId = `nav-${Date.now()}`
  const sortOrder = navItems.value.length
  const defaultIcon = 'article'
  const defaultLabel = '新菜单'
  const defaultRoute = '/'

  saving.value = true
  try {
    const result = await createNavItem(token, {
      title: defaultLabel,
      icon: defaultIcon,
      route: defaultRoute,
      navId: newId,
      sortOrder,
      persistent: false,
      linkedPage: '',
    })
    optimisticAdd({ id: newId, label: defaultLabel, icon: defaultIcon, route: defaultRoute, persistent: false, linkedPage: '', _documentId: result.documentId })
    await reloadNavData()
    await nextTick()
    await selectTop(navItems.value.length - 1)
    showNotice('菜单已创建')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== Collapse All =====
function collapseAll() {
  expandedItems.value = new Set()
}

// ===== 添加二级菜单 =====
async function onAddSubMenu() {
  if (!await flushAutoSave()) return
  // 如果有选中的一级菜单，添加到其下；否则提示先选择
  if (!editTarget.value || editTarget.value.isSub) {
    showNotice('请先选择一个一级菜单', true)
    return
  }
  addSubToParent(editTarget.value.p)
}

async function addSubFromEdit() {
  if (!await flushAutoSave()) return
  if (!editTarget.value || editTarget.value.isSub) return
  addSubToParent(editTarget.value.p)
}

async function addSubToParent(pIdx) {
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }
  const parentItem = navItems.value[pIdx]
  if (!parentItem?._documentId) {
    showNotice('父菜单尚未同步，请先编辑父菜单', true)
    return
  }

  const subNavId = `sub-${Date.now()}`
  const sortOrder = parentItem.children?.length || 0

  saving.value = true
  try {
    const result = await createNavItem(token, {
      title: '新子菜单',
      icon: 'article',
      route: '/',
      navId: subNavId,
      sortOrder,
      linkedPage: '',
      parent: { connect: [parentItem._documentId] },
    })
    optimisticAddSub(pIdx, { id: subNavId, label: '新子菜单', route: '/', linkedPage: '', _documentId: result.documentId })
    await reloadNavData()
    // 确保展开
    const s = new Set(expandedItems.value)
    s.add(parentItem.id)
    expandedItems.value = s
    // 刷新编辑面板
    selectTop(pIdx)
    showNotice('子菜单已创建')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== 删除 =====
const showDeleteConfirm = ref(false)
const deleteConfirmMessage = ref('')
const deleteAction = ref(null)

async function onDeleteEditTarget() {
  if (!await flushAutoSave()) return
  if (!editTarget.value) return
  if (editTarget.value.isSub) {
    removeSub(editTarget.value.p, editTarget.value.s)
  } else {
    removeNav(editTarget.value.p)
  }
}

function removeNav(i) {
  const item = navItems.value[i]
  deleteConfirmMessage.value = `确定删除“${item?.label}”吗？其下的子菜单也会一并删除。`
  deleteAction.value = { type: 'nav', index: i }
  showDeleteConfirm.value = true
}

function removeSub(p, s) {
  const subItem = navItems.value[p]?.children?.[s]
  deleteConfirmMessage.value = `确定删除子菜单“${subItem?.label || ''}”吗？`
  deleteAction.value = { type: 'sub', p, s }
  showDeleteConfirm.value = true
}

function closeDeleteDialog() {
  showDeleteConfirm.value = false
  deleteAction.value = null
}

async function onConfirmDelete() {
  const action = deleteAction.value
  closeDeleteDialog()
  if (!action) return
  if (action.type === 'nav') await doRemoveNav(action.index)
  else if (action.type === 'sub') await doRemoveSub(action.p, action.s)
}

async function doRemoveNav(i) {
  const item = navItems.value[i]
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }

  try {
    const docId = item._documentId
    if (docId) {
      if (item.children?.length) {
        for (const child of item.children) {
          if (child._documentId) await deleteNavItemApi(token, child._documentId)
        }
      }
      await deleteNavItemApi(token, docId)
    }
    optimisticRemove(i)
    if (editTarget.value?.type === 'nav' && editTarget.value.p === i) clearEditPanel()
    await reloadNavData()
    showNotice('菜单已删除')
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

async function doRemoveSub(p, s) {
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }

  try {
    const subItem = navItems.value[p]?.children?.[s]
    const docId = subItem?._documentId
    if (docId) await deleteNavItemApi(token, docId)
    optimisticRemoveSub(p, s)
    if (editTarget.value?.type === 'sub' && editTarget.value.p === p) {
      clearEditPanel()
      await selectTop(p)
    } else if (editTarget.value?.type === 'nav' && editTarget.value.p === p) {
      // Refresh sub-menus in edit panel
      await selectTop(p)
    }
    await reloadNavData()
    showNotice('子菜单已删除')
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

// 编辑面板内的二级菜单操作
function selectSubFromEdit(j) {
  if (!editTarget.value) return
  selectSub(editTarget.value.p, j)
}

function removeSubFromEdit(j) {
  if (!editTarget.value) return
  removeSub(editTarget.value.p, j)
}
</script>

<style scoped>
/* ======== 根容器 ======== */
.nav-manager {
  min-height: 100%;
  padding: 32px 48px;
  box-sizing: border-box;
  overflow-x: hidden;
}

/* ======== 初始加载错误 ======== */
.nm-load-error {
  min-height: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.nm-load-error > .material-symbols-rounded {
  font-size: 40px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.nm-load-error h2,
.nm-load-error p {
  margin: 0;
}

.nm-load-error p {
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 14px;
}

/* ======== 骨架屏容器 ======== */
.skeleton-container {
  max-height: 100vh;
  overflow: hidden;
}

/* ======== 骨架屏 base ======== */
.skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-high, #ece6f0) 25%, var(--md-sys-color-outline-variant, #e6e0e9) 50%, var(--md-sys-color-surface-container-high, #ece6f0) 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s var(--md-sys-motion-easing-standard-accelerate)-out infinite;
  border-radius: var(--md-sys-shape-corner-small);
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton--title { border-radius: var(--md-sys-shape-corner-small); }
.skeleton--subtitle { border-radius: var(--md-sys-shape-corner-small); }
.skeleton--list-item { width: 100%; height: 56px; border-radius: var(--md-sys-shape-corner-none); }
.skeleton-list .skeleton--list-item:first-child { border-radius: var(--md-sys-shape-corner-small) var(--md-sys-shape-corner-small) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none); }
.skeleton-list .skeleton--list-item:last-child { border-radius: var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-none) var(--md-sys-shape-corner-small) var(--md-sys-shape-corner-small); }
.skeleton-list .skeleton--list-item:only-child { border-radius: var(--md-sys-shape-corner-small); }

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

/* ======== 页面标题区（独立于卡片） ======== */
.nm-section-header {
  margin-bottom: 20px;
}

.nm-section-header__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.nm-section-header h2 {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 24px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
}

.nm-section-header p {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

.nm-last-saved {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  white-space: nowrap;
}

.nm-last-saved .material-symbols-rounded {
  font-size: 14px;
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

/* ======== 双面板布局 ======== */
.nm-body {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

/* ======== 左面板：菜单列表（独立卡片） ======== */
.nm-list-panel {
  flex: 1 1 0%;
  min-width: 0;
  box-sizing: border-box;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  padding: 16px;
  box-shadow: none;
}

/* ======== 操作按钮行 ======== */
.nm-action-row {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  align-items: center;
}

/* M3 按钮：40px 触控高度、药丸形轮廓与状态层反馈 */
.nm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 40px;
  padding: 0 20px;
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  white-space: nowrap;
  font-family: var(--md-sys-typescale-label-large-font-family, 'Google Sans', sans-serif);
}

.nm-btn .material-symbols-rounded {
  font-size: 18px;
}

.nm-btn--primary {
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  border-color: var(--md-sys-color-primary, #6750a4);
}

.nm-btn--primary:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff));
}

.nm-btn--outlined {
  background: transparent;
  color: var(--md-sys-color-primary, #6750a4);
  border-color: var(--md-sys-color-outline, #79747e);
}

.nm-btn--outlined:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 8%, transparent);
}

.nm-btn--sm {
  height: 40px;
  padding: 0 16px;
  font-size: 14px;
}

.nm-btn--danger {
  background: var(--md-sys-color-error, #b3261e);
  color: var(--md-sys-color-on-error, #ffffff);
  border-color: var(--md-sys-color-error, #b3261e);
}

.nm-btn--danger:hover {
  background: color-mix(in srgb, var(--md-sys-color-error, #b3261e) 92%, var(--md-sys-color-on-error, #ffffff));
}

.nm-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.nm-btn:focus-visible,
.nm-icon-btn:focus-visible,
.nm-toggle:focus-visible,
.nm-dropdown__item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* 标准图标按钮 */
.nm-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  padding: 0;
  flex-shrink: 0;
}

.nm-icon-btn:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent);
}

.nm-icon-btn .material-symbols-rounded {
  font-size: 20px;
}

/* ======== 拖拽提示 ======== */
.nm-reorder-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-left: auto;
  white-space: nowrap;
}

.nm-reorder-hint .material-symbols-rounded {
  font-size: 16px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* ======== 菜单列表 ======== */
.nm-menu-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 一级菜单行：flex 布局，参照 csm-order-section */
.nm-row--top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--md-sys-shape-corner-medium);
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  position: relative;
  min-height: 56px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  box-shadow: none;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
}

.nm-row--top.nm-row--selected {
  border-color: transparent;
}

/* 二级菜单行：padding 缩进，flex 布局 */
.nm-row--sub {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: var(--md-sys-shape-corner-medium);
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  position: relative;
  min-height: 48px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
}

/* 子菜单容器 */
.nm-sub-list {
  padding-left: 24px;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* 展开/折叠 chevron */
.nm-row__chevron-btn {
  margin-left: auto;
}

.nm-row__chevron {
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: transform var(--md-sys-motion-duration-short2);
  flex-shrink: 0;
}

.nm-row__chevron--open {
  transform: rotate(90deg);
}

/* 所有行共享样式 */
.nm-row {
  cursor: pointer;
  outline: none;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.nm-row:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* 菜单组（一级+子级） */
.nm-group {
  margin-bottom: 4px;
}

/* 二级菜单行拖拽手柄半透明 */
.nm-row--sub .nm-row__drag {
  opacity: 0.5;
}

.nm-row:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.nm-row--selected {
  background: var(--md-sys-color-secondary-container, #e8def8);
}

.nm-row--selected:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}

.nm-row--selected .nm-row__name,
.nm-row--selected .nm-row__chevron {
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

/* 拖拽手柄 */
.nm-row__drag {
  font-size: 20px;
  color: var(--md-sys-color-outline, #79747e);
  cursor: grab;
  justify-self: center;
}

/* 图标容器 */
.nm-row__icon-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 菜单图标 */
.nm-row__icon {
  font-size: 18px;
  color: var(--md-sys-color-primary, #6750a4);
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
}

/* 菜单名称 */
.nm-row__name {
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

/* M3 开关：52×32px 轨道，无投影 */
.nm-toggle {
  position: relative;
  width: 52px;
  height: 32px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-highest, #e6e0e9);
  border: 2px solid var(--md-sys-color-outline, #79747e);
  padding: 0;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2), border-color var(--md-sys-motion-duration-short2);
  box-sizing: border-box;
  flex-shrink: 0;
}

.nm-toggle--on {
  background: var(--md-sys-color-primary, #6750a4);
  border-color: var(--md-sys-color-primary, #6750a4);
}

.nm-toggle__handle {
  position: absolute;
  top: 50%;
  left: 6px;
  display: block;
  width: 16px;
  height: 16px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline, #79747e);
  transform: translateY(-50%);
  transition: left var(--md-sys-motion-duration-short2), width var(--md-sys-motion-duration-short2), height var(--md-sys-motion-duration-short2), background var(--md-sys-motion-duration-short2);
  box-shadow: none;
}

.nm-toggle--on .nm-toggle__handle {
  left: 20px;
  width: 24px;
  height: 24px;
  background: var(--md-sys-color-on-primary, #ffffff);
}

/* ======== 二级菜单行 ======== */
.nm-row--sub .nm-row__drag {
  opacity: 0.5;
}

/* ======== 标签 ======== */
/* 类型标签（Top Level / Sub Menu）: 药丸形 */
.nm-tag--top,
.nm-tag--sub {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: var(--md-sys-shape-corner-full);
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  height: 20px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
}

/* 页面标签：pill 药丸 */
.nm-tag--page {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: var(--md-sys-shape-corner-full);
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
  height: 20px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
}

.nm-tag--list {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: var(--md-sys-shape-corner-full);
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  height: 20px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
}

.nm-tag--custom {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: var(--md-sys-shape-corner-full);
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  color: var(--md-sys-color-on-surface-variant, #49454f);
  height: 20px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
}

/* ======== 空状态 ======== */
.nm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  gap: 8px;
}

.nm-empty .material-symbols-rounded {
  font-size: 48px;
  opacity: 0.3;
}

.nm-empty p {
  font-size: 14px;
  margin: 0;
}

/* ======== 提示栏 ======== */
.nm-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  margin-top: 16px;
  background: var(--md-sys-color-secondary-container, #e8def8);
  border-radius: var(--md-sys-shape-corner-small);
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.nm-tip .material-symbols-rounded {
  font-size: 16px;
  flex-shrink: 0;
  color: var(--md-sys-color-primary, #6750a4);
}

/* ======== 右面板：编辑侧栏（独立卡片，高度自适应） ======== */
.nm-edit-panel {
  flex: 0 0 320px;
  min-width: 280px;
  box-sizing: border-box;
  max-width: 360px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: none;
  padding: 20px;
  position: sticky;
  top: 24px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
}

.nm-edit-panel--empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: static;
  align-self: stretch;
  min-height: unset;
  max-height: none;
  overflow: visible;
}

.nm-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: 200px;
  text-align: center;
}

.nm-empty-state__icon {
  font-size: 48px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  opacity: 0.3;
  margin-bottom: 4px;
}

.nm-empty-state__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
}

.nm-empty-state__desc {
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
  line-height: 1.5;
}

.nm-edit-panel--skeleton {
  min-height: 400px;
}

/* ======== 编辑面板头部 ======== */
.nm-edit-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;
}

.nm-edit-header__left {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.nm-edit-header__icon {
  font-size: 16px;
  color: var(--md-sys-color-primary, #6750a4);
  margin-top: 2px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
}

.nm-edit-header h3 {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
}

.nm-edit-header__subtitle {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-weight: 400;
}

.nm-edit-header__right {
  display: flex;
  gap: 4px;
}

/* ======== 编辑表单 ======== */
.nm-edit-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* 原生输入框 */
.nm-input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  font-size: 14px;
  font-family: var(--md-sys-typescale-body-large-font-family);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
}

.nm-input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103, 80, 164,0.1);
}

.nm-input--small {
  max-width: 120px;
}

.nm-field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  display: block;
  margin-bottom: 6px;
}

.nm-field-hint {
  font-size: 12px;
  color: var(--md-sys-color-outline, #79747e);
  margin-top: 6px;
  display: block;
}

.nm-field-group {
  display: flex;
  flex-direction: column;
}

/* ======== 自定义 Select 触发器 ======== */
.nm-select-wrapper {
  position: relative;
}

.nm-select {
  width: 100%;
  height: 36px;
  padding: 0 36px 0 12px;
  font-size: 14px;
  font-family: var(--md-sys-typescale-body-large-font-family);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  cursor: pointer;
  transition: border-color 120ms, box-shadow 120ms;
  outline: none;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  text-align: left;
  position: relative;
}

.nm-select:focus,
.nm-select--open {
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103, 80, 164,0.1);
}

.nm-select__placeholder {
  color: var(--md-sys-color-outline, #cac4d0);
}

.nm-select__arrow {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: transform var(--md-sys-motion-duration-short2);
  pointer-events: none;
  line-height: 1;
}

.nm-select--open .nm-select__arrow {
  transform: translateY(-50%) rotate(180deg);
}

/* ======== 自定义下拉面板 ======== */
.nm-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 100;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: var(--md-sys-elevation-2);
  padding: 4px;
  max-height: 240px;
  overflow-y: auto;
}

.nm-dropdown__item {
  display: block;
  width: 100%;
  padding: 8px 12px;
  font-size: 14px;
  font-family: var(--md-sys-typescale-body-large-font-family);
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  background: none;
  border: none;
  border-radius: var(--md-sys-shape-corner-small);
  cursor: pointer;
  text-align: left;
  transition: background 120ms;
}

.nm-dropdown__item:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface, #1c1b1f) 8%, transparent);
}

.nm-dropdown__item--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}

/* 下拉过渡动画 */
.nm-dropdown-enter-active {
  transition: opacity 150ms var(--md-sys-motion-easing-standard), transform 150ms var(--md-sys-motion-easing-standard);
}

.nm-dropdown-leave-active {
  transition: opacity var(--md-sys-motion-duration-short1) var(--md-sys-motion-easing-standard), transform var(--md-sys-motion-duration-short1) var(--md-sys-motion-easing-standard);
}

.nm-dropdown-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}

.nm-dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* 子菜单展开/折叠过渡动画 */
.nm-sub-list-enter-active {
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized-decelerate), max-height var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized-decelerate);
  overflow: hidden;
}

.nm-sub-list-leave-active {
  transition: opacity 150ms var(--md-sys-motion-easing-emphasized-accelerate), max-height 150ms var(--md-sys-motion-easing-emphasized-accelerate);
  overflow: hidden;
}

.nm-sub-list-enter-from,
.nm-sub-list-leave-to {
  opacity: 0;
  max-height: 0 !important;
}

.nm-sub-list-enter-to,
.nm-sub-list-leave-from {
  max-height: 800px;
}

/* ======== 图标字段 ======== */
.nm-icon-field {
  display: flex;
  flex-direction: column;
  position: relative;
}

.nm-icon-field__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nm-icon-preview {
  font-size: 20px;
  color: var(--md-sys-color-primary, #6750a4);
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
}

.nm-icon-picker {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 100;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: var(--md-sys-elevation-2);
  padding: 8px;
}

/* ======== 开关字段 ======== */
.nm-switch-field {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  cursor: pointer;
}

.nm-switch-field span {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* ======== 二级菜单列表 ======== */
.nm-edit-subs {
  border-top: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  padding-top: 16px;
}

.nm-edit-subs-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.nm-edit-subs-header h4 {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 12px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

.nm-badge {
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  font-size: 11px;
  font-weight: 500;
  min-width: 16px;
  height: 16px;
  border-radius: var(--md-sys-shape-corner-small);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 6px;
}

.nm-edit-subs-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nm-sub-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  height: 40px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  transition: background 120ms;
}

.nm-sub-row:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.nm-sub-row__drag {
  font-size: 16px;
  color: var(--md-sys-color-outline-variant, #e6e0e9);
  cursor: grab;
}

.nm-sub-row__name {
  flex: 1;
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.nm-add-sub-btn {
  margin-top: 12px;
  width: 100%;
  justify-content: center;
}

/* ======== M3 删除确认对话框 ======== */
.nm-delete-dialog {
  width: min(420px, calc(100vw - 32px));
  max-width: calc(100vw - 32px);
}

.nm-dialog__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
}

.nm-dialog__body {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0 0 24px;
  line-height: 1.5;
}

.nm-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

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
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.operation-notice--error .operation-notice__text {
  color: var(--md-sys-color-on-error-container, #410e0b);
}

/* ======== fadeIn 动画 ======== */
.content-fadein {
  animation: admin-fadein var(--md-sys-motion-duration-short2) linear var(--md-sys-motion-duration-short2) both;
}

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ======== 暗色主题 ======== */
:global([data-theme="dark"] .nav-manager) {
  background: var(--md-sys-color-surface-dim, #141314);
}

:global([data-theme="dark"] .skeleton) {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container, #211f26) 25%, var(--md-sys-color-outline-variant, #49454f) 50%, var(--md-sys-color-surface-container, #211f26) 75%);
  background-size: 200% 100%;
}

:global([data-theme="dark"] .nm-list-panel) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

:global([data-theme="dark"] .nm-edit-panel) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  box-shadow: none;
}

:global([data-theme="dark"] .nm-section-header h2) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-section-header p) {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .nm-row--top),
:global([data-theme="dark"] .nm-row--sub) {
  background: var(--md-sys-color-surface-container, #211f26);
  box-shadow: none;
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

:global([data-theme="dark"] .nm-row:hover) {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

:global([data-theme="dark"] .nm-row--selected) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  border-color: transparent;
}

:global([data-theme="dark"] .nm-row--selected:hover) {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #4a4458) 92%, var(--md-sys-color-on-secondary-container, #e8def8));
}

:global([data-theme="dark"] .nm-row__chevron) {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .nm-tag--top),
:global([data-theme="dark"] .nm-tag--sub) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-tag--page) {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

:global([data-theme="dark"] .nm-tag--list) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-tag--custom) {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .nm-row__name) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-row--selected .nm-row__name),
:global([data-theme="dark"] .nm-row--selected .nm-row__chevron) {
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-row__drag) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-toggle) {
  background: var(--md-sys-color-surface-container-highest, #36343b);
  border-color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-toggle--on) {
  background: var(--md-sys-color-primary, #d0bcff);
  border-color: var(--md-sys-color-primary, #d0bcff);
}

:global([data-theme="dark"] .nm-toggle__handle) {
  background: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-toggle--on .nm-toggle__handle) {
  background: var(--md-sys-color-on-primary, #381e72);
}

:global([data-theme="dark"] .nm-icon-picker) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

:global([data-theme="dark"] .nm-sub-row) {
  border-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

:global([data-theme="dark"] .nm-sub-row:hover) {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

:global([data-theme="dark"] .nm-sub-row__name) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-tip) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  border: none;
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-tip .material-symbols-rounded) {
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .operation-notice) {
  background: var(--md-sys-color-tertiary-container, #633b48);
}

:global([data-theme="dark"] .operation-notice--error) {
  background: var(--md-sys-color-error-container, #8c1d18);
}

:global([data-theme="dark"] .nm-edit-header h3),
:global([data-theme="dark"] .nm-field-label) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-edit-header__subtitle),
:global([data-theme="dark"] .nm-field-hint) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-select) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-select__placeholder) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-select__arrow) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-dropdown) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  box-shadow: var(--md-sys-elevation-2);
}

:global([data-theme="dark"] .nm-dropdown__item) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-dropdown__item:hover) {
  background: color-mix(in srgb, var(--md-sys-color-on-surface, #e6e1e5) 8%, transparent);
}

:global([data-theme="dark"] .nm-dropdown__item--active) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-input) {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-input:focus) {
  border-color: var(--md-sys-color-primary, #d0bcff);
  box-shadow: 0 0 0 3px rgba(129,140,248,0.2);
}

:global([data-theme="dark"] .nm-edit-subs) {
  border-top-color: var(--md-sys-color-outline-variant, #49454f);
}

:global([data-theme="dark"] .nm-edit-subs-header h4) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-sub-row__drag) {
  color: var(--md-sys-color-outline, #938f99);
}

/* .nm-btn--primary: 不覆盖暗色 bg，让 primary/on-primary token 自动翻转（暗色=浅紫底+深字）*/

:global([data-theme="dark"] .nm-btn--outlined) {
  background: transparent;
  color: var(--md-sys-color-primary, #d0bcff);
  border-color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-btn--outlined:hover) {
  background: color-mix(in srgb, var(--md-sys-color-primary, #d0bcff) 8%, transparent);
}

:global([data-theme="dark"] .nm-icon-btn) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-icon-btn:hover) {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent);
}

:global([data-theme="dark"] .nm-delete-dialog) {
  --md-dialog-container-color: var(--md-sys-color-surface-container, #211f26);
}

:global([data-theme="dark"] .nm-dialog__title) {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .nm-dialog__body) {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .nm-last-saved) {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .nm-empty) {
  color: var(--md-sys-color-outline, #938f99);
}

:global([data-theme="dark"] .nm-edit-header__icon) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

:global([data-theme="dark"] .nm-icon-preview) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

/* ======== 响应式 ======== */

/* 移动端：nav rail 隐藏，progress bar 全宽 */
@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

/* 小视口高度：禁用 sticky 防止内容不可见 */
@media screen and (max-height: 600px) {
  .nm-edit-panel {
    position: static;
    max-height: none;
    overflow-y: visible;
  }
}

/* ≤1294px */
@media screen and (max-width: 1294px) {
  .nav-manager {
    padding: 24px 32px;
  }

  .nm-edit-panel {
    flex: 0 0 320px;
  }
}

/* ≤1024px */
@media screen and (max-width: 1024px) {
  .nav-manager {
    padding: 20px 24px;
  }

  .nm-body {
    flex-direction: column;
    max-width: none;
  }

  .nm-list-panel {
    flex: none;
    width: 100%;
  }

  .nm-edit-panel {
    flex: none;
    min-width: 0;
    max-width: none;
    width: 100%;
    position: static;
    max-height: none;
  }

  .nm-row--top {
    min-height: 44px;
    gap: 8px;
    padding: 8px 12px;
  }

  .nm-row--sub {
    min-height: 44px;
    gap: 8px;
    padding: 8px 12px 8px 36px;
  }

  .nm-row__icon {
    width: 32px;
    height: 32px;
    font-size: 16px;
  }

  .nm-action-row {
    flex-wrap: wrap;
  }
}

/* ≤768px */
@media screen and (max-width: 768px) {
  .nav-manager {
    padding: 16px;
  }

  .nm-list-panel {
    padding: 16px;
  }

  .nm-row--top {
    min-height: 40px;
    gap: 6px;
    padding: 6px 10px;
  }

  .nm-row--sub {
    min-height: 40px;
    gap: 6px;
    padding: 6px 10px 6px 32px;
  }

  /* 隐藏 type tag */
  .nm-tag--top,
  .nm-tag--sub {
    display: none;
  }

  .nm-row__icon {
    width: 28px;
    height: 28px;
    font-size: 14px;
  }

  .nm-section-header h2 {
    font-size: 20px;
  }

  .nm-action-row {
    flex-wrap: wrap;
    gap: 8px;
  }
}

@media screen and (max-width: 480px) {
  .nm-row__page-cell {
    display: none;
  }

  .nm-row__name {
    flex: 1 1 auto;
  }

  .nm-sub-list {
    padding-left: 12px;
  }

  .nm-row--sub {
    padding-left: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-manager,
  .nav-manager * {
    scroll-behavior: auto !important;
    animation: none !important;
    transition: none !important;
  }
}
</style>
