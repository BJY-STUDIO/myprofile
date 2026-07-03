<template>
  <div class="icon-picker">
    <div class="icon-picker__search-wrap">
      <span class="material-symbols-rounded icon-picker__search-icon">search</span>
      <input
        type="text"
        class="icon-picker__search"
        placeholder="搜索图标"
        :value="search"
        @input="search = $event.target.value"
      />
    </div>
    <div class="icon-picker__grid">
      <button
        v-for="icon in filteredIcons"
        :key="icon"
        class="icon-picker__item"
        :class="{ 'icon-picker__item--selected': modelValue === icon }"
        :title="icon"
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

// 常用 Material Symbols 图标子集
const icons = [
  'home', 'person', 'person_outline', 'description', 'article', 'code',
  'mail', 'mail_outline', 'search', 'settings', 'dashboard', 'favorite',
  'favorite_border', 'star', 'star_border', 'bookmark', 'bookmark_border',
  'folder', 'folder_open', 'cloud', 'download', 'upload', 'share',
  'link', 'public', 'language', 'web', 'wifi', 'bluetooth',
  'phone', 'camera', 'photo', 'image', 'videocam', 'mic',
  'volume_up', 'headphones', 'music_note', 'movie', 'play_arrow',
  'pause', 'stop', 'skip_next', 'skip_previous', 'fast_forward',
  'undo', 'redo', 'refresh', 'sync', 'cached', 'schedule',
  'access_time', 'event', 'today', 'calendar_month', 'notifications',
  'notifications_none', 'chat', 'forum', 'comment', 'feedback',
  'info', 'help', 'help_outline', 'error', 'warning', 'check_circle',
  'cancel', 'close', 'done', 'add', 'remove', 'edit', 'delete',
  'visibility', 'visibility_off', 'lock', 'lock_open', 'security',
  'admin_panel_settings', 'verified_user', 'key', 'login', 'logout',
  'menu', 'more_vert', 'more_horiz', 'arrow_back', 'arrow_forward',
  'arrow_upward', 'arrow_downward', 'expand_more', 'expand_less',
  'chevron_right', 'chevron_left', 'first_page', 'last_page',
  'list', 'grid_view', 'view_list', 'view_module', 'apps',
  'palette', 'brush', 'format_paint', 'color_lens', 'style',
  'school', 'science', 'biotech', 'psychology', 'lightbulb',
  'analytics', 'bar_chart', 'pie_chart', 'trending_up', 'assessment',
  'storage', 'database', 'dns', 'memory', 'developer_board',
  'terminal', 'data_object', 'integration_instructions', 'source',
  'smart_toy', 'extension', 'api', 'hub',
  'flag', 'outlined_flag', 'label', 'label_outline', 'category',
  'tag', 'local_offer', 'sell', 'shopping_cart', 'store',
  'inventory', 'work', 'business', 'apartment', 'domain',
  'groups', 'group', 'person_add', 'contact_page', 'contacts',
  'location_on', 'map', 'explore', 'navigation', 'near_me',
  'flight', 'directions_car', 'train', 'directions_bus', 'sailing',
  'sports_esports', 'sports_soccer', 'sports_basketball', 'fitness_center',
  'restaurant', 'coffee', 'local_pizza', 'local_bar',
  'medical_services', 'health_and_safety', 'vaccines',
  'eco', 'nature', 'forest', 'water_drop', 'thermostat',
  'sunny', 'dark_mode', 'bedtime', 'wb_twilight',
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
}

/* 搜索框容器 */
.icon-picker__search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.icon-picker__search-icon {
  position: absolute;
  left: 10px;
  font-size: 18px;
  color: #98A2B3;
  pointer-events: none;
}

/* 原生搜索输入框：非 M3 */
.icon-picker__search {
  width: 100%;
  height: 32px;
  padding: 0 12px 0 32px;
  font-size: 13px;
  color: #101828;
  background: #F9FAFB;
  border: 1px solid #E4E7EC;
  border-radius: 8px;
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
}

.icon-picker__search:focus {
  border-color: #635BFF;
  box-shadow: 0 0 0 3px rgba(99,91,255,0.1);
}

.icon-picker__search::placeholder {
  color: #98A2B3;
}

/* 图标网格 */
.icon-picker__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: 4px;
  max-height: 200px;
  overflow-y: auto;
  padding: 4px;
  border-radius: 8px;
  border: 1px solid #E4E7EC;
  background: #F9FAFB;
  scrollbar-width: thin;
  scrollbar-color: #D0D5DD transparent;
}

.icon-picker__grid::-webkit-scrollbar {
  width: 4px;
}

.icon-picker__grid::-webkit-scrollbar-thumb {
  background: #D0D5DD;
  border-radius: 2px;
}

/* 图标项：非 M3 */
.icon-picker__item {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  cursor: pointer;
  color: #344054;
  transition: background 120ms, color 120ms, border-color 120ms;
  padding: 0;
  appearance: none;
}

.icon-picker__item .material-symbols-rounded {
  font-size: 20px;
  line-height: 20px;
}

.icon-picker__item:hover {
  background: #F2F4F7;
}

.icon-picker__item:active {
  background: #E4E7EC;
}

/* 选中态 */
.icon-picker__item--selected {
  background: #F4F3FF;
  color: #635BFF;
  border-color: #635BFF;
}

.icon-picker__item--selected:hover {
  background: #EDEAFF;
}

.icon-picker__empty {
  padding: 16px;
  text-align: center;
  font-size: 13px;
  color: #667085;
}

/* 暗色主题 */
:global([data-theme="dark"] .icon-picker__search) {
  background: #1c1b1f;
  border-color: #374151;
  color: #e5e7eb;
}

:global([data-theme="dark"] .icon-picker__search:focus) {
  border-color: #8b7ff5;
  box-shadow: 0 0 0 3px rgba(139,127,245,0.2);
}

:global([data-theme="dark"] .icon-picker__grid) {
  background: #1c1b1f;
  border-color: #302d42;
}

:global([data-theme="dark"] .icon-picker__item) {
  color: #d1d5db;
}

:global([data-theme="dark"] .icon-picker__item:hover) {
  background: #2b2930;
}

:global([data-theme="dark"] .icon-picker__item--selected) {
  background: #302d42;
  color: #8b7ff5;
  border-color: #8b7ff5;
}

:global([data-theme="dark"] .icon-picker__search-icon) {
  color: #6b7280;
}
</style>
