<template>
  <header class="admin-topbar">
    <!-- 搜索框（装饰性） -->
    <div class="admin-topbar__search">
      <span class="material-symbols-rounded admin-topbar__search-icon">search</span>
      <span class="admin-topbar__search-placeholder">Search articles...</span>
      <span class="admin-topbar__search-kbd">⌘K</span>
    </div>
    <!-- 右侧操作区 -->
    <div class="admin-topbar__actions">
      <button class="admin-topbar__new-btn" @click="$emit('new-article')">
        <span class="material-symbols-rounded admin-topbar__new-icon">add</span>
        New Article
      </button>
      <button class="admin-topbar__icon-btn" aria-label="Notifications">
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
  background: #FFFFFF;
  border-bottom: 1px solid #E5E7EB;
  flex-shrink: 0;
  gap: 16px;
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
  border-radius: 12px;
  background: #F9FAFB;
  border: 1px solid #E5E7EB;
  cursor: pointer;
  transition: border-color 200ms ease, box-shadow 200ms ease;
  position: relative;
}

.admin-topbar__search:hover {
  border-color: #D1D5DB;
  box-shadow: 0 0 0 1px #D1D5DB;
}

.admin-topbar__search-icon {
  font-size: 16px;
  color: #9CA3AF;
  flex-shrink: 0;
  position: absolute;
  left: 12px;
}

.admin-topbar__search-placeholder {
  font-size: 14px;
  font-weight: 400;
  color: #9CA3AF;
  flex: 1;
}

.admin-topbar__search-kbd {
  font-size: 12px;
  font-weight: 500;
  color: #6B7280;
  padding: 2px 6px;
  border-radius: 6px;
  background: #E5E7EB;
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

/* New Article 按钮 — 原生 HTML */
.admin-topbar__new-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 20px;
  border-radius: 10px;
  border: none;
  background: #6366F1;
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background 200ms ease, box-shadow 200ms ease;
  white-space: nowrap;
}

.admin-topbar__new-btn:hover {
  background: #4F46E5;
  box-shadow: 0 2px 8px rgba(94, 92, 230, 0.3);
}

.admin-topbar__new-btn:active {
  background: #4338CA;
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
  border-radius: 10px;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background 200ms ease;
}

.admin-topbar__icon-btn:hover {
  background: #F3F4F6;
}

.admin-topbar__icon-btn .material-symbols-rounded {
  font-size: 20px;
  color: #4B5563;
}

/* 通知红点 */
.admin-topbar__badge {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6366F1;
  border: 1.5px solid #FFFFFF;
}

/* 头像 */
.admin-topbar__avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #EEEDFF;
  border: 1px solid #E5E7EB;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 200ms ease;
  flex-shrink: 0;
}

.admin-topbar__avatar:hover {
  background: #DDDAFF;
}

.admin-topbar__avatar .material-symbols-rounded {
  font-size: 20px;
  color: #6366F1;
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
  border-color: var(--md-sys-color-surface-container-highest, #36343b);
  box-shadow: 0 0 0 1px var(--md-sys-color-surface-container-highest, #36343b);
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

[data-theme="dark"] .admin-topbar__new-btn {
  background: var(--md-sys-color-primary-container, #4f378b);
}

[data-theme="dark"] .admin-topbar__new-btn:hover {
  background: var(--md-sys-color-surface-container-highest, #36343b);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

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
  background: var(--md-sys-color-surface-container-highest, #36343b);
}

[data-theme="dark"] .admin-topbar__avatar .material-symbols-rounded {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}
</style>
