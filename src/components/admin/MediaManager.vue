<template>
  <div class="media-manager">
    <!-- ======== 缓冲进度条 ======== -->
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <!-- ======== 骨架屏 ======== -->
    <div v-if="!loader.dataLoaded.value" class="mm-skeleton">
      <div class="mm-skeleton__header"></div>
      <div class="mm-skeleton__upload"></div>
      <div class="mm-skeleton__grid">
        <div class="mm-skeleton__thumb" v-for="i in 8" :key="i"></div>
      </div>
    </div>

    <!-- ======== 加载失败 ======== -->
    <div v-else-if="loader.loadError.value" class="mm-load-error" role="alert">
      <span class="material-symbols-rounded">cloud_off</span>
      <h1>媒体库加载失败</h1>
      <p>{{ mediaErrorMessage(loader.loadError.value) }}</p>
      <button type="button" class="mm-btn mm-btn--filled" @click="loadFiles">
        <span class="material-symbols-rounded">refresh</span>
        <span>重新加载</span>
      </button>
    </div>

    <!-- ======== 真实内容 ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <!-- 顶部操作栏 -->
      <div class="mm-header">
        <div class="mm-header__title-area">
          <h1 class="mm-header__title">媒体库</h1>
          <span class="mm-header__count">{{ fileCountLabel }}</span>
        </div>
        <div class="mm-header__actions">
          <div class="mm-search">
            <span class="material-symbols-rounded mm-search__icon">search</span>
            <input
              v-model="searchQuery"
              class="mm-search__input"
              type="text"
              aria-label="搜索媒体文件"
              placeholder="搜索文件…"
            />
          </div>
          <button type="button" class="mm-btn mm-btn--filled" @click="triggerUpload">
            <span class="material-symbols-rounded">upload</span>
            <span>上传文件</span>
          </button>
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            multiple
            style="display: none;"
            @change="onFilesSelected"
          />
        </div>
      </div>

      <div v-if="refreshError" class="mm-refresh-error" role="alert">
        <span class="material-symbols-rounded">error</span>
        <span>{{ refreshError }}</span>
        <button type="button" class="mm-btn mm-btn--text" @click="retryRefresh">重新加载</button>
      </div>

      <!-- 拖拽上传区 -->
      <div
        class="mm-dropzone"
        :class="{ 'mm-dropzone--dragover': isDragOver }"
        @dragover.prevent="isDragOver = true"
        @dragleave.prevent="isDragOver = false"
        @drop.prevent="onDrop"
        @click="triggerUpload"
        @keydown.enter.prevent="triggerUpload"
        @keydown.space.prevent="triggerUpload"
        role="button"
        tabindex="0"
        aria-label="上传媒体文件"
      >
        <div v-if="uploadingCount > 0" class="mm-dropzone__uploading">
          <span class="material-symbols-rounded mm-spin">progress_activity</span>
          <span>正在上传 {{ uploadingCount }} 个文件…</span>
        </div>
        <div v-else class="mm-dropzone__hint">
          <span class="material-symbols-rounded">cloud_upload</span>
          <span>拖拽文件到此处，或点击选择文件</span>
        </div>
      </div>

      <!-- 文件网格 -->
      <div v-if="filteredFiles.length > 0" class="mm-grid">
        <div
          v-for="file in filteredFiles"
          :key="file.documentId || file.id"
          class="mm-card"
        >
          <div class="mm-card__thumb">
            <img
              v-if="file.url && !file._error"
              :src="resolveUrl(file.url)"
              :alt="file.name"
              loading="lazy"
              @error="onImageError(file)"
            />
            <div v-else class="mm-card__thumb-placeholder">
              <span class="material-symbols-rounded">broken_image</span>
            </div>
          </div>
          <div class="mm-card__info">
            <span class="mm-card__name" :title="file.name">{{ file.name }}</span>
            <span class="mm-card__meta">{{ formatSize(file.size) }}</span>
          </div>
          <button
            class="mm-card__delete"
            @click.stop="confirmDelete(file)"
            type="button"
            :aria-label="`删除文件：${file.name}`"
          >
            <span class="material-symbols-rounded">delete</span>
          </button>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else class="mm-empty">
        <span class="material-symbols-rounded mm-empty__icon">image_not_supported</span>
        <p class="mm-empty__text">{{ searchQuery ? '未找到匹配的文件' : '媒体库为空，点击上传按钮添加文件' }}</p>
      </div>
    </div>

    <!-- 删除确认对话框：原生 M3 焦点圈定、Escape 与焦点恢复 -->
    <md-dialog
      class="mm-delete-dialog"
      :open="Boolean(deleteTarget)"
      aria-labelledby="mm-delete-title"
      @closed="closeDeleteDialog"
    >
      <div slot="headline" id="mm-delete-title" class="mm-dialog__headline">删除文件</div>
      <div slot="content" class="mm-dialog__content">
        确定删除文件「{{ deleteTarget?.name }}」？此操作不可撤销。
      </div>
      <div slot="actions" class="mm-dialog__actions">
        <button type="button" class="mm-btn mm-btn--text" @click="closeDeleteDialog">取消</button>
        <button
          type="button"
          class="mm-btn mm-btn--filled mm-btn--danger"
          :disabled="deleting"
          :aria-label="deleting ? '删除中' : '删除'"
          @click="doDelete"
        >
          <span v-if="deleting" class="material-symbols-rounded mm-spin">progress_activity</span>
          <span v-else class="material-symbols-rounded">delete</span>
          <span>{{ deleting ? '删除中…' : '删除' }}</span>
        </button>
      </div>
    </md-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { useAdminToast } from '@/composables/useAdminToast'
import { AuthExpiredError } from '@/services/articleService'
import '@material/web/progress/linear-progress'
import '@material/web/dialog/dialog'

const props = defineProps({ token: { type: String, required: true } })

const loader = useAdminLoader()
const { showToast } = useAdminToast()

const files = ref([])
const searchQuery = ref('')
const isDragOver = ref(false)
const uploadingCount = ref(0)
const fileInput = ref(null)
const deleteTarget = ref(null)
const deleting = ref(false)
const refreshError = ref('')

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api').replace(/\/api$/, '')
const UPLOAD_URL = `${API_BASE}/upload`
const FILES_URL = `${API_BASE}/upload/files`

const filteredFiles = computed(() => {
  if (!searchQuery.value.trim()) return files.value
  const q = searchQuery.value.toLowerCase()
  return files.value.filter(f => f.name?.toLowerCase().includes(q))
})

const fileCountLabel = computed(() => {
  if (!searchQuery.value.trim()) return `${files.value.length} 个文件`
  return `找到 ${filteredFiles.value.length} / ${files.value.length} 个文件`
})

function resolveUrl(url) {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_BASE}${url}`
}

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

// ===== 数据加载 =====
let filesRequestVersion = 0

function checkMediaResponse(res, action) {
  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('auth:expired'))
    throw new AuthExpiredError()
  }
  if (!res.ok) throw new Error(`${action} (${res.status})`)
}

function mediaErrorMessage(error) {
  if (error instanceof AuthExpiredError) return '登录已过期，请重新登录'
  const message = error?.message || ''
  if (message.includes('Failed to fetch') || message.includes('NetworkError')) return '网络连接失败，请检查网络后重试'
  return message || '操作失败，请稍后重试'
}

async function fetchFiles() {
  const version = ++filesRequestVersion
  try {
    const res = await fetch(FILES_URL, {
      headers: { Authorization: `Bearer ${props.token}` },
    })
    checkMediaResponse(res, '加载失败')
    const data = await res.json()
    const items = Array.isArray(data) ? data : (data.results || data.data || [])
    return { items: Array.isArray(items) ? items : [], version }
  } catch (error) {
    error.mediaRequestVersion = version
    throw error
  }
}

function applyFetchedFiles(result) {
  if (result.version !== filesRequestVersion) return
  files.value = result.items
  refreshError.value = ''
}

function loadFiles() {
  refreshError.value = ''
  return loader.loadCustom(fetchFiles, applyFetchedFiles, () => false)
}

async function refreshFiles() {
  try {
    const result = await fetchFiles()
    applyFetchedFiles(result)
  } catch (error) {
    if (error.mediaRequestVersion === filesRequestVersion) {
      refreshError.value = `媒体列表刷新失败：${mediaErrorMessage(error)}`
      throw error
    }
  }
}

async function retryRefresh() {
  try {
    await refreshFiles()
    showToast('媒体列表已刷新', 'success')
  } catch { /* 保留可见错误与重试入口 */ }
}

onMounted(loadFiles)

// ===== 上传 =====
function triggerUpload() {
  fileInput.value?.click()
}

async function onFilesSelected(event) {
  const selected = Array.from(event.target.files || [])
  if (selected.length === 0) return
  await uploadFiles(selected)
  if (fileInput.value) fileInput.value.value = ''
}

function onDrop(event) {
  isDragOver.value = false
  const dropped = Array.from(event.dataTransfer?.files || [])
  if (dropped.length === 0) return
  uploadFiles(dropped)
}

async function uploadFiles(fileList) {
  uploadingCount.value += fileList.length
  let success = 0
  let failed = 0

  for (const file of fileList) {
    try {
      const formData = new FormData()
      formData.append('files', file)
      const res = await fetch(UPLOAD_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${props.token}` },
        body: formData,
      })
      checkMediaResponse(res, '上传失败')
      success++
    } catch (e) {
      console.error('[MediaManager] 上传失败:', file.name, e.message)
      failed++
    } finally {
      uploadingCount.value = Math.max(0, uploadingCount.value - 1)
    }
  }

  if (success === 0) {
    showToast(`上传失败（${failed} 个文件），请检查网络或服务器状态`, 'error')
    return
  }

  let refreshed = true
  try {
    await refreshFiles()
  } catch {
    refreshed = false
  }
  const message = `成功上传 ${success} 个文件${failed > 0 ? `，${failed} 个失败` : ''}`
  showToast(refreshed ? message : `${message}，但列表刷新失败`, failed > 0 || !refreshed ? 'error' : 'success')
}

// ===== 删除 =====
function confirmDelete(file) {
  deleteTarget.value = file
}

function closeDeleteDialog() {
  deleteTarget.value = null
}

async function doDelete() {
  const target = deleteTarget.value
  if (!target || deleting.value) return
  const fileId = target.id
  deleting.value = true
  try {
    const res = await fetch(`${FILES_URL}/${fileId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    })
    checkMediaResponse(res, '删除失败')
    files.value = files.value.filter(file => file.id !== fileId)
    deleteTarget.value = null
    try {
      await refreshFiles()
      showToast('文件已删除', 'success')
    } catch {
      showToast('文件已删除，但媒体列表刷新失败', 'error')
    }
  } catch (e) {
    showToast(mediaErrorMessage(e), 'error')
  } finally {
    deleting.value = false
  }
}

function onImageError(file) {
  // 标记加载失败的图片
  file._error = true
}
</script>

<style scoped>
/* ===== 根容器 ===== */
.media-manager {
  min-height: 100%;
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

/* ===== 骨架屏 ===== */
.mm-skeleton {
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 80px;
}
.mm-skeleton__header { width: 200px; height: 32px; border-radius: var(--md-sys-shape-corner-small); margin-bottom: 24px; }
.mm-skeleton__upload { width: 120px; height: 40px; border-radius: var(--md-sys-shape-corner-full); margin-bottom: 24px; }
.mm-skeleton__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
.mm-skeleton__thumb { width: 100%; aspect-ratio: 1; border-radius: var(--md-sys-shape-corner-medium); background: linear-gradient(90deg, var(--md-sys-color-surface-container-high, #ece6f0) 25%, var(--md-sys-color-surface-container-highest, #e6e0e9) 50%, var(--md-sys-color-surface-container-high, #ece6f0) 75%); background-size: 200% 100%; animation: skeleton-shimmer 1.5s linear infinite; }

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ===== fadeIn 动画 ===== */
.content-fadein {
  animation: mm-fadein var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized-decelerate) var(--md-sys-motion-duration-short2) both;
}
@keyframes mm-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

.mm-load-error {
  min-height: 360px;
  padding: 32px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
  box-sizing: border-box;
}
.mm-load-error > .material-symbols-rounded { font-size: 40px; color: var(--md-sys-color-on-surface-variant); }
.mm-load-error h1 { margin: 0; font-size: 24px; color: var(--md-sys-color-on-surface); }
.mm-load-error p { margin: 0; font-size: 14px; color: var(--md-sys-color-on-surface-variant); }

.mm-refresh-error {
  max-width: 1280px;
  margin: 16px auto 0;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  box-sizing: border-box;
  color: var(--md-sys-color-on-error-container);
  font-size: 14px;
}

/* ===== 顶部操作栏 ===== */
.mm-header {
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 80px 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.mm-header__title-area { display: flex; align-items: baseline; gap: 12px; }
.mm-header__title { font-size: 28px; font-weight: 600; color: var(--md-sys-color-on-surface, #1c1b1f); margin: 0; }
.mm-header__count { font-size: 14px; color: var(--md-sys-color-on-surface-variant, #49454f); }
.mm-header__actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }

/* 搜索框 */
.mm-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  height: 40px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-full);
  transition: border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.mm-search:focus-within {
  border-color: var(--md-sys-color-primary, #6750a4);
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}
.mm-search__icon { font-size: 18px; color: var(--md-sys-color-on-surface-variant, #49454f); }
.mm-search__input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  width: 180px;
  font-family: inherit;
}

/* ===== 按钮 ===== */
.mm-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 20px;
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  white-space: nowrap;
}
.mm-btn--filled {
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  border: none;
}
.mm-btn--filled:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff));
}
.mm-btn--filled.mm-btn--danger:hover {
  background: color-mix(in srgb, var(--md-sys-color-error, #b3261e) 92%, var(--md-sys-color-on-error, #ffffff));
}
.mm-btn--filled:disabled { opacity: 0.38; cursor: not-allowed; }
.mm-btn--text { background: transparent; color: var(--md-sys-color-primary, #6750a4); border: none; }
.mm-btn--text:hover { background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 8%, transparent); }
.mm-btn--danger { background: var(--md-sys-color-error, #b3261e); color: var(--md-sys-color-on-error, #ffffff); }
.mm-btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* ===== 拖拽上传区 ===== */
.mm-dropzone {
  max-width: 1280px;
  margin: 16px auto 0;
  padding: 80px 80px;
  box-sizing: border-box;
  border: 2px dashed var(--md-sys-color-outline-variant, #cac4d0);
  border-radius: var(--md-sys-shape-corner-large);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 14px;
  cursor: pointer;
  outline: none;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.mm-dropzone:hover,
.mm-dropzone:focus-visible {
  border-color: var(--md-sys-color-primary, #6750a4);
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 4%, transparent);
}
.mm-dropzone:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}
.mm-dropzone--dragover {
  border-color: var(--md-sys-color-primary, #6750a4);
  background: var(--md-sys-color-primary-container, #eaddff);
  color: var(--md-sys-color-on-primary-container, #21005d);
}
.mm-dropzone__hint,
.mm-dropzone__uploading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
}
.mm-dropzone__hint .material-symbols-rounded { font-size: 32px; }

/* ===== 文件网格 ===== */
.mm-grid {
  max-width: 1280px;
  margin: 24px auto 0;
  padding: 0 80px 32px;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
}

/* ===== 文件卡片 ===== */
.mm-card {
  position: relative;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  overflow: hidden;
  outline: none;
  transition: background-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.mm-card:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}
.mm-card:focus-within {
  border-color: var(--md-sys-color-primary, #6750a4);
}
.mm-card__thumb {
  width: 100%;
  aspect-ratio: 1;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.mm-card__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mm-card__thumb-placeholder .material-symbols-rounded {
  font-size: 40px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}
.mm-card__info {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mm-card__name {
  font-size: 13px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mm-card__meta { font-size: 12px; color: var(--md-sys-color-on-surface-variant, #49454f); }
.mm-card__delete {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 40px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: rgba(0, 0, 0, 0.4);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}
.mm-card:hover .mm-card__delete,
.mm-card:focus-within .mm-card__delete,
.mm-card__delete:focus-visible { opacity: 1; }
.mm-card__delete:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.mm-card__delete:hover { background: var(--md-sys-color-error, #b3261e); }
.mm-card__delete .material-symbols-rounded { font-size: 16px; }

/* ===== 空状态 ===== */
.mm-empty {
  max-width: 1280px;
  margin: 48px auto;
  padding: 0 80px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.mm-empty__icon { font-size: 48px; color: var(--md-sys-color-on-surface-variant, #49454f); }
.mm-empty__text { font-size: 14px; color: var(--md-sys-color-on-surface-variant, #49454f); margin: 0; }

/* ===== 删除对话框 ===== */
.mm-delete-dialog {
  width: min(480px, calc(100vw - 32px));
  max-width: calc(100vw - 32px);
}
.mm-dialog__headline { font-size: 18px; font-weight: 500; color: var(--md-sys-color-on-surface, #1c1b1f); margin-bottom: 12px; }
.mm-dialog__content { font-size: 14px; color: var(--md-sys-color-on-surface-variant, #49454f); line-height: 1.5; margin-bottom: 24px; }
.mm-dialog__actions { display: flex; justify-content: flex-end; gap: 8px; }

/* ===== 旋转动画 ===== */
.mm-spin { animation: mm-spin 1s linear infinite; }
@keyframes mm-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ===== 响应式 ===== */
@media (max-width: 1294px) {
  .mm-header, .mm-grid { padding-left: 32px; padding-right: 32px; }
  .mm-dropzone { padding: 48px 32px; }
}
@media (max-width: 840px) {
  .mm-header, .mm-grid { padding-left: 24px; padding-right: 24px; }
  .mm-dropzone { padding: 32px 24px; }
  .mm-search__input { width: 120px; }
}
@media (max-width: 600px) {
  .mm-header, .mm-grid { padding-left: 16px; padding-right: 16px; }
  .mm-skeleton { padding: 24px 16px; box-sizing: border-box; }
  .mm-skeleton__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .mm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .mm-header { flex-direction: column; align-items: stretch; }
  .mm-header__actions { flex-direction: column; align-items: stretch; }
  .mm-search__input { width: 100%; min-width: 0; }
  .mm-dropzone { margin-left: 16px; margin-right: 16px; padding: 32px 16px; }
  .mm-dropzone__hint, .mm-dropzone__uploading { flex-direction: column; }
  .mm-refresh-error { margin-left: 16px; margin-right: 16px; padding: 12px 0; flex-wrap: wrap; }
}
@media (hover: none) {
  .mm-card__delete { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .media-manager, .media-manager * {
    scroll-behavior: auto !important;
    animation: none !important;
    transition: none !important;
  }
}

/* ===== 暗色主题 ===== */
[data-theme="dark"] .media-manager { background: var(--md-sys-color-surface-dim, #141314); }
[data-theme="dark"] .mm-skeleton__thumb {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-low, #1c1b1f) 25%, var(--md-sys-color-surface-container-high, #2b2930) 50%, var(--md-sys-color-surface-container-low, #1c1b1f) 75%);
}
[data-theme="dark"] .mm-header__title { color: var(--md-sys-color-on-surface, #e6e1e5); }
[data-theme="dark"] .mm-header__count { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-search { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
[data-theme="dark"] .mm-search__icon { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-search__input { color: var(--md-sys-color-on-surface, #e6e1e5); }
[data-theme="dark"] .mm-dropzone { border-color: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-dropzone--dragover { border-color: var(--md-sys-color-primary, #d0bcff); background: var(--md-sys-color-primary-container, #4f378b); color: var(--md-sys-color-on-primary-container, #eaddff); }
[data-theme="dark"] .mm-card { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
[data-theme="dark"] .mm-card:hover { background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5)); }
[data-theme="dark"] .mm-card__thumb { background: var(--md-sys-color-surface-container-high, #2b2930); }
[data-theme="dark"] .mm-card__thumb-placeholder .material-symbols-rounded { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-card__name { color: var(--md-sys-color-on-surface, #e6e1e5); }
[data-theme="dark"] .mm-card__meta { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-empty__icon, [data-theme="dark"] .mm-empty__text { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-delete-dialog { --md-dialog-container-color: var(--md-sys-color-surface-container, #211f26); }
[data-theme="dark"] .mm-dialog__headline { color: var(--md-sys-color-on-surface, #e6e1e5); }
[data-theme="dark"] .mm-dialog__content { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
[data-theme="dark"] .mm-btn--text:hover { background: color-mix(in srgb, var(--md-sys-color-primary, #d0bcff) 8%, transparent); }
</style>
