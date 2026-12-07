<template>
  <Teleport to="body">
    <div
      v-show="modelValue"
      class="ed-dialog-overlay"
      @click.self="close"
    >
      <div ref="dialogRef" class="ed-dialog" role="dialog" aria-modal="true" aria-labelledby="image-dialog-title" tabindex="-1">
        <div class="ed-dialog__header">
          <span id="image-dialog-title" class="ed-dialog__title">插入图片</span>
          <button type="button" class="ed-dialog__close" @click="close" aria-label="关闭">
            <span class="material-symbols-rounded">close</span>
          </button>
        </div>
        <div class="ed-dialog__body">
          <!-- URL 输入 -->
          <label class="ed-dialog__label" for="image-dialog-url">图片地址</label>
          <input
            id="image-dialog-url"
            v-model="imageUrl"
            class="ed-dialog__input"
            type="url"
            data-dialog-initial-focus
            placeholder="https://example.com/image.png"
            @keydown.enter="confirm"
          />
          <!-- Caption 输入 -->
          <label class="ed-dialog__label" for="image-dialog-caption" style="margin-top: 12px;">图片说明</label>
          <input
            id="image-dialog-caption"
            v-model="imageCaption"
            class="ed-dialog__input"
            type="text"
            placeholder="描述图片内容（可选）"
            @keydown.enter="confirm"
          />
          <!-- 分隔 -->
          <div class="ed-dialog__divider"><span>或</span></div>
          <!-- 上传到 Strapi -->
          <label class="ed-dialog__label">上传到 Strapi</label>
          <button
            type="button"
            class="ed-dialog__upload-area"
            @click="triggerStrapiUpload"
            :disabled="imageUploading"
            :class="{ 'ed-dialog__upload-area--loading': imageUploading }"
          >
            <template v-if="imageUploading">
              <span class="material-symbols-rounded ed-spin">progress_activity</span>
              <span>上传中…</span>
            </template>
            <template v-else-if="imageUploadError">
              <span class="material-symbols-rounded" style="color: var(--md-sys-color-error, #b3261e);">error</span>
              <span style="color: var(--md-sys-color-error, #b3261e); font-size: 13px;">{{ imageUploadError }}</span>
            </template>
            <template v-else>
              <span class="material-symbols-rounded">cloud_upload</span>
              <span>点击选择图片文件</span>
            </template>
          </button>
          <input
            ref="strapiFileInput"
            type="file"
            accept="image/*"
            style="display: none;"
            @change="onStrapiFileSelected"
          />
          <!-- 预览 -->
          <div v-if="imageUrl" class="ed-dialog__preview">
            <img :src="imageUrl" alt="图片预览" @error="imagePreviewError = true" />
            <div v-if="imagePreviewError" class="ed-dialog__preview-error">图片加载失败</div>
          </div>
        </div>
        <div class="ed-dialog__footer">
          <button type="button" class="ed-btn ed-btn--text" @click="close">取消</button>
          <button type="button" class="ed-btn ed-btn--filled" @click="confirm" :disabled="!imageUrl">插入</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useDialogFocus } from '@/composables/useDialogFocus'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  token: { type: String, required: true },
})
const emit = defineEmits(['update:modelValue', 'insert', 'close'])

const imageUrl = ref('')
const imageCaption = ref('')
const imageUploading = ref(false)
const imageUploadError = ref('')
const imagePreviewError = ref(false)
const strapiFileInput = ref(null)
const dialogRef = ref(null)

useDialogFocus(() => props.modelValue, dialogRef, close)

watch(() => props.modelValue, (open) => {
  if (open) {
    imageUrl.value = ''
    imageCaption.value = ''
    imageUploading.value = false
    imageUploadError.value = ''
    imagePreviewError.value = false
  }
})
watch(imageUrl, () => { imagePreviewError.value = false })

function close() {
  emit('update:modelValue', false)
  emit('close')
}

async function triggerStrapiUpload() {
  if (imageUploading.value) return
  strapiFileInput.value?.click()
}

async function onStrapiFileSelected(event) {
  const file = event.target.files?.[0]
  if (!file) return
  imageUploading.value = true
  imageUploadError.value = ''
  try {
    const adminBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api').replace(/\/api$/, '')
    const formData = new FormData()
    formData.append('files', file)
    const res = await fetch(`${adminBase}/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${props.token}` },
      body: formData,
    })
    if (!res.ok) throw new Error(`上传失败 (${res.status})`)
    const data = await res.json()
    if (data?.[0]?.url) {
      imageUrl.value = data[0].url.startsWith('http') ? data[0].url : `${adminBase}${data[0].url}`
    } else {
      throw new Error('服务器未返回图片地址')
    }
  } catch (e) {
    imageUploadError.value = e.message || '上传失败'
  } finally {
    imageUploading.value = false
    if (strapiFileInput.value) strapiFileInput.value.value = ''
  }
}

function confirm() {
  if (!imageUrl.value) return
  const alt = imageCaption.value || ''
  const md = `![${alt}](${imageUrl.value})`
  emit('insert', md)
  close()
}
</script>
