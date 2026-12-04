<template>
  <Teleport to="body">
    <div
      v-show="modelValue"
      class="ed-preview-overlay"
      :class="{ 'ed-preview-overlay--leave': closing }"
      @click.self="close"
      @keydown.esc="close"
    >
      <!-- 预览工具栏 -->
      <header class="ed-preview-toolbar">
        <span class="ed-preview-toolbar__label">预览</span>
        <div class="ed-preview-toolbar__right">
          <button class="ed-btn ed-btn--outlined ed-preview-toolbar__btn" @click="close">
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
import { ref, watch, computed } from 'vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  date: { type: String, default: '' },
  description: { type: String, default: '' },
  html: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'close'])

const closing = ref(false)

const displayDate = computed(() => {
  if (!props.date) return new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  const [year, month, day] = props.date.split('-').map(Number)
  if (year && month && day) return `${year}年${month}月${day}日`
  return props.date
})

function close() {
  closing.value = true
  setTimeout(() => {
    emit('update:modelValue', false)
    emit('close')
    closing.value = false
  }, 250)
}

// 打开时重置关闭动画态
watch(() => props.modelValue, (open) => {
  if (open) closing.value = false
})
</script>
