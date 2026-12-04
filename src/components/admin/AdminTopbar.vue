<template>
  <header class="admin-topbar">
    <!-- 搜索框（装饰性） -->
    <div class="admin-topbar__search">
      <span class="material-symbols-rounded admin-topbar__search-icon">search</span>
      <span class="admin-topbar__search-placeholder">搜索文章…</span>
      <span class="admin-topbar__search-kbd">⌘K</span>
    </div>
    <!-- 右侧操作区 -->
    <div class="admin-topbar__actions">
      <button class="admin-topbar__new-btn" @click="$emit('new-article')">
        <span class="material-symbols-rounded admin-topbar__new-icon">add</span>
        新建文章
      </button>
      <button class="admin-topbar__icon-btn" aria-label="通知" title="通知">
        <span class="material-symbols-rounded">notifications</span>
        <span class="admin-topbar__badge"></span>
      </button>
      <div class="admin-topbar__avatar">
        <span class="material-symbols-rounded">person</span>
      </div>
    </div>
  </header>
</template>

<script setup>
// 共享管理后台顶栏组件
// 通过 @new-article 事件通知父组件
defineEmits(['new-article'])
</script>

<style scoped>
.admin-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72px;
  padding: 0 32px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border-bottom: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  flex-shrink: 0;
  gap: 16px;
  font-family: 'Google Sans', 'Noto Sans SC', system-ui, sans-serif;
}

/* ======== 搜索框 ======== */
.admin-topbar__search {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  width: 420px;
  height: 40px;
  padding: 0 12px 0 40px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface, #fffbfe);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  cursor: pointer;
  transition: border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard), background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  position: relative;
}

.admin-topbar__search:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface, #fffbfe) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.admin-topbar__search-icon {
  font-size: 16px;
  color: var(--md-sys-color-outline, #cac4d0);
  flex-shrink: 0;
  position: absolute;
  left: 12px;
}

.admin-topbar__search-placeholder {
  font-size: 14px;
  font-weight: 400;
  color: var(--md-sys-color-outline, #cac4d0);
  flex: 1;
}

.admin-topbar__search-kbd {
  font-size: 12px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  padding: 2px 6px;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-outline-variant, #e6e0e9);
  flex-shrink: 0;
  line-height: 1.4;
}

/* ======== 右侧操作区 ======== */
.admin-topbar__actions {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-shrink: 0;
}

/* New Article 按钮 — M3 filled button（药丸形 + state layer） */
.admin-topbar__new-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 20px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  font-size: 14px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  white-space: nowrap;
}

.admin-topbar__new-btn:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff));
}

.admin-topbar__new-btn:active {
  background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 90%, var(--md-sys-color-on-primary, #ffffff));
}

.admin-topbar__new-icon {
  font-size: 16px;
}

/* 通知图标按钮 */
.admin-topbar__icon-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.admin-topbar__icon-btn:hover {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

.admin-topbar__icon-btn .material-symbols-rounded {
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* 通知红点 */
.admin-topbar__badge {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 6px;
  height: 6px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary, #6750a4);
  border: 1.5px solid var(--md-sys-color-surface-container, #f3edf7);
}

/* 头像 */
.admin-topbar__avatar {
  width: 36px;
  height: 36px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-primary-container, #eaddff);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
  flex-shrink: 0;
}

.admin-topbar__avatar:hover {
  background: color-mix(in srgb, var(--md-sys-color-primary-container, #eaddff) 92%, var(--md-sys-color-on-primary-container, #21005d));
}

.admin-topbar__avatar .material-symbols-rounded {
  font-size: 20px;
  color: var(--md-sys-color-primary, #6750a4);
}

/* ======== 响应式 ======== */
@media (max-width: 1294px) {
  .admin-topbar__search {
    width: 280px;
    max-width: 280px;
  }

  .admin-topbar {
    padding: 0 24px;
  }
}

@media (max-width: 840px) {
  .admin-topbar__search {
    display: none;
  }

  .admin-topbar {
    padding: 0 16px;
  }
}
</style>

<!-- 非scoped：暗色主题覆盖 — M3 token 统一配色 -->
<style>
[data-theme="dark"] .admin-topbar {
  background: var(--md-sys-color-surface-container, #211f26);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .admin-topbar__search {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .admin-topbar__search:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container-high, #2b2930) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .admin-topbar__search-icon {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .admin-topbar__search-placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .admin-topbar__search-kbd {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* new-btn: primary/on-primary token 自动翻转，暗色无需覆盖 */

[data-theme="dark"] .admin-topbar__icon-btn:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .admin-topbar__icon-btn .material-symbols-rounded {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .admin-topbar__badge {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-color: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .admin-topbar__avatar {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-color: var(--md-sys-color-surface-container-highest, #36343b);
}

[data-theme="dark"] .admin-topbar__avatar:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container-high, #2b2930) 92%, var(--md-sys-color-on-surface, #e6e1e5));
}

[data-theme="dark"] .admin-topbar__avatar .material-symbols-rounded {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}
</style>
