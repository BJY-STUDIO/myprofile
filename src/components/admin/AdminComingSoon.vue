<template>
  <div class="admin-coming-soon">
    <div class="admin-coming-soon__body">
      <div class="admin-coming-soon__card">
        <span class="material-symbols-rounded admin-coming-soon__icon">{{ icon }}</span>
        <h1 class="admin-coming-soon__title">{{ title }}</h1>
        <p class="admin-coming-soon__desc">{{ hint }}</p>
        <span class="admin-coming-soon__badge">规划中 · 即将上线</span>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  icon: { type: String, default: 'construction' },
  hint: { type: String, default: '' },
})
</script>

<style scoped>
.admin-coming-soon { min-height: 100%; }
.admin-coming-soon__body {
  max-width: 1280px;
  margin: 0 auto;
  padding: 48px 80px;
}
.admin-coming-soon__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
  padding: 64px 32px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-extra-large, 28px);
}
.admin-coming-soon__icon {
  font-size: 48px;
  color: var(--md-sys-color-primary, #6750a4);
}
.admin-coming-soon__title {
  font-size: 24px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 4px 0 0;
}
.admin-coming-soon__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  line-height: 1.6;
  max-width: 420px;
  margin: 0;
}
.admin-coming-soon__badge {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 12px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}
@media (max-width: 840px) {
  .admin-coming-soon__body { padding: 32px 24px; }
}
:global([data-theme="dark"]) .admin-coming-soon__card {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}
:global([data-theme="dark"]) .admin-coming-soon__title { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"]) .admin-coming-soon__desc { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
</style>
