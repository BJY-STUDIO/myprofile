<template>
  <div class="icon-picker">
    <div class="icon-picker__search-wrap">
      <span class="material-symbols-rounded icon-picker__search-icon">search</span>
      <input
        type="text"
        class="icon-picker__search"
        placeholder="搜索图标"
        aria-label="搜索图标"
        :value="search"
        @input="search = $event.target.value"
      />
    </div>
    <div class="icon-picker__grid">
      <button
        v-for="icon in filteredIcons"
        :key="icon"
        type="button"
        class="icon-picker__item"
        :class="{ 'icon-picker__item--selected': modelValue === icon }"
        :title="icon"
        :aria-label="`选择图标 ${icon}`"
        :aria-pressed="modelValue === icon"
        @click="$emit('update:modelValue', icon)"
      >
        <span class="material-symbols-rounded">{{ icon }}</span>
      </button>
    </div>
    <div v-if="filteredIcons.length === 0" class="icon-picker__empty">
      未找到匹配图标
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
})
defineEmits(['update:modelValue'])

const search = ref('')

// 常用 Material Symbols 图标子集（已去除视觉近似重复）
const icons = [
  'home', 'person_outline', 'description', 'article', 'code',
  'mail_outline', 'search', 'settings', 'dashboard', 'favorite_border',
  'star_border', 'bookmark_border', 'folder', 'cloud', 'download',
  'upload', 'share', 'link', 'public', 'language', 'web', 'wifi',
  'phone', 'camera', 'image', 'videocam', 'mic',
  'headphones', 'music_note', 'movie', 'play_arrow',
  'pause', 'stop', 'skip_next', 'skip_previous',
  'undo', 'redo', 'refresh', 'sync', 'schedule',
  'event', 'calendar_month', 'notifications_none',
  'chat', 'comment', 'feedback',
  'info', 'help_outline', 'warning', 'check_circle',
  'close', 'add', 'remove', 'edit', 'delete',
  'visibility', 'lock', 'lock_open', 'security',
  'admin_panel_settings', 'verified_user', 'key', 'login', 'logout',
  'menu', 'more_vert', 'more_horiz', 'arrow_back', 'arrow_forward',
  'arrow_upward', 'arrow_downward', 'expand_more', 'expand_less',
  'chevron_right', 'chevron_left',
  'list', 'grid_view', 'view_module', 'apps',
  'palette', 'brush', 'color_lens', 'style',
  'school', 'science', 'psychology', 'lightbulb',
  'analytics', 'bar_chart', 'pie_chart', 'trending_up',
  'storage', 'database', 'dns', 'memory',
  'terminal', 'data_object', 'integration_instructions',
  'smart_toy', 'extension', 'api', 'hub',
  'flag', 'label', 'category', 'tag', 'local_offer',
  'shopping_cart', 'store', 'inventory', 'work',
  'groups', 'person_add', 'contacts',
  'location_on', 'map', 'explore', 'navigation',
  'flight', 'directions_car', 'train',
  'sports_esports', 'fitness_center',
  'restaurant', 'coffee',
  'medical_services', 'health_and_safety',
  'eco', 'water_drop', 'thermostat',
  'sunny', 'dark_mode',
]

const filteredIcons = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return icons
  return icons.filter(i => i.includes(q))
})
</script>

<style scoped>
.icon-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-family: 'Google Sans', 'Noto Sans SC', system-ui, sans-serif;
}

/* 搜索框容器 */
.icon-picker__search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.icon-picker__search-icon {
  position: absolute;
  left: 12px;
  font-size: 18px;
  color: var(--md-sys-color-outline, #cac4d0);
  pointer-events: none;
}

/* M3 搜索输入框 */
.icon-picker__search {
  width: 100%;
  height: 40px;
  padding: 0 16px 0 40px;
  font-size: 14px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-full);
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
}

.icon-picker__search:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103,80,164,0.12);
}

.icon-picker__search::placeholder {
  color: var(--md-sys-color-outline, #cac4d0);
}

/* 图标网格 */
.icon-picker__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 4px;
  max-height: 200px;
  overflow-y: auto;
  padding: 4px;
  border-radius: var(--md-sys-shape-corner-small);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-surface, #fffbfe);
  scrollbar-width: thin;
  scrollbar-color: var(--md-sys-color-outline-variant, #e6e0e9) transparent;
}

.icon-picker__grid::-webkit-scrollbar {
  width: 4px;
}

.icon-picker__grid::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-extra-small);
}

/* 图标按钮 */
.icon-picker__item {
  width: 100%;
  min-height: 40px;
  aspect-ratio: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: var(--md-sys-shape-corner-full);
  background: none;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: background 120ms, color 120ms, border-color 120ms;
  padding: 0;
  appearance: none;
}

.icon-picker__item .material-symbols-rounded {
  font-size: 20px;
  line-height: 20px;
}

.icon-picker__item:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent);
}

.icon-picker__item:active {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 12%, transparent);
}

.icon-picker__item:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* 选中态 */
.icon-picker__item--selected {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  border-color: transparent;
}

.icon-picker__item--selected:hover {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #e8def8) 92%, var(--md-sys-color-on-secondary-container, #1d192b));
}

.icon-picker__empty {
  padding: 16px;
  text-align: center;
  font-size: 13px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

/* 暗色主题 — M3 token 统一配色 */
:global([data-theme="dark"] .icon-picker__search) {
  background: var(--md-sys-color-surface-container-low, #1c1b1f);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

:global([data-theme="dark"] .icon-picker__search:focus) {
  border-color: var(--md-sys-color-primary, #d0bcff);
  box-shadow: 0 0 0 3px rgba(208,188,255,0.2);
}

:global([data-theme="dark"] .icon-picker__grid) {
  background: var(--md-sys-color-surface-container-low, #1c1b1f);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

:global([data-theme="dark"] .icon-picker__item) {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

:global([data-theme="dark"] .icon-picker__item:hover) {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent);
}

:global([data-theme="dark"] .icon-picker__item--selected) {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
  border-color: transparent;
}

:global([data-theme="dark"] .icon-picker__item--selected:hover) {
  background: color-mix(in srgb, var(--md-sys-color-secondary-container, #4a4458) 92%, var(--md-sys-color-on-secondary-container, #e8def8));
}

:global([data-theme="dark"] .icon-picker__search-icon) {
  color: var(--md-sys-color-outline, #938f99);
}
</style>
