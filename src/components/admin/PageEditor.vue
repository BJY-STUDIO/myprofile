<template>
  <div class="page-editor">
    <div class="section-title">
      <h2>页面信息编辑</h2>
    </div>

    <!-- 页面选择 -->
    <div class="page-editor__selector">
      <label class="field-label">选择页面</label>
      <md-chip-set aria-label="选择页面信息草稿">
        <md-filter-chip
          v-for="(page, key) in pages"
          :key="key"
          :selected="selectedPageId === key"
          @click="selectedPageId = key"
          :label="page.title || key"
        ></md-filter-chip>
        <md-filter-chip
          @click="onAddPage"
          label="新页面"
        >
          <span class="material-symbols-rounded" slot="trailing-icon">add</span>
        </md-filter-chip>
      </md-chip-set>
    </div>

    <!-- 页面编辑表单 -->
    <div v-if="currentPage" class="page-editor__form">
      <md-outlined-text-field
        id="page-title"
        label="页面标题"
        :value="currentPage.title"
        @input="onFieldInput('title', $event)"
        class="field"
      ></md-outlined-text-field>

      <md-outlined-text-field
        id="page-description"
        label="页面描述"
        :value="currentPage.description"
        @input="onFieldInput('description', $event)"
        type="textarea"
        rows="3"
        class="field"
      ></md-outlined-text-field>

      <md-outlined-text-field
        id="page-hero-image"
        label="封面图片 URL"
        :value="currentPage.heroImage"
        @input="onFieldInput('heroImage', $event)"
        class="field"
        placeholder="https://example.com/image.jpg"
      >
        <span class="material-symbols-rounded" slot="leading-icon">image</span>
      </md-outlined-text-field>

      <!-- 封面预览 -->
      <div v-if="currentPage.heroImage" class="page-editor__preview">
        <img :src="currentPage.heroImage" alt="封面预览" class="page-editor__preview-img" />
      </div>
    </div>

    <div v-else class="page-editor__empty">
      <span class="material-symbols-rounded page-editor__empty-icon">edit_note</span>
      <span>请选择或创建一个页面</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, inject, watch, onBeforeUnmount } from 'vue'
import { usePage } from '@/stores/blogStore'
import store from '@/stores/blogStore'
import '@material/web/textfield/outlined-text-field'
import '@material/web/chips/chip-set'
import '@material/web/chips/filter-chip'

const pages = computed(() => store.pages)
const localSelectedPageId = ref(Object.keys(store.pages)[0] || '')
const selectedPageId = inject('admin-selected-page-id', localSelectedPageId)

const currentPage = computed(() => {
  return store.pages[selectedPageId.value] || null
})

// 每个“页面 + 字段”独立防抖，切换页面或卸载时立即落盘本地草稿。
const pendingFields = new Map()

function flushPendingField(key) {
  const pending = pendingFields.get(key)
  if (!pending) return
  clearTimeout(pending.timer)
  pendingFields.delete(key)
  usePage(pending.pageId).updatePageHeader({ [pending.field]: pending.value })
}

function flushPageFields(pageId) {
  for (const [key, pending] of pendingFields) {
    if (pending.pageId === pageId) flushPendingField(key)
  }
}

function onFieldInput(field, event) {
  const value = event.target.value
  const pageId = selectedPageId.value
  if (!pageId) return
  const key = `${pageId}:${field}`
  const previous = pendingFields.get(key)
  if (previous) clearTimeout(previous.timer)
  const timer = setTimeout(() => flushPendingField(key), 300)
  pendingFields.set(key, { pageId, field, value, timer })
}

watch(selectedPageId, (_, previousPageId) => {
  if (previousPageId) flushPageFields(previousPageId)
})

onBeforeUnmount(() => {
  for (const key of [...pendingFields.keys()]) flushPendingField(key)
})

function onAddPage() {
  const id = prompt('请输入页面 ID（英文，如 about、blog）')
  if (!id || !id.trim()) return
  const key = id.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '')
  if (!key) return
  if (store.pages[key]) {
    alert('该页面 ID 已存在')
    return
  }
  const pageApi = usePage(key)
  pageApi.ensurePage()
  selectedPageId.value = key
}
</script>

<style scoped>
.page-editor {
  padding: 0;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.section-title h2 {
  font-size: 22px;
  font-weight: 475;
  line-height: 28px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
}

.page-editor__selector {
  margin-bottom: 24px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-bottom: 8px;
  display: block;
}

.page-editor__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  width: 100%;
}

.page-editor__preview {
  border-radius: var(--md-sys-shape-corner-medium);
  overflow: hidden;
  border: 1px solid var(--md-sys-color-outline-variant, #cac4d0);
  max-height: 240px;
}

.page-editor__preview-img {
  width: 100%;
  height: auto;
  display: block;
  max-height: 240px;
  object-fit: cover;
}

.page-editor__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 0;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  font-size: 14px;
}

.page-editor__empty-icon {
  font-size: 48px;
  opacity: 0.4;
}
</style>
