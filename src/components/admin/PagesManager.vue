<template>
  <div class="pages-manager">
    <header class="pages-manager__header">
      <div>
        <h1 class="pages-manager__title">页面管理</h1>
        <p class="pages-manager__subtitle">
          管理页面信息与区块卡片草稿（首页 / 关于 / 博客 / 项目 / 联系）
        </p>
        <p class="pages-manager__notice" role="note">
          更改仅保存在当前浏览器，不会同步到 Strapi，也不会自动发布到站点。
        </p>
      </div>
    </header>

    <section class="pages-manager__card">
      <PageEditor />
    </section>

    <section class="pages-manager__card">
      <SectionEditor />
    </section>
  </div>
</template>

<script setup>
import { ref, watch, provide } from 'vue'
import store from '@/stores/blogStore'
import PageEditor from './PageEditor.vue'
import SectionEditor from './SectionEditor.vue'

const selectedPageId = ref(Object.keys(store.pages)[0] || '')
provide('admin-selected-page-id', selectedPageId)

watch(() => Object.keys(store.pages), (keys) => {
  if (!keys.includes(selectedPageId.value)) selectedPageId.value = keys[0] || ''
}, { immediate: true })
</script>

<style scoped>
.pages-manager {
  min-height: 100%;
  overflow: auto;
  padding: 32px 40px 48px;
  max-width: 1080px;
  box-sizing: border-box;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
  font-family: 'Google Sans', 'Noto Sans SC', system-ui, sans-serif;
}

.pages-manager__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.pages-manager__title {
  font-family: var(--md-sys-typescale-headline-l-font-family, 'Google Sans');
  font-size: var(--md-sys-typescale-headline-l-font-size, 28px);
  font-weight: var(--md-sys-typescale-headline-l-font-weight, 500);
  letter-spacing: var(--md-sys-typescale-headline-l-letter-spacing, 0);
  line-height: var(--md-sys-typescale-headline-l-line-height, 36px);
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0;
}

.pages-manager__subtitle {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 6px 0 0;
  line-height: 1.5;
}

.pages-manager__card {
  background: var(--md-sys-color-surface-container-low, #f7f2fa);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: none;
  padding: 24px 28px;
}

.pages-manager__notice {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

@media (max-width: 840px) {
  .pages-manager {
    padding: 20px 16px 40px;
  }

  .pages-manager__card {
    padding: 16px;
  }
}
</style>
