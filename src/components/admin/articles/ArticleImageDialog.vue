<template>
  <Teleport to="body">
    <div
      v-show="modelValue"
      class="ed-dialog-overlay"
      @click.self="close"
      @keydown.esc="close"
    >
      <div class="ed-dialog">
        <div class="ed-dialog__header">
          <span class="ed-dialog__title">Insert Image</span>
          <button class="ed-dialog__close" @click="close" aria-label="Close">
            <span class="material-symbols-rounded">close</span>
          </button>
        </div>
        <div class="ed-dialog__body">
          <!-- URL 输入 -->
          <label class="ed-dialog__label">Image URL</label>
          <input
            v-model="imageUrl"
            class="ed-dialog__input"
            type="text"
            placeholder="https://example.com/image.png"
            @keydown.enter="confirm"
          />
          <!-- Caption 输入 -->
          <label class="ed-dialog__label" style="margin-top: 12px;">Caption</label>
          <input
            v-model="imageCaption"
            class="ed-dialog__input"
            type="text"
            placeholder="描述图片内容（可选）"
            @keydown.enter="confirm"
          />
          <!-- 分隔 -->
          <div class="ed-dialog__divider"><span>or</span></div>
          <!-- 上传到 Strapi -->
          <label class="ed-dialog__label">Upload to Strapi</label>
          <div
            class="ed-dialog__upload-area"
            @click="triggerStrapiUpload"
            :class="{ 'ed-dialog__upload-area--loading': imageUploading }"
          >
            <template v-if="imageUploading">
              <span class="material-symbols-rounded ed-spin">progress_activity</span>
              <span>Uploading...</span>
            </template>
            <template v-else-if="imageUploadError">
              <span class="material-symbols-rounded" style="color: var(--md-sys-color-error, #b3261e);">error</span>
              <span style="color: var(--md-sys-color-error, #b3261e); font-size: 13px;">{{ imageUploadError }}</span>
            </template>
            <template v-else>
              <span class="material-symbols-rounded">cloud_upload</span>
              <span>Click to select file</span>
            </template>
          </div>
          <input
            ref="strapiFileInput"
            type="file"
            accept="image/*"
            style="display: none;"
            @change="onStrapiFileSelected"
          />
          <!-- 预览 -->
          <div v-if="imageUrl" class="ed-dialog__preview">
            <img :src="imageUrl" alt="Preview" @error="imagePreviewError = true" />
            <div v-if="imagePreviewError" class="ed-dialog__preview-error">图片加载失败</div>
          </div>
        </div>
        <div class="ed-dialog__footer">
          <button class="ed-btn ed-btn--text" @click="close">Cancel</button>
          <button class="ed-btn ed-btn--filled" @click="confirm" :disabled="!imageUrl">Insert</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'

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
