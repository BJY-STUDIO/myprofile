<template>
  <Teleport to="body">
    <div
      v-show="modelValue"
      ref="dialogRef"
      class="ed-preview-overlay"
      :class="{ 'ed-preview-overlay--leave': closing }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-preview-title"
      tabindex="-1"
      @click.self="close"
    >
      <!-- 预览工具栏 -->
      <header class="ed-preview-toolbar">
        <span id="article-preview-title" class="ed-preview-toolbar__label">文章预览</span>
        <div class="ed-preview-toolbar__right">
          <button type="button" class="ed-btn ed-btn--outlined ed-preview-toolbar__btn" data-dialog-initial-focus @click="close">
            <span class="material-symbols-rounded">close</span> 关闭
          </button>
        </div>
      </header>
      <!-- 可滚动内容区 -->
      <div class="ed-preview-scroll">
        <!-- mio-header（对照 BlogArticleView：双列 grid，primary-container + split-asset-image）-->
        <header class="ed-preview-mio-header">
          <div class="ed-preview-primary-container">
            <div class="ed-preview-wrapper">
              <div class="ed-preview-date">
                <span>{{ displayDate }}</span>
              </div>
              <div class="ed-preview-title-block">
                <h1>{{ title || '未命名文章' }}</h1>
                <div class="ed-preview-description" v-if="description">{{ description }}</div>
              </div>
            </div>
          </div>
          <!-- split-asset-image（渐变占位，对照 BlogArticleView 无头图时）-->
          <div class="ed-preview-split-asset-image">
            <div class="ed-preview-split-asset-image__foreground"></div>
          </div>
        </header>

        <!-- content-container（对照 BlogArticleView：authors + separator + blog-content）-->
        <div class="ed-preview-blog-content-container">
          <article class="ed-preview-blog-section">
            <!-- authors 区域 -->
            <div class="ed-preview-authors">
              <p class="ed-preview-overline">作者</p>
              <div class="ed-preview-byline">
                <img class="ed-preview-author-avatar" src="/favicon.ico" alt="Kernel" />
                <div class="ed-preview-author-info">
                  <span class="ed-preview-author-name">Kernel</span>
                  <span class="ed-preview-author-role">博客作者</span>
                </div>
              </div>
            </div>

            <!-- separator -->
            <hr class="ed-preview-separator" />

            <!-- blog-content -->
            <div class="ed-preview-blog-content" v-html="html"></div>
          </article>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, computed, onBeforeUnmount } from 'vue'
import { useDialogFocus } from '@/composables/useDialogFocus'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  date: { type: String, default: '' },
  description: { type: String, default: '' },
  html: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'close'])

const closing = ref(false)
const dialogRef = ref(null)
let closeTimer = null

useDialogFocus(() => props.modelValue, dialogRef, close)

const displayDate = computed(() => {
  if (!props.date) return new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const [year, month, day] = props.date.split('-').map(Number)
  if (year && month && day) return `${year}年${month}月${day}日`
  return props.date
})

function close() {
  if (closing.value) return
  closing.value = true
  closeTimer = setTimeout(() => {
    emit('update:modelValue', false)
    emit('close')
    closing.value = false
    closeTimer = null
  }, 250)
}

onBeforeUnmount(() => clearTimeout(closeTimer))

// 打开时重置关闭动画态
watch(() => props.modelValue, (open) => {
  if (open) closing.value = false
})
</script>
