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

    <!-- ======== 真实内容（fadeIn） ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <!-- 操作提示 -->
      <div v-if="operationMessage" class="operation-notice" :class="{ 'operation-notice--error': operationError }">
        <span class="material-symbols-rounded operation-notice__icon">{{ operationError ? 'error' : 'check_circle' }}</span>
        <span class="operation-notice__text">{{ operationMessage }}</span>
      </div>

      <!-- 页面标题区（独立于卡片） -->
      <div class="nm-section-header">
        <div class="nm-section-header__row">
          <div>
            <h2>Nav Rail Management</h2>
            <p>Manage the navigation structure displayed in the blog's nav rail.</p>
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
            <button class="nm-btn nm-btn--primary" @click="onAddNav">
              <span class="material-symbols-rounded">add</span>
              Add Top Level Menu
            </button>
            <button class="nm-btn nm-btn--outlined" @click="onAddSubMenu">
              <span class="material-symbols-rounded">add</span>
              Add Sub Menu
            </button>
            <button class="nm-btn nm-btn--outlined" @click="collapseAll">
              <span class="material-symbols-rounded">compress</span>
              Collapse All
            </button>
            <span class="nm-reorder-hint">
              <span class="material-symbols-rounded">help</span>
              <span>Drag to reorder</span>
            </span>
          </div>

          <!-- 菜单列表 -->
          <div v-if="navItems.length" class="nm-menu-list">
            <div v-for="(item, i) in navItems" :key="item.id" class="nm-group">
              <!-- 一级菜单行（无缩进） -->
              <div
                class="nm-row nm-row--top"
                :class="{ 'nm-row--selected': isTopSelected(i), 'nm-row--expanded': expandedItems.has(item.id) }"
                @click="selectTop(i); toggleExpand(item.id)"
                draggable="true"
                @dragstart="onDragStartTop(i, $event)"
                @dragend="onDragEnd"
                @dragover="onDragOverTop(i, $event)"
                @drop="onDropTop(i, $event)"
              >
                <span class="material-symbols-rounded nm-row__drag">drag_indicator</span>
                <span class="nm-row__icon-cell"><span class="material-symbols-rounded nm-row__icon">{{ item.icon }}</span></span>
                <span class="nm-row__name">{{ item.label }}</span>
                <span class="nm-tag nm-tag--top">Top Level</span>
                <span class="nm-row__path">{{ item.route }}</span>
                <span class="nm-row__page-cell">
                  <span class="nm-tag nm-tag--page" :class="getPageTagClass(item.linkedPage || item.route)">{{ item.linkedPage || getPageLabel(item.route) }}</span>
                </span>
                <span v-if="item.children?.length" class="material-symbols-rounded nm-row__chevron" :class="{ 'nm-row__chevron--open': expandedItems.has(item.id) }">chevron_right</span>
                <button type="button" class="nm-icon-btn" @click.stop="showNavActions(i, $event)">
                  <span class="material-symbols-rounded">more_vert</span>
                </button>
              </div>
              <!-- 二级菜单行（indent 24px 缩进） -->
              <Transition name="nm-sub-list">
                <div v-if="expandedItems.has(item.id) && item.children?.length" class="nm-sub-list">
                  <div
                    v-for="(sub, j) in item.children"
                    :key="sub.id"
                    class="nm-row nm-row--sub"
                    :class="{ 'nm-row--selected': isSubSelected(i, j) }"
                    @click="selectSub(i, j)"
                    draggable="true"
                    @dragstart="onDragStartSub(i, j, $event)"
                    @dragend="onDragEnd"
                    @dragover="onDragOverSub(i, j, $event)"
                    @drop="onDropSub(i, j, $event)"
                  >
                    <span class="nm-row__indent"></span>
                    <span class="material-symbols-rounded nm-row__drag">drag_indicator</span>
                    <span class="nm-row__icon-cell nm-row__icon-cell--sub"><span class="material-symbols-rounded nm-row__icon">{{ sub.icon || 'article' }}</span></span>
                    <span class="nm-row__name nm-row__name--sub">{{ sub.label }}</span>
                    <span class="nm-tag nm-tag--sub">Sub Menu</span>
                    <span class="nm-row__path">{{ sub.route }}</span>
                    <span class="nm-row__page-cell">
                      <span class="nm-tag nm-tag--page" :class="getPageTagClass(sub.linkedPage || sub.route)">{{ sub.linkedPage || getPageLabel(sub.route) }}</span>
                    </span>
                    <button type="button" class="nm-icon-btn" @click.stop="showSubActions(i, j, $event)">
                      <span class="material-symbols-rounded">more_vert</span>
                    </button>
                  </div>
                </div>
              </Transition>
            </div>
          </div>

          <!-- 空状态 -->
          <div v-else class="nm-empty">
            <span class="material-symbols-rounded">menu</span>
            <p>No navigation items yet</p>
          </div>

          <!-- 提示栏 -->
          <div class="nm-tip">
            <span class="material-symbols-rounded">info</span>
            <span>Tip: Drag and drop to reorder menu items. Changes are auto-saved.</span>
          </div>
        </div>

        <!-- ======== 右面板：编辑侧栏 ======== -->
        <div v-if="editTarget" class="nm-edit-panel">
          <!-- 编辑头部 -->
          <div class="nm-edit-header">
            <div class="nm-edit-header__left">
              <span class="material-symbols-rounded nm-edit-header__icon">edit_square</span>
              <div>
                <h3>Edit Menu Item</h3>
                <span class="nm-edit-header__subtitle">{{ editTarget.isSub ? 'Sub Menu' : 'Top Level Menu' }}</span>
              </div>
            </div>
            <div class="nm-edit-header__right">
              <button type="button" class="nm-icon-btn" @click="onDeleteEditTarget" title="Delete">
                <span class="material-symbols-rounded">delete</span>
              </button>
              <button type="button" class="nm-icon-btn" @click="closeEditPanel" title="Close">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
          </div>

          <!-- 编辑表单 -->
          <form class="nm-edit-form" @submit.prevent>
            <!-- Menu Name -->
            <div class="nm-field-group">
              <label class="nm-field-label">Menu Name *</label>
              <input
                type="text"
                class="nm-input"
                :value="editForm.label"
                @input="editForm.label = $event.target.value"
              />
            </div>

            <!-- Icon -->
            <div class="nm-icon-field">
              <label class="nm-field-label">Icon</label>
              <div class="nm-icon-field__row">
                <span class="material-symbols-rounded nm-icon-preview">{{ editForm.icon }}</span>
                <button type="button" class="nm-btn nm-btn--outlined nm-btn--sm" @click="toggleIconPicker">
                  <span class="material-symbols-rounded">image</span>
                  Change Icon
                </button>
              </div>
              <IconPicker
                v-if="showIconPicker"
                :modelValue="editForm.icon"
                @update:modelValue="onPickIcon"
                class="nm-icon-picker"
              />
            </div>

            <!-- Relative Path -->
            <div class="nm-field-group">
              <label class="nm-field-label">Relative Path *</label>
              <input
                type="text"
                class="nm-input"
                :value="editForm.route"
                @input="editForm.route = $event.target.value"
              />
              <span class="nm-field-hint">The relative path on your blog</span>
            </div>

            <!-- Linked Page -->
            <div class="nm-field-group">
              <label class="nm-field-label">Linked Page *</label>
              <div class="nm-select-wrapper">
                <button type="button" class="nm-select" :class="{ 'nm-select--open': linkedPageOpen }" @click="linkedPageOpen = !linkedPageOpen">
                  <span :class="{ 'nm-select__placeholder': !editForm.linkedPage }">{{ editForm.linkedPage || 'Select the page this menu links to' }}</span>
                  <span class="material-symbols-rounded nm-select__arrow">expand_more</span>
                </button>
                <Transition name="nm-dropdown">
                  <div v-if="linkedPageOpen" class="nm-dropdown">
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Home Page' }" @click="onLinkedPageChange('Home Page'); linkedPageOpen = false">Home Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Posts List Page' }" @click="onLinkedPageChange('Posts List Page'); linkedPageOpen = false">Posts List Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Projects Page' }" @click="onLinkedPageChange('Projects Page'); linkedPageOpen = false">Projects Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Projects List Page' }" @click="onLinkedPageChange('Projects List Page'); linkedPageOpen = false">Projects List Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'About Page' }" @click="onLinkedPageChange('About Page'); linkedPageOpen = false">About Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Blog Archive Page' }" @click="onLinkedPageChange('Blog Archive Page'); linkedPageOpen = false">Blog Archive Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Contact Page' }" @click="onLinkedPageChange('Contact Page'); linkedPageOpen = false">Contact Page</button>
                    <button type="button" class="nm-dropdown__item" :class="{ 'nm-dropdown__item--active': editForm.linkedPage === 'Custom Page' }" @click="onLinkedPageChange('Custom Page'); linkedPageOpen = false">Custom Page</button>
                  </div>
                </Transition>
              </div>
              <span class="nm-field-hint">Select the page this menu links to</span>
            </div>

            <!-- Order -->
            <div class="nm-field-group">
              <label class="nm-field-label">Order</label>
              <input
                type="number"
                class="nm-input nm-input--small"
                min="0"
                :value="editForm.sortOrder"
                @input="editForm.sortOrder = Math.max(0, parseInt($event.target.value) || 0)"
              />
              <span class="nm-field-hint">Lower numbers appear higher</span>
            </div>

            <!-- 二级菜单常驻（仅一级菜单显示） -->
            <label v-if="!editTarget.isSub" class="nm-switch-field" @click.prevent="editForm.persistent = !editForm.persistent">
              <button
                type="button"
                class="nm-toggle"
                :class="{ 'nm-toggle--on': editForm.persistent }"
                @click.stop
              ><span class="nm-toggle__handle"></span></button>
              <span>Sub-menu stays visible on wide screens</span>
            </label>

            <!-- Sub Menus（仅一级菜单显示） -->
            <div v-if="!editTarget.isSub && editForm.subMenus?.length" class="nm-edit-subs">
              <div class="nm-edit-subs-header">
                <h4>Sub Menus</h4>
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
                    @click.stop="toggleSubInEdit(j)"
                  ><span class="nm-toggle__handle"></span></button>
                  <button type="button" class="nm-icon-btn" @click.stop="showSubActionsFromEdit(j, $event)">
                    <span class="material-symbols-rounded">more_vert</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Add Sub Menu（仅一级菜单） -->
            <button
              v-if="!editTarget.isSub"
              class="nm-btn nm-btn--primary nm-add-sub-btn"
              @click="addSubFromEdit"
            >
              <span class="material-symbols-rounded">add</span>
              Add Sub Menu
            </button>
          </form>
        </div>

        <!-- 无选中项时的占位面板 -->
        <div v-else class="nm-edit-panel nm-edit-panel--empty">
          <div class="nm-empty-state">
            <span class="material-symbols-rounded nm-empty-state__icon">edit_note</span>
            <p class="nm-empty-state__title">No item selected</p>
            <p class="nm-empty-state__desc">Select a menu item from the list to edit its properties</p>
          </div>
        </div>
      </div>
    </div>

    <!-- ======== 删除确认对话框 ======== -->
    <div v-if="showDeleteConfirm" class="nm-dialog-overlay" @click.self="showDeleteConfirm = false">
      <div class="nm-dialog">
        <h3 class="nm-dialog__title">Confirm Delete</h3>
        <p class="nm-dialog__body">{{ deleteConfirmMessage }}</p>
        <div class="nm-dialog__actions">
          <button class="nm-btn nm-btn--outlined" @click="showDeleteConfirm = false">Cancel</button>
          <button class="nm-btn nm-btn--danger" @click="onConfirmDelete" :disabled="saving">Delete</button>
        </div>
      </div>
    </div>

    <!-- ======== 操作菜单（弹出层） ======== -->
    <div
      v-if="contextMenu.visible"
      class="nm-context-menu"
      :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }"
      @click="contextMenu.visible = false"
    >
      <button v-if="contextMenu.type === 'nav'" class="nm-ctx-item" @click="onMoveUp">
        <span class="material-symbols-rounded">arrow_upward</span> Move Up
      </button>
      <button v-if="contextMenu.type === 'nav'" class="nm-ctx-item" @click="onMoveDown">
        <span class="material-symbols-rounded">arrow_downward</span> Move Down
      </button>
      <button v-if="contextMenu.type === 'sub'" class="nm-ctx-item" @click="onMoveSubUp">
        <span class="material-symbols-rounded">arrow_upward</span> Move Up
      </button>
      <button v-if="contextMenu.type === 'sub'" class="nm-ctx-item" @click="onMoveSubDown">
        <span class="material-symbols-rounded">arrow_downward</span> Move Down
      </button>
      <button class="nm-ctx-item nm-ctx-item--danger" @click="onContextDelete">
        <span class="material-symbols-rounded">delete</span> Delete
      </button>
    </div>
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
import IconPicker from './IconPicker.vue'
import '@material/web/progress/linear-progress'

const props = defineProps({ token: { type: String, required: true } })

// ===== 共享加载控制器 =====
const loader = useAdminLoader()

const {
  navItems: getNavItems,
  optimisticAdd,
  optimisticUpdate,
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
const operationMessage = ref('')
const operationError = ref(false)
const activeTab = ref('structure')
const lastSavedAt = ref(null)
const lastSavedText = computed(() => {
  if (!lastSavedAt.value) return ''
  const diff = Math.floor((Date.now() - lastSavedAt.value) / 60000)
  if (diff < 1) return 'Last saved just now'
  if (diff < 60) return `Last saved ${diff} min ago`
  return `Last saved ${Math.floor(diff / 60)} hr ago`
})

// 定期刷新 last saved 文字
setInterval(() => { /* trigger reactivity */ lastSavedAt.value = lastSavedAt.value }, 30000)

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
    () => refreshNavItems(),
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

// ===== 操作提示 =====
let noticeTimer = null
function showNotice(msg, isError = false) {
  operationMessage.value = msg
  operationError.value = isError
  if (!isError) lastSavedAt.value = Date.now()
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { operationMessage.value = '' }, 4000)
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

function selectTop(i) {
  const item = navItems.value[i]
  editTarget.value = { type: 'nav', p: i, isSub: false }
  Object.assign(editForm, {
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

function selectSub(i, j) {
  const sub = navItems.value[i]?.children?.[j]
  if (!sub) return
  editTarget.value = { type: 'sub', p: i, s: j, isSub: true }
  Object.assign(editForm, {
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

function closeEditPanel() {
  editTarget.value = null
  showIconPicker.value = false
  autoSaveEditForm()
}

// ===== 页面标签 =====
const PAGE_MAP = {
  '/': 'Home Page',
  '/blog': 'Blog Archive Page',
  '/about': 'About Page',
  '/projects': 'Projects Page',
  '/contact': 'Contact Page',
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
  await onMoveSub(i, from, j)
  // 更新编辑面板索引
  if (editTarget.value?.type === 'sub' && editTarget.value.p === i) {
    if (editTarget.value.s === from) editTarget.value.s = j
    else if (editTarget.value.s === j) editTarget.value.s = from
  }
}

// ===== 自动保存 =====
let saveTimer = null

function autoSaveEditForm() {
  if (!editTarget.value) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => doSaveEditForm(), 800)
}

async function doSaveEditForm() {
  if (!editTarget.value || saving.value) return
  const token = props.token
  if (!token) return

  saving.value = true
  try {
    if (editTarget.value.type === 'nav') {
      const item = navItems.value[editTarget.value.p]
      const docId = item._documentId
      if (docId) {
        await updateNavItemApi(token, docId, {
          title: editForm.label,
          icon: editForm.icon,
          route: editForm.route,
          navId: item.id,
          persistent: editForm.persistent,
          linkedPage: editForm.linkedPage,
          sortOrder: editForm.sortOrder,
        })
        optimisticUpdate(editTarget.value.p, {
          label: editForm.label,
          icon: editForm.icon,
          route: editForm.route,
          id: item.id,
          persistent: editForm.persistent,
          linkedPage: editForm.linkedPage,
        })
      }
    } else if (editTarget.value.type === 'sub') {
      const pIdx = editTarget.value.p
      const sIdx = editTarget.value.s
      const subItem = navItems.value[pIdx]?.children?.[sIdx]
      const docId = subItem?._documentId
      if (docId) {
        await updateNavItemApi(token, docId, {
          title: editForm.label,
          icon: editForm.icon || 'article',
          route: editForm.route,
          navId: subItem.id,
          persistent: editForm.persistent,
          linkedPage: editForm.linkedPage,
        })
        optimisticUpdateSub(pIdx, sIdx, {
          label: editForm.label,
          route: editForm.route,
          id: subItem.id,
          persistent: editForm.persistent,
          linkedPage: editForm.linkedPage,
        })
      }
    }
    await reloadNavData()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// 表单字段变化时自动保存
watch(() => [editForm.label, editForm.route, editForm.persistent, editForm.sortOrder, editForm.linkedPage], () => {
  if (editTarget.value) autoSaveEditForm()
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

// ===== 右键菜单（more_vert） =====
const contextMenu = reactive({ visible: false, x: 0, y: 0, type: '', p: -1, s: -1 })

function showNavActions(i, event) {
  event.stopPropagation()
  const rect = event.currentTarget.getBoundingClientRect()
  contextMenu.visible = true
  contextMenu.x = rect.right - 160
  contextMenu.y = rect.bottom + 4
  contextMenu.type = 'nav'
  contextMenu.p = i
  contextMenu.s = -1
}

function showSubActions(i, j, event) {
  event.stopPropagation()
  const rect = event.currentTarget.getBoundingClientRect()
  contextMenu.visible = true
  contextMenu.x = rect.right - 160
  contextMenu.y = rect.bottom + 4
  contextMenu.type = 'sub'
  contextMenu.p = i
  contextMenu.s = j
}

function hideContextMenu() {
  contextMenu.visible = false
}

// 点击外部关闭菜单和下拉
function onDocumentClick(e) {
  if (contextMenu.visible && !e.target.closest('.nm-context-menu')) {
    hideContextMenu()
  }
  if (linkedPageOpen.value && !e.target.closest('.nm-select-wrapper')) {
    linkedPageOpen.value = false
  }
  if (showIconPicker.value && !e.target.closest('.nm-icon-field')) {
    showIconPicker.value = false
  }
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onUnmounted(() => document.removeEventListener('click', onDocumentClick))

// ===== 排序操作 =====
async function onMoveUp() {
  const i = contextMenu.p
  if (i <= 0) return
  await onMoveNav(i, i - 1)
  // 更新编辑面板索引
  if (editTarget.value?.type === 'nav') {
    if (editTarget.value.p === i) editTarget.value.p = i - 1
    else if (editTarget.value.p === i - 1) editTarget.value.p = i
  }
  hideContextMenu()
}

async function onMoveDown() {
  const i = contextMenu.p
  if (i >= navItems.value.length - 1) return
  await onMoveNav(i, i + 1)
  if (editTarget.value?.type === 'nav') {
    if (editTarget.value.p === i) editTarget.value.p = i + 1
    else if (editTarget.value.p === i + 1) editTarget.value.p = i
  }
  hideContextMenu()
}

async function onMoveSubUp() {
  const { p, s } = contextMenu
  if (s <= 0) return
  await onMoveSub(p, s, s - 1)
  if (editTarget.value?.type === 'sub' && editTarget.value.p === p) {
    if (editTarget.value.s === s) editTarget.value.s = s - 1
    else if (editTarget.value.s === s - 1) editTarget.value.s = s
  }
  hideContextMenu()
}

async function onMoveSubDown() {
  const { p, s } = contextMenu
  const children = navItems.value[p]?.children || []
  if (s >= children.length - 1) return
  await onMoveSub(p, s, s + 1)
  if (editTarget.value?.type === 'sub' && editTarget.value.p === p) {
    if (editTarget.value.s === s) editTarget.value.s = s + 1
    else if (editTarget.value.s === s + 1) editTarget.value.s = s
  }
  hideContextMenu()
}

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
function onAddNav() {
  const token = props.token
  if (!token) { showNotice('未登录，请先登录', true); return }

  const newId = `nav-${Date.now()}`
  const sortOrder = navItems.value.length
  const defaultIcon = 'article'
  const defaultLabel = 'New Menu'
  const defaultRoute = '/'

  saving.value = true
  createNavItem(token, {
    title: defaultLabel,
    icon: defaultIcon,
    route: defaultRoute,
    navId: newId,
    sortOrder,
    persistent: false,
    linkedPage: '',
  }).then(result => {
    optimisticAdd({ id: newId, label: defaultLabel, icon: defaultIcon, route: defaultRoute, persistent: false, linkedPage: '', _documentId: result.documentId })
    return reloadNavData()
  }).then(() => {
    // 自动选中新添加的项
    nextTick(() => selectTop(navItems.value.length - 1))
    showNotice('菜单已创建')
  }).catch(e => {
    showNotice(parseApiError(e), true)
  }).finally(() => {
    saving.value = false
  })
}

// ===== Collapse All =====
function collapseAll() {
  expandedItems.value = new Set()
}

// ===== 添加二级菜单 =====
function onAddSubMenu() {
  // 如果有选中的一级菜单，添加到其下；否则提示先选择
  if (!editTarget.value || editTarget.value.isSub) {
    showNotice('请先选择一个一级菜单', true)
    return
  }
  addSubToParent(editTarget.value.p)
}

function addSubFromEdit() {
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
      title: 'New Sub Menu',
      icon: 'article',
      route: '/',
      navId: subNavId,
      sortOrder,
      linkedPage: '',
      parent: { connect: [parentItem._documentId] },
    })
    optimisticAddSub(pIdx, { id: subNavId, label: 'New Sub Menu', route: '/', linkedPage: '', _documentId: result.documentId })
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

function onDeleteEditTarget() {
  if (!editTarget.value) return
  if (editTarget.value.isSub) {
    removeSub(editTarget.value.p, editTarget.value.s)
  } else {
    removeNav(editTarget.value.p)
  }
}

function onContextDelete() {
  hideContextMenu()
  if (contextMenu.type === 'nav') {
    removeNav(contextMenu.p)
  } else {
    removeSub(contextMenu.p, contextMenu.s)
  }
}

function removeNav(i) {
  const item = navItems.value[i]
  deleteConfirmMessage.value = `Delete "${item?.label}"? Its sub-menus will also be removed.`
  deleteAction.value = { type: 'nav', index: i }
  showDeleteConfirm.value = true
}

function removeSub(p, s) {
  const subItem = navItems.value[p]?.children?.[s]
  deleteConfirmMessage.value = `Delete sub-menu "${subItem?.label || ''}"?`
  deleteAction.value = { type: 'sub', p, s }
  showDeleteConfirm.value = true
}

function onConfirmDelete() {
  showDeleteConfirm.value = false
  if (!deleteAction.value) return
  if (deleteAction.value.type === 'nav') {
    doRemoveNav(deleteAction.value.index)
  } else if (deleteAction.value.type === 'sub') {
    doRemoveSub(deleteAction.value.p, deleteAction.value.s)
  }
  deleteAction.value = null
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
    if (editTarget.value?.type === 'nav' && editTarget.value.p === i) closeEditPanel()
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
      closeEditPanel()
      selectTop(p)
    } else if (editTarget.value?.type === 'nav' && editTarget.value.p === p) {
      // Refresh sub-menus in edit panel
      selectTop(p)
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

// 编辑面板内二级菜单 more_vert → 弹出 context menu
function showSubActionsFromEdit(j, event) {
  if (!editTarget.value) return
  showSubActions(editTarget.value.p, j, event)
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

/* ======== 骨架屏容器 ======== */
.skeleton-container {
  max-height: 100vh;
  overflow: hidden;
}

/* ======== 骨架屏 base ======== */
.skeleton {
  background: linear-gradient(90deg, #F3F4F6 25%, #E5E7EB 50%, #F3F4F6 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s ease-in-out infinite;
  border-radius: 8px;
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton--title { border-radius: 8px; }
.skeleton--subtitle { border-radius: 6px; }
.skeleton--list-item { width: 100%; height: 56px; border-radius: 0; }
.skeleton-list .skeleton--list-item:first-child { border-radius: 8px 8px 0 0; }
.skeleton-list .skeleton--list-item:last-child { border-radius: 0 0 8px 8px; }
.skeleton-list .skeleton--list-item:only-child { border-radius: 8px; }

/* ======== 缓冲进度条 ======== */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #5538ee);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, #E5E7EB);
  transition: opacity 400ms ease-out;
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
  color: #111827;
  margin: 0 0 4px;
}

.nm-section-header p {
  font-size: 14px;
  color: #6b7280;
  margin: 0;
}

.nm-last-saved {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
}

.nm-last-saved .material-symbols-rounded {
  font-size: 14px;
  color: #039855;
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
  background: #ffffff;
  border: 1px solid #F0F0F5;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.03);
}

/* ======== 操作按钮行 ======== */
.nm-action-row {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  align-items: center;
}

/* 原生按钮（非 M3）—— 效果图 32px 高, 6px 圆角 */
.nm-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background 120ms, border-color 120ms, box-shadow 120ms;
  white-space: nowrap;
  font-family: var(--md-sys-typescale-label-large-font-family, 'Google Sans', sans-serif);
}

.nm-btn .material-symbols-rounded {
  font-size: 16px;
}

.nm-btn--primary {
  background: #5538ee;
  color: #ffffff;
  border-color: #5538ee;
}

.nm-btn--primary:hover {
  background: #4630c7;
}

.nm-btn--outlined {
  background: #ffffff;
  color: #344054;
  border-color: #D0D5DD;
}

.nm-btn--outlined:hover {
  background: #F9FAFB;
}

.nm-btn--sm {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
}

.nm-btn--danger {
  background: #B42318;
  color: #ffffff;
  border-color: #B42318;
}

.nm-btn--danger:hover {
  background: #9a1d14;
}

.nm-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 原生图标按钮（非 M3 md-icon-button）—— 居中图标 */
.nm-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: #64748B;
  transition: background 120ms;
  padding: 0;
  flex-shrink: 0;
}

.nm-icon-btn:hover {
  background: #F0F0F5;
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
  color: #64748B;
  margin-left: auto;
  white-space: nowrap;
}

.nm-reorder-hint .material-symbols-rounded {
  font-size: 16px;
  color: #64748B;
}

/* ======== 菜单列表 ======== */
.nm-menu-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 一级菜单行：无缩进，8 列（+chevron） */
.nm-row--top {
  display: grid;
  grid-template-columns: 40px 40px 2fr 90px 2fr 140px 20px 32px;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms, box-shadow 120ms;
  position: relative;
  min-height: 56px;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.03);
  border: 1px solid #F1F5F9;
}

.nm-row--top.nm-row--selected {
  border-color: transparent;
}

/* 二级菜单行：24px 缩进 + 8 列 = 9 列 */
.nm-row--sub {
  display: grid;
  grid-template-columns: 24px 40px 40px 2fr 90px 2fr 140px 32px;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms, box-shadow 120ms;
  position: relative;
  min-height: 48px;
  background: #ffffff;
  border: 1px solid #F1F5F9;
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
.nm-row__chevron {
  font-size: 16px;
  color: #94A3B8;
  transition: transform 200ms;
  justify-self: center;
}

.nm-row__chevron--open {
  transform: rotate(90deg);
}

/* 所有行共享样式 */
.nm-row {
  cursor: pointer;
  transition: background 120ms, box-shadow 120ms;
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
  background: #F8F8FC;
}

.nm-row--selected {
  background: #EEF2FF !important;
  box-shadow: inset 3px 0 0 #5538ee;
  padding-left: 13px;
}

/* 二级菜单缩进指示符 */
.nm-row__indent {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #D0D5DD;
  font-size: 16px;
}

/* 拖拽手柄 */
.nm-row__drag {
  font-size: 20px;
  color: #94A3B8;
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
  color: #5538ee;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #EEF2FF;
}

/* 菜单名称 */
.nm-row__name {
  font-size: 14px;
  font-weight: 500;
  color: #1E293B;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

/* 路径：固定80px列，左对齐，grid gap 控制间距 */
.nm-row__path {
  font-family: 'Google Sans Mono', monospace;
  font-size: 12px;
  color: #94A3B8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ======== 自定义 Toggle 开关（非 M3） ======== */
/* 效果图规格：40×20px 轨道, 圆角 10px, off=#E4E7EC, on=#5538ee, 把手 16px 白色圆 */
.nm-toggle {
  position: relative;
  width: 40px;
  height: 20px;
  border-radius: 10px;
  background: #D0D5DD;
  border: none;
  padding: 2px;
  cursor: pointer;
  transition: background 200ms;
  box-sizing: border-box;
  flex-shrink: 0;
}

.nm-toggle--on {
  background: #5538ee;
}

.nm-toggle__handle {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 200ms;
  box-shadow: 0 1px 3px rgba(0,0,0,0.15);
}

.nm-toggle--on .nm-toggle__handle {
  transform: translateX(20px);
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
  border-radius: 9999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: #EEF2FF;
  color: #5538ee;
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
  border-radius: 9999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: #ECFDF3;
  color: #027A48;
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
  border-radius: 9999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: #EEF2FF;
  color: #5538ee;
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
  border-radius: 9999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: #F3F4F6;
  color: #374151;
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
  color: #64748B;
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
  background: #EEF2FF;
  border-radius: 8px;
  font-size: 13px;
  color: #64748B;
}

.nm-tip .material-symbols-rounded {
  font-size: 16px;
  flex-shrink: 0;
  color: #5538ee;
}

/* ======== 右面板：编辑侧栏（独立卡片，高度自适应） ======== */
.nm-edit-panel {
  flex: 0 0 320px;
  min-width: 280px;
  max-width: 360px;
  background: #ffffff;
  border: 1px solid #F0F0F5;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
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
  color: #667085;
  opacity: 0.3;
  margin-bottom: 4px;
}

.nm-empty-state__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 500;
  color: #101828;
  margin: 0;
}

.nm-empty-state__desc {
  font-size: 13px;
  color: #667085;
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
  color: #5538ee;
  margin-top: 2px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #EEF2FF;
}

.nm-edit-header h3 {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.nm-edit-header__subtitle {
  font-size: 12px;
  color: #6b7280;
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
  color: #101828;
  background: #ffffff;
  border: 1px solid #D0D5DD;
  border-radius: 8px;
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
}

.nm-input:focus {
  border-color: #5538ee;
  box-shadow: 0 0 0 3px rgba(85,56,238,0.1);
}

.nm-input--small {
  max-width: 120px;
}

.nm-field-label {
  font-size: 12px;
  font-weight: 500;
  color: #344054;
  display: block;
  margin-bottom: 6px;
}

.nm-field-hint {
  font-size: 12px;
  color: #94A3B8;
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
  color: #101828;
  background: #ffffff;
  border: 1px solid #D0D5DD;
  border-radius: 8px;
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
  border-color: #5538ee;
  box-shadow: 0 0 0 3px rgba(85,56,238,0.1);
}

.nm-select__placeholder {
  color: #98A2B3;
}

.nm-select__arrow {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 20px;
  color: #667085;
  transition: transform 200ms;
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
  background: #ffffff;
  border: 1px solid #E4E7EC;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(16,24,40,0.12);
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
  color: #344054;
  background: none;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  transition: background 120ms;
}

.nm-dropdown__item:hover {
  background: #F9FAFB;
}

.nm-dropdown__item--active {
  background: #EEF2FF;
  color: #5538ee;
}

/* 下拉过渡动画 */
.nm-dropdown-enter-active {
  transition: opacity 150ms cubic-bezier(0.2, 0, 0, 1), transform 150ms cubic-bezier(0.2, 0, 0, 1);
}

.nm-dropdown-leave-active {
  transition: opacity 100ms cubic-bezier(0.2, 0, 0, 1), transform 100ms cubic-bezier(0.2, 0, 0, 1);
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
  transition: opacity 200ms cubic-bezier(0.2, 0, 0, 1), max-height 200ms cubic-bezier(0.2, 0, 0, 1);
  overflow: hidden;
}

.nm-sub-list-leave-active {
  transition: opacity 150ms cubic-bezier(0.2, 0, 0, 1), max-height 150ms cubic-bezier(0.2, 0, 0, 1);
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
  color: #5538ee;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #EEF2FF;
}

.nm-icon-picker {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 100;
  background: #ffffff;
  border: 1px solid #E4E7EC;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(16,24,40,0.12);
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
  color: #344054;
}

/* ======== 二级菜单列表 ======== */
.nm-edit-subs {
  border-top: 1px solid #E4E7EC;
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
  color: #344054;
  margin: 0;
}

.nm-badge {
  background: #5538ee;
  color: white;
  font-size: 11px;
  font-weight: 500;
  min-width: 16px;
  height: 16px;
  border-radius: 8px;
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
  border: 1px solid #E4E7EC;
  border-radius: 8px;
  transition: background 120ms;
}

.nm-sub-row:hover {
  background: #F9FAFB;
}

.nm-sub-row__drag {
  font-size: 16px;
  color: #D0D5DD;
  cursor: grab;
}

.nm-sub-row__name {
  flex: 1;
  font-size: 14px;
  color: #344054;
}

.nm-add-sub-btn {
  margin-top: 12px;
  width: 100%;
  justify-content: center;
}

/* ======== 自定义对话框 ======== */
.nm-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(52, 64, 84, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nm-dialog {
  background: #ffffff;
  border-radius: 12px;
  padding: 24px;
  min-width: 360px;
  max-width: 420px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.15);
}

.nm-dialog__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: #101828;
  margin: 0 0 8px;
}

.nm-dialog__body {
  font-size: 14px;
  color: #667085;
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
  font-size: 13px;
  color: #344054;
}

.operation-notice--error .operation-notice__text {
  color: #991b1b;
}

/* ======== 右键菜单 ======== */
.nm-context-menu {
  position: fixed;
  z-index: 1000;
  background: #ffffff;
  border: 1px solid #E4E7EC;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.12);
  padding: 4px 0;
  min-width: 160px;
}

.nm-ctx-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 16px;
  background: none;
  border: none;
  font-size: 14px;
  color: #344054;
  cursor: pointer;
  text-align: left;
  font-family: var(--md-sys-typescale-body-large-font-family);
}

.nm-ctx-item:hover {
  background: #F9FAFB;
}

.nm-ctx-item .material-symbols-rounded {
  font-size: 18px;
  color: #667085;
}

.nm-ctx-item--danger {
  color: #B42318;
}

.nm-ctx-item--danger:hover {
  background: #FEF2F2;
}

.nm-ctx-item--danger .material-symbols-rounded {
  color: #B42318;
}

/* ======== fadeIn 动画 ======== */
.content-fadein {
  animation: admin-fadein 200ms linear 200ms both;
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
  background: #0F172A;
}

:global([data-theme="dark"] .skeleton) {
  background: linear-gradient(90deg, #1E293B 25%, #334155 50%, #1E293B 75%);
  background-size: 200% 100%;
}

:global([data-theme="dark"] .nm-list-panel) {
  background: #1E293B;
  border-color: #334155;
}

:global([data-theme="dark"] .nm-edit-panel) {
  background: #1E293B;
  border-color: #334155;
  box-shadow: 0 4px 24px rgba(0,0,0,0.3);
}

:global([data-theme="dark"] .nm-section-header h2) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-section-header p) {
  color: #94A3B8;
}

:global([data-theme="dark"] .nm-row--top),
:global([data-theme="dark"] .nm-row--sub) {
  background: #1E293B;
  box-shadow: none;
  border-color: #334155;
}

:global([data-theme="dark"] .nm-row:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-row--selected) {
  background: #312e81 !important;
  box-shadow: inset 3px 0 0 #818cf8;
  border-color: transparent;
}

:global([data-theme="dark"] .nm-row__chevron) {
  color: #94A3B8;
}

:global([data-theme="dark"] .nm-sub-list) {
  border-left-color: #334155;
}

:global([data-theme="dark"] .nm-tag--top),
:global([data-theme="dark"] .nm-tag--sub) {
  background: #312e81;
  color: #a5b4fc;
}

:global([data-theme="dark"] .nm-tag--page) {
  background: #064e3b;
  color: #6ee7b7;
}

:global([data-theme="dark"] .nm-tag--list) {
  background: #312e81;
  color: #a5b4fc;
}

:global([data-theme="dark"] .nm-tag--custom) {
  background: #374151;
  color: #d1d5db;
}

:global([data-theme="dark"] .nm-row__path) {
  color: #64748B;
}

:global([data-theme="dark"] .nm-row__name) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-row__drag) {
  color: #475569;
}

:global([data-theme="dark"] .nm-toggle) {
  background: #475569;
}

:global([data-theme="dark"] .nm-toggle--on) {
  background: #5538ee;
}

:global([data-theme="dark"] .nm-ctx-item:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-icon-picker) {
  background: #1E293B;
  border-color: #334155;
}

:global([data-theme="dark"] .nm-sub-row) {
  border-color: #334155;
  background: #1E293B;
}

:global([data-theme="dark"] .nm-sub-row:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-sub-row__name) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-tip) {
  background: #312e81;
  border: none;
  color: #94A3B8;
}

:global([data-theme="dark"] .nm-tip .material-symbols-rounded) {
  color: #818cf8;
}

:global([data-theme="dark"] .operation-notice) {
  background: #064E3B;
}

:global([data-theme="dark"] .operation-notice--error) {
  background: #450A0A;
}

:global([data-theme="dark"] .nm-edit-header h3),
:global([data-theme="dark"] .nm-field-label) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-edit-header__subtitle),
:global([data-theme="dark"] .nm-field-hint) {
  color: #64748B;
}

:global([data-theme="dark"] .nm-select) {
  background: #1E293B;
  border-color: #334155;
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-select__placeholder) {
  color: #475569;
}

:global([data-theme="dark"] .nm-select__arrow) {
  color: #64748B;
}

:global([data-theme="dark"] .nm-dropdown) {
  background: #1E293B;
  border-color: #334155;
  box-shadow: 0 8px 24px rgba(0,0,0,0.4);
}

:global([data-theme="dark"] .nm-dropdown__item) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-dropdown__item:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-dropdown__item--active) {
  background: #312e81;
  color: #a5b4fc;
}

:global([data-theme="dark"] .nm-input) {
  background: #1E293B;
  border-color: #334155;
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-input:focus) {
  border-color: #818cf8;
  box-shadow: 0 0 0 3px rgba(129,140,248,0.2);
}

:global([data-theme="dark"] .nm-edit-subs) {
  border-top-color: #334155;
}

:global([data-theme="dark"] .nm-edit-subs-header h4) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-sub-row__drag) {
  color: #475569;
}

:global([data-theme="dark"] .nm-context-menu) {
  background: #1E293B;
  border-color: #334155;
}

:global([data-theme="dark"] .nm-ctx-item) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-ctx-item:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-btn--primary) {
  background: #5538ee;
  border-color: #5538ee;
}

:global([data-theme="dark"] .nm-btn--outlined) {
  background: #1E293B;
  color: #F1F5F9;
  border-color: #334155;
}

:global([data-theme="dark"] .nm-btn--outlined:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-icon-btn) {
  color: #64748B;
}

:global([data-theme="dark"] .nm-icon-btn:hover) {
  background: #334155;
}

:global([data-theme="dark"] .nm-dialog-overlay) {
  background: rgba(0,0,0,0.5);
}

:global([data-theme="dark"] .nm-dialog) {
  background: #1E293B;
  border: 1px solid #334155;
}

:global([data-theme="dark"] .nm-dialog__title) {
  color: #F1F5F9;
}

:global([data-theme="dark"] .nm-dialog__body) {
  color: #94A3B8;
}

:global([data-theme="dark"] .nm-last-saved) {
  color: #94A3B8;
}

:global([data-theme="dark"] .nm-empty) {
  color: #64748B;
}

:global([data-theme="dark"] .nm-edit-header__icon) {
  background: #312e81;
  color: #a5b4fc;
}

:global([data-theme="dark"] .nm-icon-preview) {
  background: #312e81;
  color: #a5b4fc;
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
    max-width: none;
    width: 100%;
    position: static;
    max-height: none;
  }

  .nm-row--top {
    grid-template-columns: 32px 32px 2fr 70px 2fr 120px 20px 28px;
    min-height: 44px;
    gap: 8px;
    padding: 6px 12px;
  }

  .nm-row--sub {
    grid-template-columns: 16px 32px 32px 2fr 70px 2fr 120px 28px;
    min-height: 44px;
    gap: 8px;
    padding: 6px 12px;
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
    grid-template-columns: 24px 24px 1fr auto auto 20px;
    min-height: 40px;
    gap: 4px;
    padding: 4px 8px;
  }

  .nm-row--sub {
    grid-template-columns: 16px 24px 24px 1fr auto auto;
    min-height: 40px;
    gap: 4px;
    padding: 4px 8px;
  }

  /* 隐藏路径、type tag */
  .nm-row__path,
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
</style>
