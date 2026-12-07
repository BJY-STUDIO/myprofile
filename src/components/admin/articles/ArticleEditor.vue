<template>
  <section class="ed" :class="{ 'ed--enter': editorTransition === 'enter' }">
    <!-- ======== 编辑器 Topbar ======== -->
    <header class="ed-topbar">
      <!-- Row 1: Search + Action buttons -->
      <div class="ed-topbar__row1">
        <button type="button" class="ed-topbar__search ed-topbar__search-button" @click="searchOtherArticles" aria-label="搜索其他文章（Ctrl 或 Command 加 K）">
          <span class="material-symbols-rounded">search</span>
          <span class="ed-topbar__search-label">搜索其他文章…</span>
          <span class="ed-topbar__search-shortcut">{{ searchShortcutLabel }}</span>
        </button>
        <div class="ed-topbar__actions">
          <button class="ed-btn ed-btn--outlined" @click="onPreview" :disabled="saving">
            <span class="material-symbols-rounded">visibility</span>
            预览
          </button>
          <button class="ed-btn ed-btn--outlined" @click="$emit('save', { publish: form.isPublished })" :disabled="saving">
            <span class="material-symbols-rounded">save</span>
            {{ saving ? '保存中…' : '保存' }}
          </button>
          <button class="ed-btn ed-btn--filled" @click="$emit('save', { publish: true })" :disabled="saving">
            <span class="material-symbols-rounded">upload</span>
            {{ saving ? '发布中…' : '发布' }}
          </button>
        </div>
      </div>
      <!-- Row 2: Breadcrumb + Save status -->
      <div class="ed-topbar__row2">
        <div class="ed-topbar__breadcrumb">
          <button class="ed-topbar__back" @click="$emit('close')" aria-label="返回列表">
            <span class="material-symbols-rounded">arrow_back</span>
          </button>
          <button type="button" class="ed-topbar__crumb" @click="$emit('close')">文章</button>
          <span class="material-symbols-rounded ed-topbar__chevron">chevron_right</span>
          <span class="ed-topbar__current">{{ form.title || '未命名文章' }}</span>
          <span class="ed-topbar__badge" :class="form.isPublished ? 'ed-topbar__badge--published' : 'ed-topbar__badge--draft'">
            {{ form.isPublished ? '已发布' : '草稿' }}
          </span>
        </div>
        <div class="ed-topbar__save">
          <span v-if="lastSavedAt" class="ed-topbar__save-status">
            <span class="material-symbols-rounded ed-topbar__save-check">check_circle</span>
            最近保存：{{ lastSavedAt }}
          </span>
        </div>
      </div>
    </header>

    <!-- ======== 编辑器三栏主体 ======== -->
    <div class="ed-body">
      <!-- 左栏：大纲 Outline -->
      <aside class="ed-outline">
        <div class="ed-outline__header">
          <span class="ed-outline__title">大纲</span>
          <button class="ed-outline__add" aria-label="添加标题" @click="insertMd('heading')">
            <span class="material-symbols-rounded">add</span>
          </button>
        </div>
        <nav class="ed-outline__list">
          <template v-for="(h, hi) in outlineHeadings" :key="hi">
            <div
              class="ed-outline__item"
              :class="{ 'ed-outline__item--h3': h.level === 3 }"
              @click="scrollToHeading(h.line)"
            >
              <span class="ed-outline__item-label">{{ h.text }}</span>
              <button class="ed-outline__item-remove" @click.stop="removeHeading(h.line)" aria-label="移除标题">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
          </template>
          <div v-if="!outlineHeadings.length" class="ed-outline__empty">
            添加标题后会自动生成大纲
          </div>
        </nav>
      </aside>

      <!-- 中栏：主编辑区 -->
      <main class="ed-main">
        <!-- 格式化工具栏 -->
        <div class="ed-toolbar">
          <div class="ed-toolbar__left">
            <div class="ed-toolbar__heading-wrap">
              <button class="ed-toolbar__btn ed-toolbar__heading-btn" @click="headingMenuOpen = !headingMenuOpen">
                {{ headingLabel }} <span class="material-symbols-rounded">expand_more</span>
              </button>
              <div class="ed-toolbar__heading-menu ed-dropdown-animate" :class="{ 'ed-dropdown-animate--open': headingMenuOpen }">
                <button v-for="h in headingOptions" :key="h.key" @click="insertMd(h.key); headingMenuOpen = false"
                  class="ed-toolbar__heading-option" :class="{ 'ed-toolbar__heading-option--active': headingLabel === h.label }">
                  <span :class="'ed-toolbar__heading-preview ed-toolbar__heading-preview--' + h.key">{{ h.label }}</span>
                </button>
              </div>
            </div>
            <div class="ed-toolbar__divider"></div>
            <button class="ed-toolbar__icon-btn" @click="insertMd('bold')" title="粗体（Ctrl+B）"><strong>B</strong></button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('italic')" title="斜体（Ctrl+I）"><em>I</em></button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('strikethrough')" title="删除线"><s>S</s></button>
            <div class="ed-toolbar__divider"></div>
            <button class="ed-toolbar__icon-btn" @click="insertMd('link')" title="插入链接">
              <span class="material-symbols-rounded">link</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="imageDialogOpen = true" title="插入图片">
              <span class="material-symbols-rounded">image</span>
            </button>
            <div class="ed-toolbar__divider"></div>
            <button class="ed-toolbar__icon-btn" @click="insertMd('ul')" title="无序列表">
              <span class="material-symbols-rounded">format_list_bulleted</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('ol')" title="有序列表">
              <span class="material-symbols-rounded">format_list_numbered</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('quote')" title="引用">
              <span class="material-symbols-rounded">format_quote</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('code')" title="行内代码">
              <span class="material-symbols-rounded">code</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('codeblock')" title="代码块">
              <span class="material-symbols-rounded">data_object</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('table')" title="插入表格">
              <span class="material-symbols-rounded">table_chart</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="insertMd('hr')" title="分割线">
              <span class="material-symbols-rounded">horizontal_rule</span>
            </button>
          </div>
          <div class="ed-toolbar__right">
            <button class="ed-toolbar__icon-btn" :class="{ 'ed-toolbar__icon-btn--active': markdownTab === 'split' }" @click="markdownTab = markdownTab === 'split' ? 'edit' : 'split'" title="分栏视图">
              <span class="material-symbols-rounded">vertical_split</span>
            </button>
            <button class="ed-toolbar__icon-btn" :class="{ 'ed-toolbar__icon-btn--active': markdownTab === 'preview' }" @click="markdownTab = markdownTab === 'preview' ? 'edit' : 'preview'" title="预览">
              <span class="material-symbols-rounded">visibility</span>
            </button>
            <button class="ed-toolbar__icon-btn" @click="toggleFullscreen" title="全屏">
              <span class="material-symbols-rounded">fullscreen</span>
            </button>
          </div>
        </div>

        <!-- 标题 / 摘要 / 内容 -->
        <div class="ed-content">
          <input
            class="ed-content__title"
            :value="form.title"
            @input="form.title = $event.target.value"
            placeholder="文章标题…"
          />
          <input
            class="ed-content__excerpt"
            :value="form.description"
            @input="form.description = $event.target.value"
            placeholder="添加简短摘要…"
          />
          <div class="ed-content__editor-body" :class="'ed-content__editor-body--' + markdownTab">
            <textarea
              v-show="markdownTab === 'edit' || markdownTab === 'split'"
              ref="textareaRef"
              class="ed-content__textarea"
              :value="form.content"
              @input="onTextareaInput"
              placeholder="开始撰写文章…"
              spellcheck="false"
            ></textarea>
            <div
              v-show="markdownTab === 'preview' || markdownTab === 'split'"
              class="ed-content__preview markdown-body"
              v-html="renderedMarkdown"
            ></div>
          </div>
        </div>

        <!-- 底部状态栏 -->
        <div class="ed-bottombar">
          <div class="ed-bottombar__left">
            <span class="ed-bottombar__mode-label">Markdown</span>
          </div>
          <div class="ed-bottombar__right">
            <span class="ed-bottombar__stat">{{ wordCount }} 字</span>
            <span class="ed-bottombar__stat">{{ charCount }} 个字符</span>
            <span class="ed-bottombar__stat">{{ readTime }} 分钟阅读</span>
            <a class="ed-bottombar__icon-btn" href="https://www.markdownguide.org/cheat-sheet/" target="_blank" rel="noopener" title="Markdown 语法指南">
              <span class="material-symbols-rounded">help</span>
            </a>
          </div>
        </div>
      </main>

      <!-- 右栏：文档设置 -->
      <aside class="ed-settings">
        <!-- Header -->
        <div class="ed-settings__header">设置</div>

        <!-- Document Content -->
        <div class="ed-settings__content">
          <!-- Status -->
          <div class="ed-settings__section ed-settings__status-section">
            <h4 class="ed-settings__section-title">状态</h4>
            <div class="ed-settings__dropdown-wrap">
              <button class="ed-settings__dropdown" @click="statusDropdownEditorOpen = !statusDropdownEditorOpen">
                <span class="ed-settings__status-dot" :class="form.isPublished ? 'ed-settings__status-dot--published' : 'ed-settings__status-dot--draft'"></span>
                {{ form.isPublished ? '已发布' : '草稿' }}
                <span class="material-symbols-rounded ed-settings__dropdown-arrow">expand_more</span>
              </button>
              <div class="ed-settings__dropdown-menu ed-dropdown-animate" :class="{ 'ed-dropdown-animate--open': statusDropdownEditorOpen }">
                <button @click="form.isPublished = false; statusDropdownEditorOpen = false">
                  <span class="ed-settings__status-dot ed-settings__status-dot--draft"></span> 草稿
                </button>
                <button @click="form.isPublished = true; statusDropdownEditorOpen = false">
                  <span class="ed-settings__status-dot ed-settings__status-dot--published"></span> 已发布
                </button>
              </div>
            </div>
            <p class="ed-settings__helper">
              {{ form.isPublished ? '文章已发布，读者可以查看。' : '文章处于草稿状态，读者无法查看。' }}
            </p>
          </div>

          <!-- Category -->
          <div class="ed-settings__section ed-settings__category-section">
            <h4 class="ed-settings__section-title">分类</h4>
            <div class="ed-settings__dropdown-wrap">
              <button class="ed-settings__dropdown" @click="categoryEditorOpen = !categoryEditorOpen">
                <span class="material-symbols-rounded">folder</span>
                {{ form.tagsDisplay ? formTags[0] : '选择分类' }}
                <span class="material-symbols-rounded ed-settings__dropdown-arrow">expand_more</span>
              </button>
              <div class="ed-settings__dropdown-menu ed-dropdown-animate" :class="{ 'ed-dropdown-animate--open': categoryEditorOpen }">
                <button v-for="cat in editorCategoryOptions" :key="cat" @click="setCategory(cat); categoryEditorOpen = false">
                  <span class="material-symbols-rounded">folder</span> {{ cat }}
                </button>
                <button v-if="!editorCategoryOptions.length" disabled class="ed-settings__dropdown-empty">
                  暂无可用分类
                </button>
              </div>
            </div>
          </div>

          <!-- Date -->
          <div class="ed-settings__section">
            <h4 class="ed-settings__section-title">发布日期</h4>
            <div class="ed-settings__date-input-wrap">
              <span class="material-symbols-rounded ed-settings__date-icon">calendar_today</span>
              <input class="ed-settings__date-input" type="date" v-model="form.date" />
              <button v-if="form.date" class="ed-settings__date-clear" @click="form.date = ''" aria-label="清除日期">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
            <p class="ed-settings__helper">{{ form.date ? '自定义发布日期' : '留空则使用实际发布时间' }}</p>
          </div>

          <!-- Tags -->
          <div class="ed-settings__section">
            <h4 class="ed-settings__section-title">标签</h4>
            <div class="ed-settings__tags">
              <span
                v-for="(tag, ti) in formTags"
                :key="ti"
                class="ed-settings__tag"
              >
                {{ tag }}
                <button class="ed-settings__tag-remove" @click="removeTag(tag)">
                  <span class="material-symbols-rounded">close</span>
                </button>
              </span>
              <button class="ed-settings__tag-add" @click="showTagInput = true">
                <span class="material-symbols-rounded">add</span>
                添加标签
              </button>
            </div>
            <div v-if="showTagInput" class="ed-settings__tag-input-row">
              <input
                class="ed-settings__tag-input"
                v-model="newTagValue"
                @keydown.enter="addTag"
                @keydown.escape="showTagInput = false; newTagValue = ''"
                placeholder="标签名称"
                autofocus
              />
              <button class="ed-settings__tag-input-confirm" @click="addTag">
                <span class="material-symbols-rounded">check</span>
              </button>
            </div>
          </div>

          <!-- Featured Image -->
          <div class="ed-settings__section">
            <h4 class="ed-settings__section-title">封面图</h4>
            <div class="ed-settings__featured">
              <div v-if="form.featuredImage" class="ed-settings__featured-preview" @click="featuredImageExpanded = !featuredImageExpanded">
                <img :src="form.featuredImage" :alt="form.featuredImageAlt || '封面图'" />
              </div>
              <div v-else class="ed-settings__featured-placeholder" @click="featuredImageExpanded = !featuredImageExpanded">
                <span class="material-symbols-rounded">add_photo_alternate</span>
                <span>点击添加图片地址</span>
              </div>
              <div v-if="featuredImageExpanded" class="ed-settings__featured-form">
                <label class="ed-settings__alt-label">图片地址</label>
                <input class="ed-settings__alt-input" v-model="form.featuredImage" placeholder="https://example.com/image.png" />
                <label class="ed-settings__alt-label" style="margin-top:8px">替代文本</label>
                <input class="ed-settings__alt-input" v-model="form.featuredImageAlt" placeholder="描述图片内容…" />
                <div class="ed-settings__featured-actions">
                  <button v-if="form.featuredImage" class="ed-btn ed-btn--sm ed-btn--outlined" @click="form.featuredImage = ''; form.featuredImageAlt = ''">
                    <span class="material-symbols-rounded">delete</span> 移除
                  </button>
                  <button class="ed-btn ed-btn--sm ed-btn--outlined" @click="featuredImageExpanded = false">
                    完成
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- More Options -->
          <div class="ed-settings__section ed-settings__section--collapsible" @click="moreExpanded = !moreExpanded">
            <h4 class="ed-settings__section-title">
              更多选项
              <span class="material-symbols-rounded ed-settings__section-arrow" :class="{ 'ed-settings__section-arrow--open': moreExpanded }">expand_more</span>
            </h4>
          </div>
          <div class="ed-settings__collapsible-body ed-settings__collapsible-body--more" :class="{ 'ed-settings__collapsible-body--open': moreExpanded }">
            <div class="ed-settings__section">
              <label class="ed-settings__alt-label">路径标识（Slug）</label>
              <input class="ed-settings__alt-input" v-model="form.slug" placeholder="根据标题自动生成" />
              <p class="ed-settings__helper">留空则根据标题自动生成</p>
            </div>

            <!-- Up Next 显示控制 -->
            <div class="ed-settings__section" style="margin-top: 12px;">
              <div class="ed-toggle-row">
                <label class="ed-toggle-row__label">显示“接下来阅读”栏目</label>
                <button
                  class="ed-toggle-switch"
                  :class="{ 'ed-toggle-switch--on': form.showUpNext }"
                  @click="form.showUpNext = !form.showUpNext"
                  type="button"
                  :aria-pressed="form.showUpNext"
                >
                  <span class="ed-toggle-switch__thumb"></span>
                </button>
              </div>
            </div>

            <!-- 关联文章管理 -->
            <div v-if="form.showUpNext" class="ed-settings__section" style="margin-top: 12px;">
              <label class="ed-settings__alt-label">关联文章</label>
              <p class="ed-settings__helper">选择要显示在“接下来阅读”中的文章；留空则自动推荐。</p>

              <!-- 已关联文章列表 -->
              <div v-if="form.relatedArticles.length > 0" class="ed-related-list">
                <div v-for="(ra, ri) in form.relatedArticles" :key="ra.slug" class="ed-related-item">
                  <span class="ed-related-item__title">{{ ra.title || ra.slug }}</span>
                  <button class="ed-related-item__remove" @click="removeRelatedArticle(ri)" type="button" title="移除">
                    <span class="material-symbols-rounded">close</span>
                  </button>
                </div>
              </div>

              <!-- 搜索添加关联文章 -->
              <div class="ed-related-search" ref="relatedSearchRef">
                <input
                  class="ed-settings__alt-input"
                  :value="relatedSearchQuery"
                  @input="onRelatedSearchInput"
                  placeholder="搜索要关联的文章…"
                  @focus="relatedSearchQuery && searchRelatedArticles(relatedSearchQuery)"
                />
                <!-- 搜索结果下拉 — Teleport 到 body 避免 overflow 裁切 -->
                <Teleport to="body">
                  <div v-if="relatedSearchOpen && (relatedSearchResults.length > 0 || relatedSearchLoading)"
                    class="ed-related-dropdown"
                    :style="relatedDropdownStyle"
                  >
                    <div v-if="relatedSearchLoading" class="ed-related-dropdown__loading">搜索中…</div>
                    <button
                      v-for="result in relatedSearchResults"
                      :key="result.documentId"
                      class="ed-related-dropdown__item"
                      @click="addRelatedArticle(result)"
                      type="button"
                    >
                      <span class="ed-related-dropdown__title">{{ result.title }}</span>
                      <span class="ed-related-dropdown__slug">{{ result.slug }}</span>
                    </button>
                  </div>
                </Teleport>
              </div>
            </div>
          </div>

          <!-- Delete -->
          <div class="ed-settings__section ed-settings__section--danger">
            <button type="button" class="ed-settings__delete-btn" @click="$emit('remove')">
              <span class="material-symbols-rounded" aria-hidden="true">{{ isTrash ? 'delete_forever' : 'delete' }}</span>
              {{ isTrash ? '永久删除' : '移至回收站' }}
            </button>
          </div>
        </div>
      </aside>
    </div>

    <!-- 图片插入对话框 -->
    <ArticleImageDialog v-model="imageDialogOpen" :token="token" @insert="onImageInsert" />

    <!-- 博客预览弹窗 -->
    <ArticlePreviewModal v-model="showPreviewDialog" :title="form.title" :date="form.date" :description="form.description" :html="previewHtml" />
  </section>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { cmList } from '@/services/articleService'
import { Marked } from 'marked'
import ArticleImageDialog from './ArticleImageDialog.vue'
import ArticlePreviewModal from './ArticlePreviewModal.vue'

const props = defineProps({
  form: { type: Object, required: true },
  saving: { type: Boolean, default: false },
  articles: { type: Array, default: () => [] },
  token: { type: String, required: true },
  editorTransition: { type: String, default: '' },
  lastSavedAt: { type: String, default: '' },
  isTrash: { type: Boolean, default: false },
})
const emit = defineEmits(['save', 'close', 'remove'])
const router = useRouter()
const searchShortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

function searchOtherArticles() {
  emit('close')
  router.push({ path: '/admin', query: { tab: 'articles', focusSearch: '1' } })
}

function handleEditorKeydown(event) {
  if (event.defaultPrevented || event.isComposing || event.altKey) return
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchOtherArticles()
  }
}

document.addEventListener('keydown', handleEditorKeydown)

const UID = 'api::article.article'

// ===== 编辑器 UI 状态 =====
const markdownTab = ref('edit')
const statusDropdownEditorOpen = ref(false)
const categoryEditorOpen = ref(false)
const moreExpanded = ref(false)
const featuredImageExpanded = ref(false)
const showTagInput = ref(false)
const newTagValue = ref('')
const headingMenuOpen = ref(false)

// ===== 关联文章搜索 =====
const relatedSearchQuery = ref('')
const relatedSearchResults = ref([])
const relatedSearchOpen = ref(false)
const relatedSearchLoading = ref(false)
const relatedSearchRef = ref(null)
const relatedDropdownStyle = ref({})

watch(relatedSearchOpen, (open) => {
  if (open && relatedSearchRef.value) {
    nextTick(() => {
      const rect = relatedSearchRef.value.getBoundingClientRect()
      relatedDropdownStyle.value = {
        position: 'fixed',
        top: `${rect.bottom + 4}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        zIndex: 9999,
      }
    })
  }
})

const headingOptions = [
  { key: 'paragraph', label: '正文' },
  { key: 'h2', label: '二级标题' },
  { key: 'h3', label: '三级标题' },
  { key: 'h4', label: '四级标题' },
]
const headingLabel = computed(() => '二级标题') // 默认标题层级

// ===== 图片插入对话框 =====
const imageDialogOpen = ref(false)
const textareaRef = ref(null)

function onImageInsert(md) {
  const ta = textareaRef.value
  if (!ta) {
    props.form.content += '\n' + md + '\n'
    return
  }
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const before = ta.value.substring(0, start)
  const after = ta.value.substring(end)
  const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : ''
  const suffix = after.length > 0 && !after.startsWith('\n') ? '\n' : ''
  props.form.content = before + prefix + md + suffix + after
  nextTick(() => {
    ta.focus()
    const newPos = start + prefix.length + md.length + suffix.length
    ta.setSelectionRange(newPos, newPos)
  })
}

// ===== 预览 =====
const showPreviewDialog = ref(false)
const previewHtml = computed(() => {
  try {
    return editorMarked.parse(props.form.content || '')
  } catch {
    return props.form.content || ''
  }
})

function onPreview() {
  showPreviewDialog.value = true
}

// ===== Markdown 渲染 =====
const editorMarked = new Marked()
editorMarked.use({
  renderer: {
    image(href, title, text) {
      let src, caption, alt
      if (typeof href === 'object' && href !== null) {
        src = href.href || ''
        caption = href.title || ''
        alt = href.text || ''
      } else {
        src = href || ''
        caption = title || ''
        alt = text || ''
      }
      const displayCaption = alt || caption
      const figcaption = displayCaption
        ? `\n      <figcaption>\n        <span class="caption">${displayCaption}</span>\n      </figcaption>`
        : ''
      return `<div class="mio-image-elem">\n    <figure>\n      <div class="bordered">\n        <img src="${src}" alt="${displayCaption}" loading="lazy">\n      </div>${figcaption}\n    </figure>\n  </div>`
    }
  }
})

const renderedMarkdown = computed(() => {
  try {
    return editorMarked.parse(props.form.content || '')
  } catch {
    return props.form.content || ''
  }
})

// ===== 字符/行统计 =====
const charCount = computed(() => (props.form.content || '').length)
const lineCount = computed(() => {
  const c = props.form.content || ''
  return c ? c.split('\n').length : 0
})
const wordCount = computed(() => {
  const c = props.form.content || ''
  if (!c.trim()) return 0
  const cjk = (c.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length
  const enWords = c.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').trim().split(/\s+/).filter(Boolean).length
  return cjk + enWords
})
const readTime = computed(() => {
  const w = wordCount.value
  return Math.max(1, Math.ceil(w / 250))
})

// ===== 大纲提取 =====
const outlineHeadings = computed(() => {
  const lines = (props.form.content || '').split('\n')
  const headings = []
  lines.forEach((line, idx) => {
    const h2Match = line.match(/^##\s+(.+)/)
    const h3Match = line.match(/^###\s+(.+)/)
    if (h2Match) headings.push({ level: 2, text: h2Match[1].replace(/[*_`~]/g, '').trim(), line: idx })
    else if (h3Match) headings.push({ level: 3, text: h3Match[1].replace(/[*_`~]/g, '').trim(), line: idx })
  })
  return headings
})

// ===== 编辑器 Tag 管理 =====
const formTags = computed(() => {
  return props.form.tagsDisplay
    ? props.form.tagsDisplay.split(/[,，]/).map(t => t.trim()).filter(Boolean)
    : []
})

function removeTag(tag) {
  const tags = formTags.value.filter(t => t !== tag)
  props.form.tagsDisplay = tags.join(', ')
}

function addTag() {
  const val = newTagValue.value.trim()
  if (!val) return
  const tags = [...formTags.value]
  if (!tags.includes(val)) {
    tags.push(val)
    props.form.tagsDisplay = tags.join(', ')
  }
  newTagValue.value = ''
  showTagInput.value = false
}

// ===== Category 选项（从全部文章的 tags 去重获取） =====
const editorCategoryOptions = computed(() => {
  const tagSet = new Set()
  props.articles.forEach(a => {
    const tags = Array.isArray(a.tags) ? a.tags : []
    tags.forEach(t => tagSet.add(t))
  })
  return [...tagSet].sort()
})

function setCategory(cat) {
  const tags = [...formTags.value]
  if (tags.length > 0) {
    tags[0] = cat
  } else {
    tags.push(cat)
  }
  props.form.tagsDisplay = tags.join(', ')
}

function scrollToHeading(lineIdx) {
  const ta = textareaRef.value
  if (!ta) return
  const lines = ta.value.split('\n')
  let pos = 0
  for (let i = 0; i < lineIdx; i++) pos += lines[i].length + 1
  ta.focus()
  ta.setSelectionRange(pos, pos)

  const style = getComputedStyle(ta)
  const shadow = document.createElement('div')
  shadow.style.cssText = [
    'position:absolute', 'visibility:hidden', 'white-space:pre-wrap',
    'word-wrap:break-word', 'overflow-wrap:break-word',
    `width:${style.width}`, `padding:${style.padding}`,
    `border:${style.border}`, `font:${style.font}`,
    `line-height:${style.lineHeight}`, `letter-spacing:${style.letterSpacing}`,
    `tab-size:${style.tabSize}`
  ].join(';')
  shadow.textContent = ta.value.substring(0, pos) + '\n'
  document.body.appendChild(shadow)
  const targetScroll = shadow.scrollHeight - ta.clientHeight / 3
  document.body.removeChild(shadow)

  ta.scrollTop = Math.max(0, targetScroll)
}

function removeHeading(lineIdx) {
  const lines = (props.form.content || '').split('\n')
  lines[lineIdx] = lines[lineIdx].replace(/^#{1,6}\s+/, '')
  props.form.content = lines.join('\n')
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

// ===== 关联文章搜索与管理 =====
function handleClickOutside(e) {
  if (headingMenuOpen.value && !e.target.closest('.ed-toolbar__heading-wrap')) {
    headingMenuOpen.value = false
  }
  if (statusDropdownEditorOpen.value && !e.target.closest('.ed-settings__status-section')) {
    statusDropdownEditorOpen.value = false
  }
  if (categoryEditorOpen.value && !e.target.closest('.ed-settings__category-section')) {
    categoryEditorOpen.value = false
  }
  if (relatedSearchOpen.value && !e.target.closest('.ed-related-search') && !e.target.closest('.ed-related-dropdown')) {
    relatedSearchOpen.value = false
  }
}
document.addEventListener('click', handleClickOutside, true)
onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside, true)
  document.removeEventListener('keydown', handleEditorKeydown)
  clearTimeout(relatedSearchTimer)
})

let relatedSearchTimer = null

async function searchRelatedArticles(query) {
  if (!query || query.trim().length < 1) {
    relatedSearchResults.value = []
    relatedSearchOpen.value = false
    return
  }
  relatedSearchLoading.value = true
  relatedSearchOpen.value = true
  try {
    const { results } = await cmList(props.token, UID, {
      pageSize: 10,
      sort: ['createdAt:desc'],
      filters: {
        title: { $containsi: query.trim() },
      },
    })
    const currentSlug = props.form.slug || null
    const existingSlugs = new Set(props.form.relatedArticles.map(a => a.slug))
    if (currentSlug) existingSlugs.add(currentSlug)
    relatedSearchResults.value = results.filter(a => !existingSlugs.has(a.slug) && a.status === 'published')
  } catch (e) {
    console.error('[ArticleEditor] 搜索关联文章失败:', e)
    relatedSearchResults.value = []
  } finally {
    relatedSearchLoading.value = false
  }
}

function onRelatedSearchInput(e) {
  const query = e.target.value
  relatedSearchQuery.value = query
  clearTimeout(relatedSearchTimer)
  relatedSearchTimer = setTimeout(() => searchRelatedArticles(query), 300)
}

function addRelatedArticle(art) {
  props.form.relatedArticles.push({
    slug: art.slug || '',
    title: art.title || '',
  })
  relatedSearchQuery.value = ''
  relatedSearchResults.value = []
  relatedSearchOpen.value = false
}

function removeRelatedArticle(index) {
  props.form.relatedArticles.splice(index, 1)
}

// ===== Markdown 工具栏插入 =====
function onTextareaInput(e) {
  props.form.content = e.target.value
}

function insertMd(type) {
  const ta = textareaRef.value
  if (!ta) return
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const sel = ta.value.substring(start, end)
  let before = '', after = '', newCursorOffset = 0

  switch (type) {
    case 'paragraph':
      {
        const lines = ta.value.split('\n')
        let lineStart = ta.value.substring(0, start).lastIndexOf('\n') + 1
        const currentLineIdx = ta.value.substring(0, lineStart).split('\n').length - 1
        const currentLine = lines[currentLineIdx] || ''
        const headingMatch = currentLine.match(/^(#{1,6}\s+)/)
        if (headingMatch) {
          lines[currentLineIdx] = currentLine.replace(/^#{1,6}\s+/, '')
          props.form.content = lines.join('\n')
          nextTick(() => ta.focus())
        }
        return
      }
    case 'h2':
    case 'heading':
      before = '## '; after = ''; newCursorOffset = before.length; break
    case 'h3':
      before = '### '; after = ''; newCursorOffset = before.length; break
    case 'h4':
      before = '#### '; after = ''; newCursorOffset = before.length; break
    case 'bold':
      before = '**'; after = '**'; newCursorOffset = sel ? before.length + sel.length + after.length : before.length
      break
    case 'italic':
      before = '*'; after = '*'; newCursorOffset = sel ? before.length + sel.length + after.length : before.length
      break
    case 'strikethrough':
      before = '~~'; after = '~~'; newCursorOffset = sel ? before.length + sel.length + after.length : before.length
      break
    case 'link':
      before = '['; after = '](url)'; newCursorOffset = before.length + (sel || 'text').length
      break
    case 'image':
      before = '!['; after = '](url)'; newCursorOffset = before.length + (sel || 'alt').length
      break
    case 'code':
      before = '`'; after = '`'; newCursorOffset = sel ? before.length + sel.length + after.length : before.length
      break
    case 'codeblock':
      before = '```\n'; after = '\n```'; newCursorOffset = before.length
      break
    case 'ul':
      before = '- '; after = ''; newCursorOffset = before.length
      break
    case 'ol':
      before = '1. '; after = ''; newCursorOffset = before.length
      break
    case 'quote':
      before = '> '; after = ''; newCursorOffset = before.length
      break
    case 'hr':
      before = '\n---\n'; after = ''; newCursorOffset = before.length
      break
    case 'table':
      before = '\n| 标题 1 | 标题 2 | 标题 3 |\n| --- | --- | --- |\n| '; after = ' |  |  |\n'; newCursorOffset = before.length
      break
  }

  const replacement = before + sel + after
  const newContent = ta.value.substring(0, start) + replacement + ta.value.substring(end)
  props.form.content = newContent

  nextTick(() => {
    ta.focus()
    const cursorPos = sel ? start + newCursorOffset : start + newCursorOffset
    ta.setSelectionRange(cursorPos, cursorPos)
  })
}
</script>
