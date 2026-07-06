<template>
  <div class="article-manager">
    <!-- ======== 缓冲进度条 ======== -->
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <!-- ======== 骨架屏 ======== -->
    <div v-if="!loader.dataLoaded.value" class="skeleton-container">
      <div class="skeleton skeleton--page-title"></div>
      <div class="skeleton skeleton--subtitle"></div>
      <div class="skeleton skeleton--filter-bar"></div>
      <div class="skeleton-list">
        <div class="skeleton skeleton--row" v-for="n in 5" :key="n"></div>
      </div>
      <div class="skeleton skeleton--bottom-bar"></div>
    </div>

    <!-- ======== 真实内容 ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">

      <!-- ======== 编辑器模式 ======== -->
      <section v-if="editingIndex !== -1" class="ed" :class="{ 'ed--enter': editorTransition === 'enter' }">
        <!-- ======== 编辑器 Topbar ======== -->
        <header class="ed-topbar">
          <!-- Row 1: Search + Action buttons -->
          <div class="ed-topbar__row1">
            <div class="ed-topbar__search">
              <span class="material-symbols-rounded">search</span>
              <input type="text" class="ed-topbar__search-input" placeholder="Search articles..." />
              <span class="ed-topbar__search-shortcut">⌘K</span>
            </div>
            <div class="ed-topbar__actions">
              <button class="ed-btn ed-btn--outlined" @click="onPreview" :disabled="saving">
                <span class="material-symbols-rounded">visibility</span>
                Preview
              </button>
              <button class="ed-btn ed-btn--outlined" @click="onSaveDraft" :disabled="saving">
                <span class="material-symbols-rounded">save</span>
                {{ saving ? 'Saving...' : 'Save' }}
              </button>
              <button class="ed-btn ed-btn--filled" @click="onSavePublish" :disabled="saving">
                <span class="material-symbols-rounded">upload</span>
                {{ saving ? 'Publishing...' : 'Publish' }}
              </button>
            </div>
          </div>
          <!-- Row 2: Breadcrumb + Save status -->
          <div class="ed-topbar__row2">
            <div class="ed-topbar__breadcrumb">
              <button class="ed-topbar__back" @click="closeEditor" aria-label="返回列表">
                <span class="material-symbols-rounded">arrow_back</span>
              </button>
              <span class="ed-topbar__crumb" @click="closeEditor">Articles</span>
              <span class="material-symbols-rounded ed-topbar__chevron">chevron_right</span>
              <span class="ed-topbar__current">{{ form.title || '未命名文章' }}</span>
              <span class="ed-topbar__badge" :class="form.isPublished ? 'ed-topbar__badge--published' : 'ed-topbar__badge--draft'">
                {{ form.isPublished ? 'Published' : 'Draft' }}
              </span>
            </div>
            <div class="ed-topbar__save">
              <span v-if="lastSavedAt" class="ed-topbar__save-status">
                <span class="material-symbols-rounded ed-topbar__save-check">check_circle</span>
                Last saved {{ lastSavedAt }}
              </span>
            </div>
          </div>
        </header>

        <!-- ======== 编辑器三栏主体 ======== -->
        <div class="ed-body">
          <!-- 左栏：大纲 Outline -->
          <aside class="ed-outline">
            <div class="ed-outline__header">
              <span class="ed-outline__title">Outline</span>
              <button class="ed-outline__add" aria-label="Add heading" @click="insertMd('heading')">
                <span class="material-symbols-rounded">add</span>
              </button>
            </div>
            <nav class="ed-outline__list">
              <template v-for="(h, hi) in outlineHeadings" :key="hi">
                <button
                  class="ed-outline__item"
                  :class="{ 'ed-outline__item--h3': h.level === 3 }"
                  @click="scrollToHeading(h.line)"
                >
                  <span class="ed-outline__item-label">{{ h.text }}</span>
                  <button class="ed-outline__item-remove" @click.stop="removeHeading(h.line)" aria-label="Remove heading">
                    <span class="material-symbols-rounded">close</span>
                  </button>
                </button>
              </template>
              <div v-if="!outlineHeadings.length" class="ed-outline__empty">
                Add headings to create an outline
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
                <button class="ed-toolbar__icon-btn" @click="insertMd('bold')" title="Bold (Ctrl+B)"><strong>B</strong></button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('italic')" title="Italic (Ctrl+I)"><em>I</em></button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('strikethrough')" title="Strikethrough"><s>S</s></button>
                <div class="ed-toolbar__divider"></div>
                <button class="ed-toolbar__icon-btn" @click="insertMd('link')" title="Insert link">
                  <span class="material-symbols-rounded">link</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="imageDialogOpen = true" title="Insert image">
                  <span class="material-symbols-rounded">image</span>
                </button>
                <div class="ed-toolbar__divider"></div>
                <button class="ed-toolbar__icon-btn" @click="insertMd('ul')" title="Bullet list">
                  <span class="material-symbols-rounded">format_list_bulleted</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('ol')" title="Numbered list">
                  <span class="material-symbols-rounded">format_list_numbered</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('quote')" title="Blockquote">
                  <span class="material-symbols-rounded">format_quote</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('code')" title="Inline code">
                  <span class="material-symbols-rounded">code</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('codeblock')" title="Code block">
                  <span class="material-symbols-rounded">data_object</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('table')" title="Insert table">
                  <span class="material-symbols-rounded">table_chart</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="insertMd('hr')" title="Horizontal rule">
                  <span class="material-symbols-rounded">horizontal_rule</span>
                </button>
              </div>
              <div class="ed-toolbar__right">
                <button class="ed-toolbar__icon-btn" :class="{ 'ed-toolbar__icon-btn--active': markdownTab === 'split' }" @click="markdownTab = markdownTab === 'split' ? 'edit' : 'split'" title="Split view">
                  <span class="material-symbols-rounded">vertical_split</span>
                </button>
                <button class="ed-toolbar__icon-btn" :class="{ 'ed-toolbar__icon-btn--active': markdownTab === 'preview' }" @click="markdownTab = markdownTab === 'preview' ? 'edit' : 'preview'" title="Preview">
                  <span class="material-symbols-rounded">visibility</span>
                </button>
                <button class="ed-toolbar__icon-btn" @click="toggleFullscreen" title="Fullscreen">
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
                placeholder="Article title..."
              />
              <input
                class="ed-content__excerpt"
                :value="form.description"
                @input="form.description = $event.target.value"
                placeholder="Add a short description or excerpt for your article..."
              />
              <div class="ed-content__editor-body" :class="'ed-content__editor-body--' + markdownTab">
                <textarea
                  v-show="markdownTab === 'edit' || markdownTab === 'split'"
                  ref="textareaRef"
                  class="ed-content__textarea"
                  :value="form.content"
                  @input="onTextareaInput"
                  placeholder="Start writing your article..."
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
                <span class="ed-bottombar__stat">{{ wordCount }} words</span>
                <span class="ed-bottombar__stat">{{ charCount }} characters</span>
                <span class="ed-bottombar__stat">{{ readTime }} min read</span>
                <a class="ed-bottombar__icon-btn" href="https://www.markdownguide.org/cheat-sheet/" target="_blank" rel="noopener" title="Markdown guide">
                  <span class="material-symbols-rounded">help</span>
                </a>
              </div>
            </div>
          </main>

          <!-- 右栏：文档设置 -->
          <aside class="ed-settings">
            <!-- Header -->
            <div class="ed-settings__header">Settings</div>

            <!-- Document Content -->
            <div class="ed-settings__content">
              <!-- Status -->
              <div class="ed-settings__section ed-settings__status-section">
                <h4 class="ed-settings__section-title">Status</h4>
                <div class="ed-settings__dropdown-wrap">
                  <button class="ed-settings__dropdown" @click="statusDropdownEditorOpen = !statusDropdownEditorOpen">
                    <span class="ed-settings__status-dot" :class="form.isPublished ? 'ed-settings__status-dot--published' : 'ed-settings__status-dot--draft'"></span>
                    {{ form.isPublished ? 'Published' : 'Draft' }}
                    <span class="material-symbols-rounded ed-settings__dropdown-arrow">expand_more</span>
                  </button>
                  <div class="ed-settings__dropdown-menu ed-dropdown-animate" :class="{ 'ed-dropdown-animate--open': statusDropdownEditorOpen }">
                    <button @click="form.isPublished = false; statusDropdownEditorOpen = false">
                      <span class="ed-settings__status-dot ed-settings__status-dot--draft"></span> Draft
                    </button>
                    <button @click="form.isPublished = true; statusDropdownEditorOpen = false">
                      <span class="ed-settings__status-dot ed-settings__status-dot--published"></span> Published
                    </button>
                  </div>
                </div>
                <p class="ed-settings__helper">
                  {{ form.isPublished ? 'This article is published and visible to readers.' : 'This article is in draft mode and not visible to readers.' }}
                </p>
              </div>

              <!-- Category -->
              <div class="ed-settings__section ed-settings__category-section">
                <h4 class="ed-settings__section-title">Category</h4>
                <div class="ed-settings__dropdown-wrap">
                  <button class="ed-settings__dropdown" @click="categoryEditorOpen = !categoryEditorOpen">
                    <span class="material-symbols-rounded">folder</span>
                    {{ form.tagsDisplay ? formTags[0] : 'Select category' }}
                    <span class="material-symbols-rounded ed-settings__dropdown-arrow">expand_more</span>
                  </button>
                  <div class="ed-settings__dropdown-menu ed-dropdown-animate" :class="{ 'ed-dropdown-animate--open': categoryEditorOpen }">
                    <button v-for="cat in editorCategoryOptions" :key="cat" @click="setCategory(cat); categoryEditorOpen = false">
                      <span class="material-symbols-rounded">folder</span> {{ cat }}
                    </button>
                    <button v-if="!editorCategoryOptions.length" disabled class="ed-settings__dropdown-empty">
                      No categories available
                    </button>
                  </div>
                </div>
              </div>

              <!-- Date -->
              <div class="ed-settings__section">
                <h4 class="ed-settings__section-title">Date</h4>
                <div class="ed-settings__date-input-wrap">
                  <span class="material-symbols-rounded ed-settings__date-icon">calendar_today</span>
                  <input class="ed-settings__date-input" type="date" v-model="form.date" />
                  <button v-if="form.date" class="ed-settings__date-clear" @click="form.date = ''" aria-label="Clear date">
                    <span class="material-symbols-rounded">close</span>
                  </button>
                </div>
                <p class="ed-settings__helper">{{ form.date ? 'Custom publish date' : 'Auto-set from publish time' }}</p>
              </div>

              <!-- Tags -->
              <div class="ed-settings__section">
                <h4 class="ed-settings__section-title">Tags</h4>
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
                    Add tag
                  </button>
                </div>
                <div v-if="showTagInput" class="ed-settings__tag-input-row">
                  <input
                    class="ed-settings__tag-input"
                    v-model="newTagValue"
                    @keydown.enter="addTag"
                    @keydown.escape="showTagInput = false; newTagValue = ''"
                    placeholder="Tag name"
                    autofocus
                  />
                  <button class="ed-settings__tag-input-confirm" @click="addTag">
                    <span class="material-symbols-rounded">check</span>
                  </button>
                </div>
              </div>

              <!-- Featured Image -->
              <div class="ed-settings__section">
                <h4 class="ed-settings__section-title">Featured Image</h4>
                <div class="ed-settings__featured">
                  <div v-if="form.featuredImage" class="ed-settings__featured-preview" @click="featuredImageExpanded = !featuredImageExpanded">
                    <img :src="form.featuredImage" :alt="form.featuredImageAlt || 'Featured'" />
                  </div>
                  <div v-else class="ed-settings__featured-placeholder" @click="featuredImageExpanded = !featuredImageExpanded">
                    <span class="material-symbols-rounded">add_photo_alternate</span>
                    <span>Click to add image URL</span>
                  </div>
                  <div v-if="featuredImageExpanded" class="ed-settings__featured-form">
                    <label class="ed-settings__alt-label">Image URL</label>
                    <input class="ed-settings__alt-input" v-model="form.featuredImage" placeholder="https://example.com/image.png" />
                    <label class="ed-settings__alt-label" style="margin-top:8px">Alt text</label>
                    <input class="ed-settings__alt-input" v-model="form.featuredImageAlt" placeholder="Describe the image..." />
                    <div class="ed-settings__featured-actions">
                      <button v-if="form.featuredImage" class="ed-btn ed-btn--sm ed-btn--outlined" @click="form.featuredImage = ''; form.featuredImageAlt = ''">
                        <span class="material-symbols-rounded">delete</span> Remove
                      </button>
                      <button class="ed-btn ed-btn--sm ed-btn--outlined" @click="featuredImageExpanded = false">
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- More Options -->
              <div class="ed-settings__section ed-settings__section--collapsible" @click="moreExpanded = !moreExpanded">
                <h4 class="ed-settings__section-title">
                  More Options
                  <span class="material-symbols-rounded ed-settings__section-arrow" :class="{ 'ed-settings__section-arrow--open': moreExpanded }">expand_more</span>
                </h4>
              </div>
              <div class="ed-settings__collapsible-body ed-settings__collapsible-body--more" :class="{ 'ed-settings__collapsible-body--open': moreExpanded }">
                <div class="ed-settings__section">
                  <label class="ed-settings__alt-label">Slug (URL identifier)</label>
                  <input class="ed-settings__alt-input" v-model="form.slug" placeholder="auto-generated from title" />
                  <p class="ed-settings__helper">Leave empty to auto-generate from title</p>
                </div>

                <!-- Up Next 显示控制 -->
                <div class="ed-settings__section" style="margin-top: 12px;">
                  <div class="ed-toggle-row">
                    <label class="ed-toggle-row__label">Show "Up Next" section</label>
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
                  <label class="ed-settings__alt-label">Related Articles</label>
                  <p class="ed-settings__helper">Select articles to show in "Up Next". Leave empty for auto-selection.</p>

                  <!-- 已关联文章列表 -->
                  <div v-if="form.relatedArticles.length > 0" class="ed-related-list">
                    <div v-for="(ra, ri) in form.relatedArticles" :key="ra.slug" class="ed-related-item">
                      <span class="ed-related-item__title">{{ ra.title || ra.slug }}</span>
                      <button class="ed-related-item__remove" @click="removeRelatedArticle(ri)" type="button" title="Remove">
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
                      placeholder="Search articles to add..."
                      @focus="relatedSearchQuery && searchRelatedArticles(relatedSearchQuery)"
                    />
                    <!-- 搜索结果下拉 — Teleport 到 body 避免 overflow 裁切 -->
                    <Teleport to="body">
                      <div v-if="relatedSearchOpen && (relatedSearchResults.length > 0 || relatedSearchLoading)"
                        class="ed-related-dropdown"
                        :style="relatedDropdownStyle"
                      >
                        <div v-if="relatedSearchLoading" class="ed-related-dropdown__loading">Searching...</div>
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
                <button class="ed-settings__delete-btn" @click="onRemove(editingIndex)">
                  <span class="material-symbols-rounded">delete</span>
                  Delete article
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <!-- ======== 列表模式 ======== -->
      <div v-else class="am-list-wrapper" :class="{ 'am-list--enter': editorTransition === 'leave' }">
        <!-- 顶部栏（共享组件） -->
        <AdminTopbar @new-article="onCreate" />

        <!-- 两栏布局：子导航 + 主内容 -->
        <div class="am-layout">
          <!-- ======== 二级子导航面板 ======== -->
          <aside class="am-subnav">
            <!-- Articles 分组 -->
            <div class="am-subnav__group">
              <div class="am-subnav__group-header">
                <span class="am-subnav__group-title">Articles</span>
                <span class="material-symbols-rounded am-subnav__group-icon">edit_note</span>
              </div>
              <button
                v-for="item in subnavArticles"
                :key="item.value"
                class="am-subnav__item"
                :class="{ 'am-subnav__item--active': activeSubnav === item.value }"
                @click="activeSubnav = item.value; showPublishedFilter = item.filter; categoryFilter = ''; currentPage = 1"
              >
                <span class="am-subnav__item-label">{{ item.label }}</span>
                <span class="am-subnav__item-count">{{ item.count }}</span>
              </button>
            </div>

            <!-- Categories 分组 -->
            <div class="am-subnav__divider"></div>
            <div class="am-subnav__group">
              <div class="am-subnav__group-header">
                <span class="am-subnav__group-title am-subnav__group-title--small">Categories</span>
                <button class="am-subnav__group-edit" aria-label="Edit categories" @click="showTagColorDialog = true">
                  <span class="material-symbols-rounded">edit</span>
                </button>
              </div>
              <button
                v-for="item in visibleCategories"
                :key="item.value"
                class="am-subnav__item"
                :class="{ 'am-subnav__item--active': categoryFilter.toLowerCase() === item.value }"
                @click="categoryFilter === item.label ? (categoryFilter = '') : (categoryFilter = item.label); activeSubnav = 'category-' + item.value; showPublishedFilter = 'all'; currentPage = 1"
              >
                <span class="am-subnav__cat-dot" :style="{ background: item.color }"></span>
                <span class="am-subnav__item-label">{{ item.label }}</span>
                <span class="am-subnav__item-count">{{ item.count }}</span>
              </button>
              <button
                v-if="subnavCategories.length > 5"
                class="am-subnav__expand"
                @click="categoryLimit = categoryLimit === 5 ? subnavCategories.length : 5"
              >
                <span class="am-subnav__expand-dots">{{ categoryLimit === 5 ? '•••' : '收起' }}</span>
              </button>
            </div>
          </aside>

          <!-- ======== 主内容区 ======== -->
          <div class="am-main">
            <!-- 页面标题 -->
            <div class="am-page-header">
              <h1 class="am-page-header__title">All Articles</h1>
              <p class="am-page-header__subtitle">{{ filteredArticles.length }} articles found</p>
            </div>

            <!-- 筛选栏 -->
            <div class="am-filter-bar">
              <div class="am-filter-bar__search">
                <span class="material-symbols-rounded">search</span>
                <input v-model="searchQuery" type="text" placeholder="Search articles..." class="am-filter-bar__search-input" />
              </div>
              <button class="am-sort-btn" @click="toggleSort">
                <span class="material-symbols-rounded">{{ sortAsc ? 'arrow_upward' : 'arrow_downward' }}</span>
                <span>发布日期排序</span>
              </button>
            </div>

            <!-- 文章列表表格 -->
            <div v-if="filteredArticles.length" class="am-table">
              <!-- 文章行 -->
              <div
                v-for="art in paginatedArticles"
                :key="art.documentId"
                class="am-article-row"
                :class="{ 'am-article-row--selected': selectedIds.has(art.documentId) }"
                @click="onEdit(findOriginalIndex(art))"
              >
                <label class="am-checkbox" @click.stop>
                  <input type="checkbox" :checked="selectedIds.has(art.documentId)" @change="toggleSelect(art.documentId)" />
                  <span class="am-checkbox__box"></span>
                </label>
                <div class="am-article-row__col-article">
                  <div class="am-article-row__thumb" :class="isArticlePublished(art) ? 'am-article-row__thumb--published' : 'am-article-row__thumb--draft'">
                    <span class="material-symbols-rounded">{{ isArticlePublished(art) ? 'article' : 'edit_note' }}</span>
                  </div>
                  <div class="am-article-row__info">
                    <span class="am-article-row__title">{{ art.title || '(无标题)' }}</span>
                    <span class="am-article-row__desc">{{ art.description || '暂无描述' }}</span>
                  </div>
                </div>
                <span class="am-article-row__col-status">
                  <span class="am-status-tag" :class="isArticlePublished(art) ? 'am-status-tag--published' : 'am-status-tag--draft'">
                    {{ isArticlePublished(art) ? 'Published' : 'Draft' }}
                  </span>
                </span>
                <span class="am-article-row__col-date">{{ formatDate(art.date || art.createdAt) }}</span>
                <span class="am-article-row__col-readtime">{{ getReadTime(art.content) }}</span>
                <span class="am-article-row__col-tags">
                  <AdminTag
                    v-for="(tag, ti) in getVisibleTags(art.tags)"
                    :key="ti"
                    :label="tag"
                  />
                  <span v-if="getTagOverflowCount(art.tags) > 0" class="am-tag-overflow">+{{ getTagOverflowCount(art.tags) }}</span>
                  <span v-else-if="art.tags && art.tags.length === 0" class="am-article-row__col-tags-placeholder">—</span>
                </span>
                <button class="am-article-row__menu" @click.stop aria-label="More options">
                  <span class="material-symbols-rounded">more_vert</span>
                </button>
              </div>
            </div>

            <!-- 底部批量操作栏 + 分页（独立容器，位于表格外部） -->
            <div v-if="filteredArticles.length" class="am-bottom-bar">
              <div class="am-bottom-bar__left">
                <label class="am-checkbox">
                  <input type="checkbox" :checked="allSelected" @change="toggleSelectAll($event)" />
                  <span class="am-checkbox__box"></span>
                </label>
                <span class="am-bottom-bar__count">{{ selectedIds.size }} selected</span>
                <div class="am-bottom-bar__actions">
                  <template v-if="showPublishedFilter === 'trash'">
                    <button class="am-bottom-bar__btn" :disabled="selectedIds.size === 0" @click="bulkRestore">
                      <span class="material-symbols-rounded">restore_from_trash</span>
                      Restore
                    </button>
                    <button class="am-bottom-bar__btn am-bottom-bar__btn--danger" :disabled="selectedIds.size === 0" @click="bulkDelete">
                      <span class="material-symbols-rounded">delete_forever</span>
                      Delete Forever
                    </button>
                  </template>
                  <template v-else>
                    <button class="am-bottom-bar__btn" :disabled="selectedIds.size === 0" @click="bulkPublish">
                      <span class="material-symbols-rounded">publish</span>
                      Publish
                    </button>
                    <button class="am-bottom-bar__btn" :disabled="selectedIds.size === 0" @click="selectedIds.clear()">Archive</button>
                    <button class="am-bottom-bar__btn am-bottom-bar__btn--danger" :disabled="selectedIds.size === 0" @click="bulkDelete">
                      <span class="material-symbols-rounded">delete</span>
                      Delete
                    </button>
                    <button class="am-bottom-bar__btn am-bottom-bar__btn--icon" :disabled="selectedIds.size === 0" aria-label="More actions">
                      <span class="material-symbols-rounded">more_horiz</span>
                    </button>
                  </template>
                </div>
              </div>
              <div class="am-pagination">
                <button class="am-pagination__btn" :disabled="currentPage <= 1" @click="currentPage--">
                  <span class="material-symbols-rounded">chevron_left</span>
                </button>
                <button
                  v-for="p in pageNumbers"
                  :key="p"
                  class="am-pagination__page"
                  :class="{ 'am-pagination__page--active': p === currentPage }"
                  @click="currentPage = p"
                >{{ p }}</button>
                <button class="am-pagination__btn" :disabled="currentPage >= totalPages" @click="currentPage++">
                  <span class="material-symbols-rounded">chevron_right</span>
                </button>
              </div>
            </div>

            <!-- 空状态 -->
            <div v-else class="am-empty">
              <span class="material-symbols-rounded am-empty__icon">article</span>
              <p class="am-empty__title">暂无文章</p>
              <p class="am-empty__desc">点击右上角 New Article 创建第一篇文章</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 删除确认 -->
      <div v-if="showDeleteConfirm" class="am-native-dialog-overlay" @click.self="showDeleteConfirm = false">
        <div class="am-native-dialog">
          <div class="am-native-dialog__headline">永久删除</div>
          <div class="am-native-dialog__content">
            <template v-if="deleteTarget?.documentId === '__bulk__'">
              确定永久删除 {{ deleteTarget?.title }}？此操作不可撤销，文章将被彻底删除且无法恢复。
            </template>
            <template v-else>
              确定永久删除文章「{{ deleteTarget?.title }}」？此操作不可撤销，文章将被彻底删除且无法恢复。
            </template>
          </div>
          <div class="am-native-dialog__actions">
            <button class="am-native-dialog__btn" @click="showDeleteConfirm = false">取消</button>
            <button class="am-native-dialog__btn am-native-dialog__btn--danger" @click="confirmDelete" :disabled="saving">永久删除</button>
          </div>
        </div>
      </div>

      <!-- Tag 颜色编辑对话框 -->
      <div v-if="showTagColorDialog" class="am-native-dialog-overlay" @click.self="showTagColorDialog = false">
        <div class="am-native-dialog am-native-dialog--wide">
          <div class="am-native-dialog__headline">Edit Category Colors</div>
          <div class="am-native-dialog__content">
            <div style="display:flex;flex-direction:column;gap:12px;min-width:320px;">
              <div
                v-for="cat in subnavCategories"
                :key="cat.value"
                style="display:flex;align-items:center;gap:12px;"
              >
                <span class="am-subnav__cat-dot" :style="{ background: PRESET_COLORS[customTagColors[cat.value] !== undefined ? customTagColors[cat.value] : getTagColorIndex(cat.label)].color }"></span>
                <span style="flex:1;font-size:14px;">{{ cat.label }}</span>
                <div style="display:flex;gap:4px;">
                  <button
                    v-for="(preset, pi) in PRESET_COLORS"
                    :key="pi"
                    class="tag-color-dot-btn"
                    :class="{ 'tag-color-dot-btn--active': (customTagColors[cat.value] !== undefined ? customTagColors[cat.value] : getTagColorIndex(cat.label)) === pi }"
                    :style="{ background: preset.color }"
                    @click="customTagColors[cat.value] = pi; saveCustomTagColors()"
                    :aria-label="'Color ' + pi"
                  ></button>
                </div>
              </div>
            </div>
          </div>
          <div class="am-native-dialog__actions">
            <button class="am-native-dialog__btn" @click="showTagColorDialog = false">Done</button>
          </div>
        </div>
      </div>

      <!-- 操作提示 -->
      <div v-if="operationMessage" class="operation-notice" :class="{ 'operation-notice--error': operationError }">
        <span class="material-symbols-rounded operation-notice__icon">{{ operationError ? 'error' : 'check_circle' }}</span>
        <span class="operation-notice__text">{{ operationMessage }}</span>
      </div>
    </div>

    <!-- ======== 图片插入对话框 ======== -->
    <Teleport to="body">
      <div v-show="imageDialogOpen" class="ed-dialog-overlay" @click.self="imageDialogOpen = false" @keydown.esc="imageDialogOpen = false">
        <div class="ed-dialog">
          <div class="ed-dialog__header">
            <span class="ed-dialog__title">Insert Image</span>
            <button class="ed-dialog__close" @click="imageDialogOpen = false">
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
              @keydown.enter="confirmImageInsert"
            />
            <!-- Caption 输入 -->
            <label class="ed-dialog__label" style="margin-top: 12px;">Caption</label>
            <input
              v-model="imageCaption"
              class="ed-dialog__input"
              type="text"
              placeholder="描述图片内容（可选）"
              @keydown.enter="confirmImageInsert"
            />
            <!-- 分隔 -->
            <div class="ed-dialog__divider"><span>or</span></div>
            <!-- 上传到 Strapi -->
            <label class="ed-dialog__label">Upload to Strapi</label>
            <div class="ed-dialog__upload-area" @click="triggerStrapiUpload" :class="{ 'ed-dialog__upload-area--loading': imageUploading }">
              <template v-if="imageUploading">
                <span class="material-symbols-rounded ed-spin">progress_activity</span>
                <span>Uploading...</span>
              </template>
              <template v-else-if="imageUploadError">
                <span class="material-symbols-rounded" style="color: #dc2626;">error</span>
                <span style="color: #dc2626; font-size: 13px;">{{ imageUploadError }}</span>
              </template>
              <template v-else>
                <span class="material-symbols-rounded">cloud_upload</span>
                <span>Click to select file</span>
              </template>
            </div>
            <input ref="strapiFileInput" type="file" accept="image/*" style="display: none;" @change="onStrapiFileSelected" />
            <!-- 预览 -->
            <div v-if="imageUrl" class="ed-dialog__preview">
              <img :src="imageUrl" alt="Preview" @error="imagePreviewError = true" />
              <div v-if="imagePreviewError" class="ed-dialog__preview-error">图片加载失败</div>
            </div>
          </div>
          <div class="ed-dialog__footer">
            <button class="ed-btn ed-btn--text" @click="imageDialogOpen = false">Cancel</button>
            <button class="ed-btn ed-btn--filled" @click="confirmImageInsert" :disabled="!imageUrl">Insert</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ======== 博客预览弹窗（完全复刻 BlogArticleView 发布页面布局）======== -->
    <Teleport to="body">
      <div v-show="showPreviewDialog" class="ed-preview-overlay" :class="{ 'ed-preview-overlay--leave': previewClosing }" @click.self="closePreview" @keydown.esc="closePreview">
        <!-- 预览工具栏 -->
        <header class="ed-preview-toolbar">
          <span class="ed-preview-toolbar__label">Preview</span>
          <div class="ed-preview-toolbar__right">
            <button class="ed-btn ed-btn--outlined ed-preview-toolbar__btn" @click="closePreview">
              <span class="material-symbols-rounded">close</span> Close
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
                  <span v-if="form.date">{{ form.date }}</span>
                  <span v-else>{{ new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) }}</span>
                </div>
                <div class="ed-preview-title-block">
                  <h1>{{ form.title || 'Untitled Article' }}</h1>
                  <div class="ed-preview-description" v-if="form.description">{{ form.description }}</div>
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
                <p class="ed-preview-overline">Posted by</p>
                <div class="ed-preview-byline">
                  <img class="ed-preview-author-avatar" src="/favicon.ico" alt="Kernel" />
                  <div class="ed-preview-author-info">
                    <span class="ed-preview-author-name">Kernel</span>
                    <span class="ed-preview-author-role">Author</span>
                  </div>
                </div>
              </div>

              <!-- separator -->
              <hr class="ed-preview-separator" />

              <!-- blog-content -->
              <div class="ed-preview-blog-content" v-html="previewHtml"></div>
            </article>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cmCreate, cmUpdate, cmDelete, cmPublish, cmUnpublish, cmList, AuthExpiredError } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { Marked } from 'marked'
import { marked as globalMarked } from 'marked'
import '@material/web/progress/linear-progress'
import AdminTopbar from './AdminTopbar.vue'
import AdminTag from './AdminTag.vue'

const UID = 'api::article.article'

const props = defineProps({ token: { type: String, required: true } })
const route = useRoute()
const router = useRouter()

// ===== 共享加载控制器 =====
const loader = useAdminLoader()

const articles = ref([])
const saving = ref(false)
const showDeleteConfirm = ref(false)
const deleteTarget = ref(null)
const editingIndex = ref(-1)
const editorTransition = ref('') // 'enter' | 'leave' | ''
const markdownTab = ref('edit')
const showPublishedFilter = ref('all')

// 回收站：localStorage 持久化（存储 documentId 列表）
const TRASH_STORAGE_KEY = 'admin-trashed-articles'
const trashedIds = ref(JSON.parse(localStorage.getItem(TRASH_STORAGE_KEY) || '[]'))

function persistTrashedIds() {
  localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trashedIds.value))
}

// trashedArticles 是 articles 中被标记为已移入回收站的子集
const trashedArticles = computed(() =>
  articles.value.filter(a => trashedIds.value.includes(a.documentId))
)

function moveToTrash(docId) {
  if (!trashedIds.value.includes(docId)) {
    trashedIds.value.push(docId)
    persistTrashedIds()
  }
}

function restoreFromTrash(docId) {
  trashedIds.value = trashedIds.value.filter(id => id !== docId)
  persistTrashedIds()
}

function removeFromTrash(docId) {
  trashedIds.value = trashedIds.value.filter(id => id !== docId)
  persistTrashedIds()
}
const textareaRef = ref(null)

// ===== 编辑器新增状态 =====
const statusDropdownEditorOpen = ref(false)
const categoryEditorOpen = ref(false)
const moreExpanded = ref(false)
const featuredImageExpanded = ref(false)
const showTagInput = ref(false)
const newTagValue = ref('')
const lastSavedAt = ref('')
const headingMenuOpen = ref(false)
const relatedSearchQuery = ref('')
const relatedSearchResults = ref([])
const relatedSearchOpen = ref(false)
const relatedSearchLoading = ref(false)
const relatedSearchRef = ref(null)
const relatedDropdownStyle = ref({})

// 当 dropdown 打开时，动态计算 fixed 定位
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

// ===== Heading 选项 =====
const headingOptions = [
  { key: 'paragraph', label: 'Paragraph' },
  { key: 'h2', label: 'Heading 2' },
  { key: 'h3', label: 'Heading 3' },
  { key: 'h4', label: 'Heading 4' },
]
const headingLabel = computed(() => {
  // 检测当前光标所在行的 heading 级别
  return 'Heading 2' // default
})

// ===== 图片插入对话框 =====
const imageDialogOpen = ref(false)
const imageUrl = ref('')
const imageCaption = ref('')
const imageUploading = ref(false)
const imageUploadError = ref('')
const imagePreviewError = ref(false)
const strapiFileInput = ref(null)

// 打开对话框时重置状态
watch(imageDialogOpen, (open) => {
  if (open) {
    imageUrl.value = ''
    imageCaption.value = ''
    imageUploading.value = false
    imageUploadError.value = ''
    imagePreviewError.value = false
  }
})

// URL 变化时重置预览错误
watch(imageUrl, () => { imagePreviewError.value = false })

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
    // 重置 file input 以允许重复选择同一文件
    if (strapiFileInput.value) strapiFileInput.value.value = ''
  }
}

function confirmImageInsert() {
  if (!imageUrl.value) return
  const alt = imageCaption.value || ''
  const md = `![${alt}](${imageUrl.value})`
  const ta = textareaRef.value
  if (!ta) {
    form.value.content += '\n' + md + '\n'
    imageDialogOpen.value = false
    return
  }
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const before = ta.value.substring(0, start)
  const after = ta.value.substring(end)
  // 确保图片前后有换行
  const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : ''
  const suffix = after.length > 0 && !after.startsWith('\n') ? '\n' : ''
  form.value.content = before + prefix + md + suffix + after
  imageDialogOpen.value = false
  requestAnimationFrame(() => {
    ta.focus()
    const newPos = start + prefix.length + md.length + suffix.length
    ta.setSelectionRange(newPos, newPos)
  })
}

// ===== 列表视图状态 =====
const searchQuery = ref('')
const sortAsc = ref(true)
const categoryFilter = ref('')
const currentPage = ref(1)
const pageSize = 7
const selectedIds = ref(new Set())

// ===== 二级子导航状态 =====
const activeSubnav = ref('all')

// ===== Categories 折叠状态 =====
const categoryLimit = ref(5)

const visibleCategories = computed(() => {
  return subnavCategories.value.slice(0, categoryLimit.value)
})

// ===== tag 颜色编辑对话框 =====
const showTagColorDialog = ref(false)

// ===== tag→分类颜色映射（从 AdminTag 逻辑同步） =====
// 预设分类颜色池：每个 tag 从此池中轮转分配，或可通过编辑按钮自定义
const PRESET_COLORS = [
  { color: '#3b82f6', bg: '#EFF8FF', text: '#3b82f6', darkBg: '#1e3a5f', darkText: '#60a5fa' },
  { color: '#4f46e5', bg: '#F5F3FF', text: '#4f46e5', darkBg: '#48484a', darkText: '#C7C7CC' },
  { color: '#10b981', bg: '#ECFDF3', text: '#10b981', darkBg: '#06381f', darkText: '#34d399' },
  { color: '#8b5cf6', bg: '#F5F3FF', text: '#8b5cf6', darkBg: '#48484a', darkText: '#AEAEB2' },
  { color: '#f59e0b', bg: '#FFF6ED', text: '#f59e0b', darkBg: '#3a2200', darkText: '#fbbf24' },
  { color: '#ef4444', bg: '#FEF2F2', text: '#ef4444', darkBg: '#450a0a', darkText: '#fca5a5' },
  { color: '#06b6d4', bg: '#ECFEFF', text: '#06b6d4', darkBg: '#083344', darkText: '#67e8f9' },
  { color: '#ec4899', bg: '#FDF2F8', text: '#ec4899', darkBg: '#500724', darkText: '#f9a8d4' },
]

// 用户自定义 tag 颜色（持久化到 localStorage）
const customTagColors = ref({})
try {
  const stored = localStorage.getItem('admin-tag-colors')
  if (stored) customTagColors.value = JSON.parse(stored)
} catch {}

function saveCustomTagColors() {
  localStorage.setItem('admin-tag-colors', JSON.stringify(customTagColors.value))
  window.dispatchEvent(new CustomEvent('admin-tag-colors-changed'))
}

function getTagColorSet(tagLabel) {
  const key = tagLabel.toLowerCase()
  if (customTagColors.value[key] !== undefined) return PRESET_COLORS[customTagColors.value[key]]
  // 默认：根据 tag 文字哈希分配颜色
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash)
  return PRESET_COLORS[Math.abs(hash) % PRESET_COLORS.length]
}

function getTagColorIndex(tagLabel) {
  const key = tagLabel.toLowerCase()
  if (customTagColors.value[key] !== undefined) return customTagColors.value[key]
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash)
  return Math.abs(hash) % PRESET_COLORS.length
}

// ===== 操作提示 =====
const operationMessage = ref('')
const operationError = ref(false)
let noticeTimer = null

// ===== API 错误解析（翻译为中文友好提示） =====
function parseApiError(e) {
  if (e instanceof AuthExpiredError) return '登录已过期，请重新登录'
  const msg = e.message || ''
  try {
    const parsed = JSON.parse(msg)
    if (parsed.error?.status === 401 || parsed.error?.name === 'UnauthorizedError') {
      return '登录已过期，请重新登录'
    }
    if (parsed.error?.message) return parsed.error.message
  } catch { /* not JSON */ }
  if (msg.includes('401') || msg.includes('Unauthorized')) return '登录已过期，请重新登录'
  if (msg.includes('429') || msg.includes('Too Many')) return '请求过于频繁，请稍后重试'
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return '网络连接失败，请检查网络'
  if (msg.includes('timeout')) return '请求超时，请稍后重试'
  return '操作失败，请稍后重试'
}

function showNotice(msg, isError = false) {
  operationMessage.value = msg
  operationError.value = isError
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { operationMessage.value = '' }, 4000)
}

const form = ref({
  title: '',
  slug: '',
  description: '',
  content: '',
  date: '',
  tagsDisplay: '',
  isPublished: false,
  featuredImage: '',
  featuredImageAlt: '',
  showUpNext: true,
  relatedArticles: [],   // [{ slug, title }] — json 字段存储 slug 数组
})

// ===== Markdown 渲染 =====
// 使用独立的 Marked 实例，避免 articleService 全局配置的 m3Renderer（copy-link 等）
const editorMarked = new Marked()

// 编辑器预览：自定义 image renderer，生成 mio-image-elem 结构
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
    return editorMarked.parse(form.value.content || '')
  } catch {
    return form.value.content || ''
  }
})

// ===== 博客预览渲染（使用全局 marked + m3Renderer，与发布效果一致）=====
const showPreviewDialog = ref(false)
const previewClosing = ref(false)

const previewHtml = computed(() => {
  try {
    return globalMarked.parse(form.value.content || '')
  } catch {
    return form.value.content || ''
  }
})

function onPreview() {
  previewClosing.value = false
  showPreviewDialog.value = true
  // 下一帧添加进入动画 class，确保 v-show 切换后动画能触发
  requestAnimationFrame(() => {
    const overlay = document.querySelector('.ed-preview-overlay')
    if (overlay) {
      overlay.classList.add('ed-preview-overlay--enter')
      overlay.addEventListener('animationend', () => {
        overlay.classList.remove('ed-preview-overlay--enter')
      }, { once: true })
    }
  })
}

function closePreview() {
  previewClosing.value = true
  setTimeout(() => {
    showPreviewDialog.value = false
    previewClosing.value = false
  }, 250)
}

// ===== 字符/行统计 =====
const charCount = computed(() => (form.value.content || '').length)
const lineCount = computed(() => {
  const c = form.value.content || ''
  return c ? c.split('\n').length : 0
})
const wordCount = computed(() => {
  const c = form.value.content || ''
  if (!c.trim()) return 0
  // 中英文混合统计：CJK 字符单独计，英文按空格分词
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
  const lines = (form.value.content || '').split('\n')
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
  return form.value.tagsDisplay
    ? form.value.tagsDisplay.split(/[,，]/).map(t => t.trim()).filter(Boolean)
    : []
})

function removeTag(tag) {
  const tags = formTags.value.filter(t => t !== tag)
  form.value.tagsDisplay = tags.join(', ')
}

function addTag() {
  const val = newTagValue.value.trim()
  if (!val) return
  const tags = [...formTags.value]
  if (!tags.includes(val)) {
    tags.push(val)
    form.value.tagsDisplay = tags.join(', ')
  }
  newTagValue.value = ''
  showTagInput.value = false
}

// ===== Category 选项（从全部文章的 tags 去重获取） =====
const editorCategoryOptions = computed(() => {
  const tagSet = new Set()
  articles.value.forEach(a => {
    const tags = Array.isArray(a.tags) ? a.tags : []
    tags.forEach(t => tagSet.add(t))
  })
  return [...tagSet].sort()
})

function setCategory(cat) {
  const tags = [...formTags.value]
  // 替换第一个 tag（主分类）
  if (tags.length > 0) {
    tags[0] = cat
  } else {
    tags.push(cat)
  }
  form.value.tagsDisplay = tags.join(', ')
}

function scrollToHeading(lineIdx) {
  const ta = textareaRef.value
  if (!ta) return
  const lines = ta.value.split('\n')
  let pos = 0
  for (let i = 0; i < lineIdx; i++) pos += lines[i].length + 1
  ta.focus()
  ta.setSelectionRange(pos, pos)

  // Build a shadow div to measure the pixel height up to the cursor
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
  const lines = (form.value.content || '').split('\n')
  // 只移除 heading 标记前缀，保留内容
  lines[lineIdx] = lines[lineIdx].replace(/^#{1,6}\s+/, '')
  form.value.content = lines.join('\n')
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

// ===== 筛选 =====
const filteredArticles = computed(() => {
  // 回收站视图：只显示已移入回收站的文章
  if (showPublishedFilter.value === 'trash') {
    return trashedArticles.value
  }
  // 正常视图：排除已移入回收站的文章
  let result = articles.value.filter(a => !trashedIds.value.includes(a.documentId))
  if (showPublishedFilter.value === 'published') result = result.filter(a => a.status === 'published')
  if (showPublishedFilter.value === 'draft') result = result.filter(a => a.status !== 'published')
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(a =>
      (a.title || '').toLowerCase().includes(q) ||
      (a.description || '').toLowerCase().includes(q)
    )
  }
  if (categoryFilter.value) {
    const cat = categoryFilter.value.toLowerCase()
    result = result.filter(a => {
      const tags = Array.isArray(a.tags) ? a.tags : []
      // exact match on tag text
      return tags.some(t => (t || '').toLowerCase() === cat)
    })
  }
  result = [...result].sort((a, b) => {
    const da = new Date(a.date || a.publishedAt || a.createdAt || 0).getTime()
    const db = new Date(b.date || b.publishedAt || b.createdAt || 0).getTime()
    return sortAsc.value ? da - db : db - da
  })
  return result
})

const publishedCount = computed(() => articles.value.filter(a => a.status === 'published').length)
const draftCount = computed(() => articles.value.filter(a => a.status !== 'published').length)

// Strapi v5 draftAndPublish: content-manager API returns 'status' field ('published'|'draft')
// publishedAt is always null on the draft record — use 'status' instead
function isArticlePublished(art) {
  return art && art.status === 'published'
}

function findOriginalIndex(art) {
  return articles.value.findIndex(a => a.documentId === art.documentId)
}

// ===== 数据加载 =====
const LIST_PARAMS = { pageSize: 100, sort: ['createdAt:desc'] }

function loadArticles() {
  loader.loadWithRetry(
    props.token, UID, LIST_PARAMS,
    (results) => { articles.value = results }
  )
}

async function reloadArticles() {
  await loader.silentReload(props.token, UID, LIST_PARAMS, (results) => {
    articles.value = results
  })
}

onMounted(() => {
  loadArticles()
  // 监听 tags 列容器宽度变化
  nextTick(() => {
    measureTagsColWidth()
    const tagsCol = document.querySelector('.am-article-row__col-tags')
    if (tagsCol) {
      tagsResizeObserver = new ResizeObserver(() => measureTagsColWidth())
      tagsResizeObserver.observe(tagsCol)
    }
  })
})

// 从 Dashboard "Continue writing" 跳转：自动打开指定文章编辑器
watch([articles, () => route.query.editDocId], ([arts, docId]) => {
  if (docId && arts.length > 0 && editingIndex.value === -1) {
    const idx = arts.findIndex(a => a.documentId === docId)
    if (idx >= 0) {
      onEdit(idx)
      // 清除 URL 参数，避免重复触发
      router.replace({ query: { ...route.query, editDocId: undefined } })
    }
  }
}, { immediate: true })

// ===== Click-outside: 关闭所有下拉菜单 =====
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
  if (tagsResizeObserver) {
    tagsResizeObserver.disconnect()
    tagsResizeObserver = null
  }
})

// ===== 编辑操作 =====
function onCreate() {
  editorTransition.value = 'enter'
  editingIndex.value = -2  // -2 表示新建模式（<0 且 ≠ -1，触发编辑器 v-if）
  form.value = {
    title: '',
    slug: '',
    description: '',
    content: '',
    date: new Date().toISOString().slice(0, 10),
    tagsDisplay: '',
    isPublished: false,
    featuredImage: '',
    featuredImageAlt: '',
    showUpNext: true,
    relatedArticles: [],
  }
  markdownTab.value = 'edit'
  lastSavedAt.value = ''
  relatedSearchQuery.value = ''
  relatedSearchResults.value = []
  relatedSearchOpen.value = false
  setTimeout(() => { editorTransition.value = '' }, 350)
}

function onEdit(i) {
  if (i < 0 || i >= articles.value.length) return
  const art = articles.value[i]
  editorTransition.value = 'enter'
  editingIndex.value = i
  const tags = Array.isArray(art.tags) ? art.tags : []
  // 关联文章映射（relatedArticles 是 json 字段，存储 slug 数组）
  const rawRelated = art.relatedArticles
  const relatedArticles = Array.isArray(rawRelated) && rawRelated.length > 0
    ? rawRelated.map(a => typeof a === 'object' && a !== null
      ? { slug: a.slug || '', title: a.title || '' }
      : { slug: String(a), title: '' }
    )
    : []
  form.value = {
    title: art.title || '',
    slug: art.slug || '',
    description: art.description || '',
    content: art.content || '',
    date: art.date || (art.createdAt ? art.createdAt.slice(0, 10) : ''),
    tagsDisplay: tags.join(', '),
    isPublished: isArticlePublished(art),
    featuredImage: art.featuredImage || '',
    featuredImageAlt: art.featuredImageAlt || '',
    showUpNext: art.showUpNext !== false,
    relatedArticles,
  }
  markdownTab.value = 'edit'
  lastSavedAt.value = ''
  relatedSearchQuery.value = ''
  relatedSearchResults.value = []
  relatedSearchOpen.value = false
  setTimeout(() => { editorTransition.value = '' }, 350)
}

function closeEditor() {
  editorTransition.value = 'leave'
  editingIndex.value = -1
  // 动画结束后重置，避免后续切换残留
  setTimeout(() => { editorTransition.value = '' }, 300)
}

// ===== 关联文章搜索与管理 =====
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
    // 排除当前编辑的文章、已关联的文章、以及草稿文章（仅允许关联已发布文章）
    const currentSlug = editingIndex.value >= 0 ? articles.value[editingIndex.value]?.slug : null
    const existingSlugs = new Set(form.value.relatedArticles.map(a => a.slug))
    if (currentSlug) existingSlugs.add(currentSlug)
    relatedSearchResults.value = results.filter(a => !existingSlugs.has(a.slug) && a.status === 'published')
  } catch (e) {
    console.error('[ArticleManager] 搜索关联文章失败:', e)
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
  form.value.relatedArticles.push({
    slug: art.slug || '',
    title: art.title || '',
  })
  relatedSearchQuery.value = ''
  relatedSearchResults.value = []
  relatedSearchOpen.value = false
}

function removeRelatedArticle(index) {
  form.value.relatedArticles.splice(index, 1)
}

function closeRelatedSearch() {
  relatedSearchOpen.value = false
}

// ===== 保存 =====
function collectFormData(publish) {
  const title = form.value.title.trim()
  const slug = form.value.slug.trim()
  const description = form.value.description.trim()
  const content = form.value.content
  // Strapi date type expects 'yyyy-MM-dd' or null — empty string causes "Invalid format" error
  const date = form.value.date || null
  const tags = formTags.value
  const featuredImage = form.value.featuredImage || undefined
  const featuredImageAlt = form.value.featuredImageAlt || undefined
  const showUpNext = form.value.showUpNext
  // Strapi json 字段：发送 slug 数组
  const relatedArticles = form.value.relatedArticles.map(a => a.slug)

  return { title, slug, description, content, date, tags, featuredImage, featuredImageAlt, showUpNext, relatedArticles }
}

async function onSaveDraft() {
  // Ensure the form status reflects Draft
  form.value.isPublished = false
  await saveArticle()
}

async function onSavePublish() {
  // Ensure the form status reflects Published
  form.value.isPublished = true
  await saveArticle()
}

async function saveArticle() {
  const data = collectFormData()
  saving.value = true
  try {
    let docId
    if (editingIndex.value >= 0) {
      docId = articles.value[editingIndex.value].documentId
      await cmUpdate(props.token, UID, docId, data)
    } else {
      const result = await cmCreate(props.token, UID, data)
      docId = result.documentId
      // Track the new article index for subsequent publish/unpublish
      await reloadArticles()
      editingIndex.value = articles.value.findIndex(a => a.documentId === docId)
    }

    if (docId) {
      const wantPublished = form.value.isPublished

      if (wantPublished) {
        // cmUpdate on a published article creates a modified draft;
        // always re-publish to make edits live
        await cmPublish(props.token, UID, docId)
      } else {
        const wasPublished = isArticlePublished(articles.value[editingIndex.value])
        if (wasPublished) {
          await cmUnpublish(props.token, UID, docId)
        }
      }
    }

    showNotice(form.value.isPublished ? '文章已发布' : '草稿已保存')
    lastSavedAt.value = 'just now'
    setTimeout(() => { lastSavedAt.value = '2 minutes ago' }, 120000)
    await reloadArticles()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== 删除 =====
function onRemove(i) {
  if (showPublishedFilter.value === 'trash') {
    // 回收站内删除 → 永久删除确认
    deleteTarget.value = trashedArticles.value[i]
    showDeleteConfirm.value = true
  } else {
    // 主列表/编辑器删除 → 移入回收站
    const art = articles.value[i]
    moveToTrash(art.documentId)
    // 如果在编辑器中删除，关闭编辑器回到列表
    if (editingIndex.value >= 0) {
      editingIndex.value = -1
      editorTransition.value = 'leave'
      setTimeout(() => { editorTransition.value = '' }, 360)
    }
    showNotice('文章已移入回收站')
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  saving.value = true
  try {
    if (deleteTarget.value.documentId === '__bulk__') {
      // 批量永久删除
      const ids = [...selectedIds.value]
      for (const id of ids) {
        await cmDelete(props.token, UID, id)
        removeFromTrash(id)
      }
      showDeleteConfirm.value = false
      selectedIds.value = new Set()
      deleteTarget.value = null
      showNotice(`已永久删除 ${ids.length} 篇文章`)
    } else {
      // 单篇永久删除
      await cmDelete(props.token, UID, deleteTarget.value.documentId)
      showDeleteConfirm.value = false
      removeFromTrash(deleteTarget.value.documentId)
      if (editingIndex.value >= 0 && articles.value[editingIndex.value]?.documentId === deleteTarget.value?.documentId) {
        editingIndex.value = -1
      }
      selectedIds.value = new Set([...selectedIds.value].filter(id => id !== deleteTarget.value.documentId))
      deleteTarget.value = null
      showNotice('文章已永久删除')
    }
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// ===== Markdown 工具栏插入 =====
function onTextareaInput(e) {
  form.value.content = e.target.value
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
      // 移除当前行的 heading 前缀
      {
        const lines = ta.value.split('\n')
        let lineStart = ta.value.substring(0, start).lastIndexOf('\n') + 1
        const currentLineIdx = ta.value.substring(0, lineStart).split('\n').length - 1
        const currentLine = lines[currentLineIdx] || ''
        const headingMatch = currentLine.match(/^(#{1,6}\s+)/)
        if (headingMatch) {
          lines[currentLineIdx] = currentLine.replace(/^#{1,6}\s+/, '')
          form.value.content = lines.join('\n')
          requestAnimationFrame(() => ta.focus())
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
      before = '\n| Header 1 | Header 2 | Header 3 |\n| --- | --- | --- |\n| '; after = ' |  |  |\n'; newCursorOffset = before.length
      break
  }

  const replacement = before + sel + after
  const newContent = ta.value.substring(0, start) + replacement + ta.value.substring(end)
  form.value.content = newContent

  // 恢复光标位置
  requestAnimationFrame(() => {
    ta.focus()
    const cursorPos = sel ? start + newCursorOffset : start + newCursorOffset
    ta.setSelectionRange(cursorPos, cursorPos)
  })
}

// ===== 二级子导航数据 =====
const subnavArticles = computed(() => [
  { label: 'All Articles', value: 'all', count: articles.value.length, filter: 'all' },
  { label: 'Drafts', value: 'drafts', count: draftCount.value, filter: 'draft' },
  { label: 'Published', value: 'published', count: publishedCount.value, filter: 'published' },
  { label: 'Trash', value: 'trash', count: trashedArticles.value.length, filter: 'trash' },
])

// 动态提取所有文章中的 tag 及其文章数量
const subnavCategories = computed(() => {
  const tagMap = {}
  articles.value.forEach(a => {
    const tags = Array.isArray(a.tags) ? a.tags : []
    tags.forEach(t => {
      const display = t.trim()
      if (!display) return
      const key = display.toLowerCase()
      if (!tagMap[key]) tagMap[key] = { label: display, value: key, count: 0, color: getTagColorSet(display).color }
      tagMap[key].count++
    })
  })
  // 按出现次数降序排列
  return Object.values(tagMap).sort((a, b) => b.count - a.count)
})

// ===== 分页 =====
const totalPages = computed(() => Math.max(1, Math.ceil(filteredArticles.value.length / pageSize)))
const paginatedArticles = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredArticles.value.slice(start, start + pageSize)
})
const pageNumbers = computed(() => {
  const pages = []
  for (let i = 1; i <= totalPages.value; i++) pages.push(i)
  return pages
})

// 筛选条件变化时重置到第 1 页
watch([searchQuery, categoryFilter, showPublishedFilter], () => {
  currentPage.value = 1
})

// ===== 选择 =====
const allSelected = computed(() => {
  if (!paginatedArticles.value.length) return false
  return paginatedArticles.value.every(a => selectedIds.value.has(a.documentId))
})

function toggleSelectAll(event) {
  const checked = event.target.checked
  if (checked) {
    paginatedArticles.value.forEach(a => selectedIds.value.add(a.documentId))
  } else {
    paginatedArticles.value.forEach(a => selectedIds.value.delete(a.documentId))
  }
  selectedIds.value = new Set(selectedIds.value)
}

function toggleSelect(documentId) {
  if (selectedIds.value.has(documentId)) {
    selectedIds.value.delete(documentId)
  } else {
    selectedIds.value.add(documentId)
  }
  selectedIds.value = new Set(selectedIds.value)
}

// ===== 恢复（从回收站恢复到主列表） =====
function restoreArticle(art) {
  restoreFromTrash(art.documentId)
  selectedIds.value = new Set([...selectedIds.value].filter(id => id !== art.documentId))
  showNotice('文章已从回收站恢复')
}

async function bulkRestore() {
  const ids = [...selectedIds.value]
  for (const id of ids) {
    restoreFromTrash(id)
  }
  selectedIds.value = new Set()
  showNotice(`已恢复 ${ids.length} 篇文章`)
}

// ===== 批量操作 =====
async function bulkPublish() {
  saving.value = true
  try {
    const ids = [...selectedIds.value]
    for (const id of ids) {
      const art = articles.value.find(a => a.documentId === id)
      if (art && !isArticlePublished(art)) {
        await cmPublish(props.token, UID, id)
      }
    }
    showNotice(`已批量发布 ${ids.length} 篇文章`)
    selectedIds.value = new Set()
    await reloadArticles()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

async function bulkDelete() {
  if (showPublishedFilter.value === 'trash') {
    // 回收站内批量永久删除
    const ids = [...selectedIds.value]
    deleteTarget.value = { title: `${ids.length} 篇文章`, documentId: '__bulk__' }
    showDeleteConfirm.value = true
    return
  }
  // 主列表批量删除 → 移入回收站
  const ids = [...selectedIds.value]
  for (const id of ids) {
    moveToTrash(id)
  }
  showNotice(`已将 ${ids.length} 篇文章移入回收站`)
  selectedIds.value = new Set()
}

function toggleSort() {
  sortAsc.value = !sortAsc.value
}

// ===== 辅助函数 =====
function formatDate(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

// ===== tags 列溢出计算 =====
const tagsColWidth = ref(180) // 默认值，与 CSS grid 180px 一致
let tagsResizeObserver = null

function measureTagsColWidth() {
  const el = document.querySelector('.am-article-row__col-tags')
  if (el) {
    tagsColWidth.value = el.clientWidth
  }
}

// 估算单个 AdminTag 的渲染宽度
// AdminTag: padding 4px 12px (24px total horizontal), font-size 12px/500
// 英文约 6.8px/char，中文约 12px/char
function estimateTagWidth(tag) {
  const hasCJK = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/.test(tag)
  const charWidth = hasCJK ? 12 : 6.8
  return 24 + tag.length * charWidth
}

const TAG_GAP = 6
// "+N" badge: padding 2px 8px=16px + 数字宽度
function estimateBadgeWidth(count) {
  return 16 + String(count).length * 7
}

// 贪心：尽量多显示 tag，超出部分用 "+N" badge
function calcVisibleTags(tags) {
  if (!tags || !tags.length) return { visible: [], overflow: 0 }
  const available = tagsColWidth.value

  // 先算所有 tag 的总宽度
  const widths = tags.map(t => estimateTagWidth(t))
  const totalWidth = widths.reduce((s, w) => s + w, 0) + (tags.length - 1) * TAG_GAP

  if (totalWidth <= available) {
    return { visible: tags, overflow: 0 }
  }

  // 从后往前减少 tag，加 badge 空间，直到不超出
  let count = tags.length
  while (count > 1) {
    count--
    const tagsWidth = widths.slice(0, count).reduce((s, w) => s + w, 0) + (count - 1) * TAG_GAP
    const badgeWidth = estimateBadgeWidth(tags.length - count)
    if (tagsWidth + TAG_GAP + badgeWidth <= available) {
      return { visible: tags.slice(0, count), overflow: tags.length - count }
    }
  }
  // 至少显示 1 个
  const oneTagWidth = widths[0] + estimateBadgeWidth(tags.length - 1) + TAG_GAP
  if (oneTagWidth <= available && tags.length > 1) {
    return { visible: [tags[0]], overflow: tags.length - 1 }
  }
  return { visible: [tags[0]], overflow: tags.length - 1 }
}

function getVisibleTags(tags) {
  return calcVisibleTags(tags).visible
}

// 获取溢出数量
function getTagOverflowCount(tags) {
  return calcVisibleTags(tags).overflow
}

function getReadTime(content) {
  if (!content) return '1 min read'
  const words = content.trim().split(/\s+/).length
  const minutes = Math.max(1, Math.ceil(words / 200))
  return `${minutes} min read`
}
</script>

<style scoped>
.article-manager {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  min-height: 100dvh;
  background: #F8F9FD;
}

/* ======== 缓冲进度条 ======== */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #6366F1);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, #E5E7EB);
  transition: opacity 400ms ease-out;
}

.loading-progress--fading {
  opacity: 0;
}

/* ======== 骨架屏 ======== */
.skeleton-container {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 32px 48px;
}

.skeleton {
  background: linear-gradient(90deg, #F3F4F6 25%, #E5E7EB 50%, #F3F4F6 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton--page-title {
  height: 28px;
  width: 200px;
  border-radius: 6px;
}

.skeleton--subtitle {
  height: 16px;
  width: 130px;
  border-radius: 6px;
}

.skeleton--filter-bar {
  height: 40px;
  width: 100%;
  margin-top: 4px;
  border-radius: 8px;
}

.skeleton-list {
  display: flex;
  flex-direction: column;
}

.skeleton--row {
  height: 80px;
  width: 100%;
  border-radius: 0;
}

.skeleton-list .skeleton--row:first-child {
  border-radius: 12px 12px 0 0;
}

.skeleton-list .skeleton--row:last-child {
  border-radius: 0 0 12px 12px;
}

.skeleton-list .skeleton--row:only-child {
  border-radius: 12px;
}

.skeleton--bottom-bar {
  height: 48px;
  width: 100%;
  border-radius: 8px;
  margin-top: 4px;
}

/* ======== 两栏布局 ======== */
.am-layout {
  display: flex;
  flex: 1;
  min-height: 0;
}

/* ======== 二级子导航面板 ======== */
.am-subnav {
  width: 264px;
  flex-shrink: 0;
  background-color: #FFFFFF;
  border-radius: 12px;
  margin: 16px 0 16px 16px;
  padding: 16px 0;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  overflow-y: auto;
  align-self: flex-start;
  position: sticky;
  top: 0;
  max-height: 100dvh;
  scrollbar-width: thin;
  scrollbar-color: #D1D5DB transparent;
}

.am-subnav::-webkit-scrollbar {
  width: 6px;
}

.am-subnav::-webkit-scrollbar-track {
  background: transparent;
}

.am-subnav::-webkit-scrollbar-thumb {
  background-color: #D1D5DB;
  border-radius: 3px;
}

.am-subnav__group {
  padding: 0 16px;
}

.am-subnav__group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px;
}

.am-subnav__group-title {
  font-size: 18px;
  font-weight: 600;
  color: #111827;
}

.am-subnav__group-title--small {
  font-size: 16px;
}

.am-subnav__group-icon {
  font-size: 16px;
  color: #6B7280;
  margin-right: 6px;
}

.am-subnav__group-edit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  border-radius: 4px;
  color: #6B7280;
  cursor: pointer;
  transition: all 150ms;
}

.am-subnav__group-edit:hover {
  background-color: #F3F4F6;
}

.am-subnav__group-edit .material-symbols-rounded {
  font-size: 16px;
}

.am-subnav__item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: none;
  background: transparent;
  border-radius: 8px;
  font-size: 14px;
  color: #374151;
  cursor: pointer;
  transition: all 100ms;
  font-family: inherit;
  width: 100%;
  text-align: left;
}

.am-subnav__item:hover {
  background-color: #F9FAFB;
}

.am-subnav__item--active {
  background-color: #EEF2FF;
  color: #6366F1;
}

.am-subnav__item--active .am-subnav__item-count {
  color: #6366F1;
}

.am-subnav__item-label {
  flex: 1;
}

.am-subnav__item-count {
  font-size: 13px;
  color: #6B7280;
}

.am-subnav__cat-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.am-subnav__divider {
  height: 1px;
  background-color: #F3F4F6;
  margin: 12px 16px;
}

.am-subnav__expand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 32px;
  margin-top: 4px;
  border: none;
  background: transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 100ms;
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  padding: 0;
}

.am-subnav__expand:hover {
  background-color: #F3F4F6;
}

.am-subnav__expand-dots {
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 14px;
  letter-spacing: 2px;
  color: #6B7280;
  user-select: none;
}

/* tag 颜色编辑对话框中的颜色点按钮 */
.tag-color-dot-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 150ms;
  padding: 0;
}
.tag-color-dot-btn:hover {
  transform: scale(1.2);
}
.tag-color-dot-btn--active {
  border-color: #111827;
  box-shadow: 0 0 0 1px #FFFFFF;
}

/* ======== 主内容区 ======== */
.am-main {
  flex: 1;
  padding: 16px 24px;
  min-width: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #D1D5DB transparent;
}

.am-main::-webkit-scrollbar {
  width: 6px;
}

.am-main::-webkit-scrollbar-track {
  background: transparent;
}

.am-main::-webkit-scrollbar-thumb {
  background-color: #D1D5DB;
  border-radius: 3px;
}

/* ======== 页面标题 ======== */
.am-page-header {
  margin-bottom: 16px;
}

.am-page-header__title {
  font-size: 24px;
  font-weight: 700;
  color: #111827;
  margin: 0 0 4px;
  line-height: 32px;
}

.am-page-header__subtitle {
  font-size: 14px;
  color: #6B7280;
  margin: 0;
  line-height: 20px;
}

/* ======== 筛选栏 ======== */
.am-filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  justify-content: space-between;
}

.am-filter-bar__search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  background-color: #FFFFFF;
  border-radius: 8px;
  border: 1px solid #E5E7EB;
  flex: 0 1 360px;
}

.am-filter-bar__search .material-symbols-rounded {
  font-size: 16px;
  color: #9CA3AF;
}

.am-filter-bar__search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  color: #374151;
  flex: 1;
  min-width: 0;
  font-family: inherit;
}

.am-filter-bar__search-input::placeholder {
  color: #9CA3AF;
}

.am-sort-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid #E5E7EB;
  background-color: #FFFFFF;
  border-radius: 8px;
  font-size: 14px;
  color: #374151;
  cursor: pointer;
  transition: all 150ms;
  font-family: inherit;
}

.am-sort-btn:hover {
  border-color: #6366F1;
  color: #6366F1;
}

.am-sort-btn .material-symbols-rounded {
  font-size: 16px;
  color: #6B7280;
}

/* ======== 文章列表表格 ======== */
.am-table {
  background-color: #FFFFFF;
  border: 1px solid #F3F4F6;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

/* ======== 文章行（无表头） ======== */
.am-article-row {
  display: grid;
  grid-template-columns: 40px 1fr 110px 110px 90px 180px 40px;
  align-items: center;
  height: 88px;
  padding: 0 16px;
  border-bottom: 1px solid #F3F4F6;
  cursor: pointer;
  transition: background-color 100ms;
  gap: 12px;
}

.am-article-row:last-of-type {
  border-bottom: none;
}

.am-article-row:hover {
  background-color: #F9FAFB;
}

.am-article-row--selected {
  background-color: #EEF2FF;
}

.am-article-row--selected:hover {
  background-color: #E5E1FF;
}

/* Article column with thumbnail + title/desc */
.am-article-row__col-article {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.am-article-row__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 10px;
  flex-shrink: 0;
}

.am-article-row__thumb--published {
  background-color: #ECFDF5;
  color: #10B981;
}

.am-article-row__thumb--draft {
  background-color: #FEF3C7;
  color: #D97706;
}

.am-article-row__thumb .material-symbols-rounded {
  font-size: 28px;
}

.am-article-row__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.am-article-row__title {
  font-size: 15px;
  font-weight: 600;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 22px;
}

.am-article-row__desc {
  font-size: 13px;
  color: #6B7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 18px;
}

.am-article-row__col-date,
.am-article-row__col-readtime {
  font-size: 13px;
  color: #6B7280;
}

.am-article-row__col-tags {
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
}

.am-article-row__col-tags .admin-tag {
  flex-shrink: 0;
}

.am-tag-overflow {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 500;
  color: #6B7280;
  background-color: #F3F4F6;
  white-space: nowrap;
  flex-shrink: 0;
}

.am-article-row__col-tags-placeholder {
  font-size: 14px;
  color: #9CA3AF;
}

.am-article-row__menu {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  border-radius: 6px;
  color: #9CA3AF;
  cursor: pointer;
  transition: all 150ms;
}

.am-article-row__menu:hover {
  background-color: #F3F4F6;
  color: #374151;
}

.am-article-row__menu .material-symbols-rounded {
  font-size: 16px;
}

/* ======== 自定义复选框 ======== */
.am-checkbox {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  width: 20px;
  height: 20px;
}

.am-checkbox input {
  position: absolute;
  opacity: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  margin: 0;
  z-index: 1;
}

.am-checkbox__box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: 1px solid #D1D5DB;
  border-radius: 4px;
  background-color: #FFFFFF;
  transition: all 150ms;
}

.am-checkbox__box::after {
  content: '';
  width: 10px;
  height: 10px;
  background-color: #FFFFFF;
  border-radius: 1px;
  opacity: 0;
  transform: scale(0);
  transition: all 100ms;
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0, 43% 62%);
}

.am-checkbox input:checked ~ .am-checkbox__box {
  background-color: #6366F1;
  border-color: #6366F1;
}

.am-checkbox input:checked ~ .am-checkbox__box::after {
  opacity: 1;
  transform: scale(1);
}

.am-checkbox input:focus-visible ~ .am-checkbox__box {
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.2);
}

/* ======== 状态标签 ======== */
.am-status-tag {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

/* ======== 底部批量操作栏 + 分页（独立容器） ======== */
.am-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 16px;
  margin-top: 12px;
  background-color: #FFFFFF;
  border: 1px solid #F3F4F6;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  gap: 12px;
}

.am-bottom-bar__left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.am-bottom-bar__count {
  font-size: 14px;
  color: #6B7280;
}

.am-bottom-bar__actions {
  display: flex;
  gap: 8px;
}

.am-bottom-bar__btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid #E5E7EB;
  background: #FFFFFF;
  border-radius: 8px;
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  transition: all 150ms;
  font-family: inherit;
}

.am-bottom-bar__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.am-bottom-bar__btn:not(:disabled):hover {
  background-color: #F3F4F6;
}

.am-bottom-bar__btn--icon {
  padding: 0;
  width: 32px;
  justify-content: center;
}

.am-bottom-bar__btn .material-symbols-rounded {
  font-size: 16px;
}

.am-bottom-bar__btn--danger {
  color: #EF4444;
}

.am-bottom-bar__btn--danger:not(:disabled):hover {
  background-color: #FEF2F2;
  border-color: #FECACA;
}

/* ======== 分页 ======== */
.am-pagination {
  display: flex;
  align-items: center;
  gap: 4px;
}

.am-pagination__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid #E5E7EB;
  background: #FFFFFF;
  border-radius: 6px;
  color: #6B7280;
  cursor: pointer;
  transition: all 150ms;
}

.am-pagination__btn:hover:not(:disabled) {
  border-color: #6366F1;
  color: #6366F1;
}

.am-pagination__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.am-pagination__btn .material-symbols-rounded {
  font-size: 16px;
}

.am-pagination__page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid #E5E7EB;
  background: #FFFFFF;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #374151;
  cursor: pointer;
  transition: all 150ms;
  font-family: inherit;
}

.am-pagination__page:hover {
  border-color: #6366F1;
  color: #6366F1;
}

.am-pagination__page--active {
  background-color: #EEF2FF;
  border-color: #EEF2FF;
  color: #6366F1;
}

.am-pagination__page--active:hover {
  background-color: #E5E1FF;
  color: #6366F1;
}

/* ======== 空状态 ======== */
.am-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 32px;
  background-color: #FFFFFF;
  border: 1px solid #F3F4F6;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.am-empty__icon {
  font-size: 48px;
  color: #9CA3AF;
  opacity: 0.5;
  margin-bottom: 16px;
}

.am-empty__title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 4px;
}

.am-empty__desc {
  font-size: 14px;
  color: #6B7280;
  margin: 0;
}

/* ======== 编辑器区域 ======== */
.ed {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  overflow: hidden;
}

/* 编辑器进入：从右侧滑入 + 淡入 */
.ed--enter {
  animation: editor-slide-in 300ms cubic-bezier(0.2, 0, 0, 1) both;
}

@keyframes editor-slide-in {
  from {
    opacity: 0;
    transform: translateX(32px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* 列表进入：轻微淡入 + 上移 */
.am-list--enter {
  animation: list-fade-in 250ms cubic-bezier(0.2, 0, 0, 1) both;
}

.am-list-wrapper {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

@keyframes list-fade-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 无障碍：减少动画偏好 */
@media (prefers-reduced-motion: reduce) {
  .ed--enter,
  .am-list--enter,
  .ed-preview-overlay--enter,
  .ed-preview-overlay--leave {
    animation: none;
  }
}

/* ======== 编辑器 Topbar ======== */
.ed-topbar {
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  border-bottom: 1px solid #F0F0F5;
  flex-shrink: 0;
}

/* Row 1: Search + Action buttons */
.ed-topbar__row1 {
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 16px;
  gap: 12px;
}

.ed-topbar__search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 320px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  background: #FFFFFF;
  flex-shrink: 0;
}

.ed-topbar__search .material-symbols-rounded {
  font-size: 14px;
  color: #94A3B8;
}

.ed-topbar__search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: #1E293B;
  flex: 1;
  min-width: 0;
  font-family: inherit;
}

.ed-topbar__search-input::placeholder {
  color: #94A3B8;
}

.ed-topbar__search-shortcut {
  font-size: 11px;
  font-weight: 500;
  color: #94A3B8;
  flex-shrink: 0;
}

.ed-topbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  flex-shrink: 0;
}

/* Row 2: Breadcrumb + Save status */
.ed-topbar__row2 {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 16px;
  gap: 8px;
}

.ed-topbar__breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.ed-topbar__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  color: #64748B;
  cursor: pointer;
  border-radius: 6px;
  flex-shrink: 0;
}

.ed-topbar__back:hover {
  background: #F3F4F6;
}

.ed-topbar__back .material-symbols-rounded {
  font-size: 16px;
}

.ed-topbar__crumb {
  font-size: 14px;
  font-weight: 400;
  color: #334155;
  cursor: pointer;
  white-space: nowrap;
}

.ed-topbar__crumb:hover {
  color: #6366F1;
}

.ed-topbar__chevron {
  font-size: 10px;
  color: #94A3B8;
}

.ed-topbar__current {
  font-size: 14px;
  font-weight: 500;
  color: #1E293B;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-topbar__badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  height: 20px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.ed-topbar__badge--draft {
  background: #FFF7ED;
  color: #F97316;
}

.ed-topbar__badge--published {
  background: #ECFDF5;
  color: #065F46;
}

.ed-topbar__save {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.ed-topbar__save-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #64748B;
}

.ed-topbar__save-check {
  font-size: 12px;
  color: #10B981;
}

/* ======== 编辑器通用按钮 ======== */
.ed-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 16px;
  height: 32px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
  transition: background 0.15s, box-shadow 0.15s;
  font-family: inherit;
}

.ed-btn .material-symbols-rounded {
  font-size: 14px;
}

.ed-btn__chevron {
  font-size: 10px;
}

.ed-btn--outlined {
  background: #FFFFFF;
  border-color: #E2E8F0;
  color: #334155;
}

.ed-btn--outlined:hover {
  background: #F8FAFC;
}

.ed-btn--filled {
  background: #6366F1;
  color: #FFFFFF;
  border-color: transparent;
}

.ed-btn--filled:hover {
  background: #4F46E5;
}

.ed-btn--filled:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ed-btn--sm {
  padding: 0 12px;
  height: 28px;
  font-size: 12px;
}

.ed-btn--icon-only {
  padding: 0;
  width: 28px;
  height: 28px;
  justify-content: center;
}

/* ======== 编辑器三栏主体 ======== */
.ed-body {
  display: grid;
  grid-template-columns: 260px 1fr 320px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #FAFAFC;
}

/* ======== 左栏：大纲 Outline ======== */
.ed-outline {
  background: #FFFFFF;
  border-right: 1px solid #F0F0F5;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-outline__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 12px;
  flex-shrink: 0;
}

.ed-outline__title {
  font-size: 14px;
  font-weight: 600;
  color: #1E293B;
}

.ed-outline__add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: none;
  color: #64748B;
  cursor: pointer;
  border-radius: 4px;
}

.ed-outline__add:hover {
  background: #F3F4F6;
}

.ed-outline__add .material-symbols-rounded {
  font-size: 14px;
}

.ed-outline__list {
  padding: 0 8px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ed-outline__item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 6px 8px;
  border: none;
  background: none;
  cursor: pointer;
  border-radius: 6px;
  font-size: 13px;
  color: #334155;
  text-align: left;
  gap: 6px;
  transition: background 0.12s;
}

.ed-outline__item:hover {
  background: #F8FAFC;
}

.ed-outline__item--h3 {
  padding-left: 16px;
  font-weight: 400;
  color: #64748B;
}

.ed-outline__item-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-outline__item-remove {
  visibility: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: none;
  background: none;
  color: #94A3B8;
  cursor: pointer;
  border-radius: 4px;
  flex-shrink: 0;
}

.ed-outline__item-remove .material-symbols-rounded {
  font-size: 12px;
}

.ed-outline__item:hover .ed-outline__item-remove {
  visibility: visible;
}

.ed-outline__empty {
  padding: 24px 16px;
  text-align: center;
  font-size: 13px;
  color: #94A3B8;
}

/* ======== 中栏：主编辑区 ======== */
.ed-main {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: #FFFFFF;
}

/* 格式化工具栏 */
.ed-toolbar {
  display: flex;
  align-items: center;
  padding: 4px 16px;
  height: 40px;
  border-bottom: 1px solid #F0F0F5;
  gap: 4px;
  flex-shrink: 0;
}

.ed-toolbar__left {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.ed-toolbar__right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  margin-left: auto;
}

.ed-toolbar__heading-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  height: 32px;
  border: 1px solid #E2E8F0;
  background: none;
  color: #334155;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 6px;
  white-space: nowrap;
}

.ed-toolbar__heading-btn:hover {
  background: #F3F4F6;
}

.ed-toolbar__heading-btn .material-symbols-rounded {
  font-size: 12px;
  color: #64748B;
}

/* Unified dropdown animate — all dropdown menus share this class */
.ed-dropdown-animate {
  opacity: 0;
  max-height: 0;
  overflow: hidden;
  border-width: 0;
  box-shadow: none;
  padding: 0;
  transition: opacity 0.18s ease, max-height 0.22s ease, border-width 0s 0.22s, box-shadow 0s 0.22s;
}

.ed-dropdown-animate--open {
  opacity: 1;
  max-height: 300px;
  overflow-y: auto;
  border-width: 1px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  transition: opacity 0.18s ease, max-height 0.22s ease, border-width 0s 0s, box-shadow 0s 0s;
}

/* Heading dropdown menu specific — inherits pad from animate open state */
.ed-toolbar__heading-menu.ed-dropdown-animate--open {
  padding: 4px 0;
  box-shadow: 0 4px 16px rgba(0,0,0,0.1);
}

/* Heading dropdown */
.ed-toolbar__heading-wrap {
  position: relative;
}

.ed-toolbar__heading-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  min-width: 160px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  z-index: 100;
}

.ed-toolbar__heading-option {
  display: block;
  width: 100%;
  padding: 6px 14px;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
  color: #1E293B;
}

.ed-toolbar__heading-option:hover {
  background: #F3F4F6;
}

.ed-toolbar__heading-option--active {
  background: #EEF2FF;
  color: #6366F1;
}

.ed-toolbar__heading-preview {
  display: block;
}

.ed-toolbar__heading-preview--paragraph { font-size: 14px; font-weight: 400; }
.ed-toolbar__heading-preview--h2 { font-size: 18px; font-weight: 600; }
.ed-toolbar__heading-preview--h3 { font-size: 16px; font-weight: 600; }
.ed-toolbar__heading-preview--h4 { font-size: 14px; font-weight: 600; }

.ed-toolbar__icon-btn--active {
  background: #EEF2FF;
  color: #6366F1;
}

.ed-toolbar__divider {
  width: 1px;
  height: 20px;
  background: #E2E8F0;
  margin: 0 8px;
  align-self: center;
}

.ed-toolbar__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: none;
  color: #334155;
  cursor: pointer;
  border-radius: 6px;
  font-size: 14px;
  transition: background 0.12s;
}

.ed-toolbar__icon-btn:hover {
  background: #F3F4F6;
  color: #1E293B;
}

.ed-toolbar__icon-btn .material-symbols-rounded {
  font-size: 16px;
}

/* 内容区 */
.ed-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-content__title {
  width: 100%;
  padding: 24px 48px 0;
  border: none;
  background: transparent;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 36px;
  font-weight: 700;
  color: #1E293B;
  outline: none;
  line-height: 1.2;
}

.ed-content__title::placeholder {
  color: #94A3B8;
}

.ed-content__excerpt {
  width: 100%;
  padding: 8px 48px 0;
  border: none;
  background: transparent;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  color: #64748B;
  outline: none;
  line-height: 1.5;
}

.ed-content__excerpt::placeholder {
  color: #94A3B8;
}

.ed-content__editor-body {
  flex: 1;
  min-height: 300px;
  overflow: hidden;
  display: flex;
}

.ed-content__editor-body--edit {
  display: block;
}

.ed-content__editor-body--preview {
  display: block;
  overflow-y: auto;
}

.ed-content__editor-body--split {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.ed-content__editor-body--split .ed-content__textarea {
  border-right: 1px solid #F0F0F5;
}

.ed-content__textarea {
  width: 100%;
  height: 100%;
  min-height: 400px;
  padding: 16px 48px 24px;
  border: none;
  background: #FFFFFF;
  color: #334155;
  font-family: 'Google Sans', 'Noto Sans SC', 'Google Sans Mono', monospace;
  font-size: 15px;
  line-height: 1.7;
  resize: none;
  outline: none;
  box-sizing: border-box;
  tab-size: 2;
}

.ed-content__preview {
  width: 100%;
  padding: 16px 48px 24px;
  background: #FFFFFF;
  overflow-y: auto;
  min-height: 400px;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 15px;
  line-height: 1.7;
  color: #334155;
}

/* 底部状态栏 */
.ed-bottombar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  height: 36px;
  border-top: 1px solid #F0F0F5;
  background: #FFFFFF;
  flex-shrink: 0;
}

.ed-bottombar__left {
  display: flex;
  align-items: center;
}

.ed-bottombar__mode-label {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  height: 28px;
  color: #64748B;
  font-size: 12px;
  font-weight: 500;
  border-radius: 4px;
  cursor: default;
}

.ed-bottombar__right {
  display: flex;
  align-items: center;
  gap: 24px;
}

.ed-bottombar__stat {
  font-size: 12px;
  color: #64748B;
  white-space: nowrap;
}

.ed-bottombar__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 2px 8px;
  height: 28px;
  border: none;
  background: none;
  color: #64748B;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 4px;
  text-decoration: none;
}

.ed-bottombar__icon-btn:hover {
  background: #F3F4F6;
}

.ed-bottombar__icon-btn .material-symbols-rounded {
  font-size: 14px;
}

/* ======== 右栏：文档设置 ======== */
.ed-settings {
  background: #FAFAFC;
  border-left: 1px solid #F0F0F5;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.ed-settings__header {
  padding: 14px 16px 4px;
  font-size: 14px;
  font-weight: 600;
  color: #1E293B;
  flex-shrink: 0;
}

.ed-settings__content {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Settings card wrapper */
.ed-settings__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  background: #FFFFFF;
  border: 1px solid #F0F0F5;
  border-radius: 10px;
}

.ed-settings__section-title {
  font-size: 13px;
  font-weight: 600;
  color: #1E293B;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ed-settings__section-arrow {
  font-size: 16px;
  color: #64748B;
  transition: transform 0.2s;
}

.ed-settings__section-arrow--open {
  transform: rotate(180deg);
}

.ed-settings__section--collapsible {
  cursor: pointer;
  padding: 12px 16px;
  border-top: 1px solid #F0F0F5;
  border-radius: 10px;
  background: #FFFFFF;
}

.ed-settings__section--collapsible:hover .ed-settings__section-title {
  color: #6366F1;
}

/* Collapsible body — smooth expand/collapse animation */
.ed-settings__collapsible-body {
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.25s ease;
}

.ed-settings__collapsible-body--open {
  max-height: 200px;
}

.ed-settings__collapsible-body--more.ed-settings__collapsible-body--open {
  max-height: 600px;
  overflow-y: auto;
}

/* ===== Toggle switch (Up Next 控制) ===== */
.ed-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ed-toggle-row__label {
  font-size: 13px;
  color: #334155;
  line-height: 1.4;
}

.ed-toggle-switch {
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  background: #CBD5E1;
  transition: background 0.2s ease;
  flex-shrink: 0;
  padding: 0;
}

.ed-toggle-switch--on {
  background: #6366F1;
}

.ed-toggle-switch__thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #FFFFFF;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  transition: transform 0.2s ease;
}

.ed-toggle-switch--on .ed-toggle-switch__thumb {
  transform: translateX(20px);
}

/* ===== Related articles list & search ===== */
.ed-related-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0;
}

.ed-related-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  gap: 8px;
}

.ed-related-item__title {
  font-size: 13px;
  color: #1E293B;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.ed-related-item__remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  color: #94A3B8;
  flex-shrink: 0;
  padding: 0;
  transition: background 0.15s, color 0.15s;
}

.ed-related-item__remove:hover {
  background: #FEE2E2;
  color: #EF4444;
}

.ed-related-item__remove .material-symbols-rounded {
  font-size: 16px;
}

.ed-related-search {
  position: relative;
  margin-top: 6px;
}

.ed-related-dropdown {
  position: fixed;
  left: 0;
  right: 0;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  max-height: 240px;
  overflow-y: auto;
}

.ed-related-dropdown__loading {
  padding: 10px 12px;
  font-size: 13px;
  color: #94A3B8;
}

.ed-related-dropdown__item {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s;
}

.ed-related-dropdown__item:hover {
  background: #EEF2FF;
}

.ed-related-dropdown__title {
  font-size: 13px;
  color: #1E293B;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed-related-dropdown__slug {
  font-size: 11px;
  color: #94A3B8;
  margin-top: 2px;
}

.ed-settings__section--danger {
  padding: 16px;
  border-top: 1px solid #F0F0F5;
  border: 1px solid #F0F0F5;
  background: #FFFFFF;
}

/* Dropdown */
.ed-settings__dropdown {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 0 12px;
  height: 32px;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  background: #FFFFFF;
  color: #334155;
  font-size: 13px;
  cursor: pointer;
  gap: 8px;
}

.ed-settings__dropdown:hover {
  border-color: #94A3B8;
}

.ed-settings__dropdown--sub {
  color: #94A3B8;
  margin-top: 8px;
}

.ed-settings__dropdown .material-symbols-rounded {
  font-size: 14px;
}

.ed-settings__dropdown-arrow {
  margin-left: auto;
  font-size: 12px;
  color: #64748B;
}

/* Status dot */
.ed-settings__status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.ed-settings__status-dot--draft {
  background: #F97316;
}

.ed-settings__status-dot--published {
  background: #10B981;
}

/* Dropdown wrapper — positions the floating menu relative to the button */
.ed-settings__dropdown-wrap {
  position: relative;
}

/* Dropdown menu */
.ed-settings__dropdown-menu {
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  border-radius: 6px;
  background: #FFFFFF;
  z-index: 10;
}

/* Open state specific overrides for settings dropdown */
.ed-settings__dropdown-menu.ed-dropdown-animate--open {
  padding: 0;
}

.ed-settings__dropdown-menu button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  background: none;
  color: #334155;
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}

.ed-settings__dropdown-menu button:hover {
  background: #F3F4F6;
}

.ed-settings__helper {
  font-size: 12px;
  color: #64748B;
  margin: 0;
  font-weight: 400;
}

/* Date input — calendar picker */
.ed-settings__date-input-wrap {
  display: flex;
  align-items: center;
  height: 32px;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  background: #FFFFFF;
  overflow: hidden;
  transition: border-color 0.15s;
}

.ed-settings__date-input-wrap:focus-within {
  border-color: #6366F1;
}

.ed-settings__date-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 16px;
  color: #64748B;
  flex-shrink: 0;
}

.ed-settings__date-input {
  flex: 1;
  height: 100%;
  border: none;
  outline: none;
  font-size: 13px;
  color: #1E293B;
  background: transparent;
  padding: 0 4px 0 0;
  font-family: inherit;
  min-width: 0;
}

.ed-settings__date-input::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.5;
}

.ed-settings__date-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  color: #94A3B8;
  cursor: pointer;
  padding: 0;
  margin-right: 2px;
  border-radius: 4px;
  flex-shrink: 0;
}

.ed-settings__date-clear:hover {
  background: #F3F4F6;
  color: #64748B;
}

.ed-settings__date-clear .material-symbols-rounded {
  font-size: 14px;
}

/* Tags */
.ed-settings__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ed-settings__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  height: 28px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  background: #EEF2FF;
  color: #6366F1;
}

.ed-settings__tag-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: none;
  background: none;
  color: #6366F1;
  cursor: pointer;
  border-radius: 2px;
  padding: 0;
}

.ed-settings__tag-remove:hover {
  background: rgba(99, 102, 241, 0.15);
}

.ed-settings__tag-remove .material-symbols-rounded {
  font-size: 12px;
}

.ed-settings__tag-add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  height: 28px;
  border: none;
  background: #F3F4F6;
  color: #64748B;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 6px;
}

.ed-settings__tag-add:hover {
  background: #E2E8F0;
}

.ed-settings__tag-add .material-symbols-rounded {
  font-size: 14px;
}

.ed-settings__tag-input-row {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}

.ed-settings__tag-input {
  flex: 1;
  padding: 0 10px;
  height: 32px;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
  background: #FFFFFF;
  color: #1E293B;
}

.ed-settings__tag-input:focus {
  border-color: #6366F1;
}

.ed-settings__tag-input-confirm {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: #6366F1;
  color: #FFFFFF;
  cursor: pointer;
  border-radius: 6px;
}

.ed-settings__tag-input-confirm .material-symbols-rounded {
  font-size: 16px;
}

/* Featured image */
.ed-settings__featured {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ed-settings__featured-placeholder {
  width: 100%;
  height: 120px;
  background: #F3F4F6;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #94A3B8;
  cursor: pointer;
  font-size: 12px;
}

.ed-settings__featured-placeholder .material-symbols-rounded {
  font-size: 32px;
}

.ed-settings__featured-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.ed-settings__alt-label {
  font-size: 12px;
  color: #64748B;
  margin-top: 4px;
  font-weight: 400;
}

.ed-settings__alt-input {
  width: 100%;
  padding: 0 10px;
  height: 32px;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
  background: #FFFFFF;
  color: #1E293B;
  box-sizing: border-box;
}

.ed-settings__alt-input:focus {
  border-color: #6366F1;
}

.ed-settings__alt-input::placeholder {
  color: #94A3B8;
}

.ed-settings__textarea-field {
  height: auto;
  min-height: 32px;
  padding: 6px 10px;
  line-height: 1.5;
  resize: vertical;
}

.ed-settings__textarea-field:focus {
  border-color: #6366F1;
}

/* Delete button */
.ed-settings__delete-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  height: 32px;
  border: none;
  background: none;
  color: #EF4444;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 6px;
  width: 100%;
}

.ed-settings__delete-btn:hover {
  background: #FEF2F2;
}

.ed-settings__delete-btn .material-symbols-rounded {
  font-size: 14px;
}

/* Empty state */
/* ======== 操作提示 ======== */
.operation-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 10px;
  background: #ECFDF5;
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 10000;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  animation: noticeSlideIn 300ms cubic-bezier(0.2, 0, 0, 1);
}

.operation-notice--error {
  background: #FEF2F2;
}

.operation-notice__icon {
  font-size: 18px;
  color: #065F46;
}

.operation-notice--error .operation-notice__icon {
  color: #DC2626;
}

.operation-notice__text {
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  color: #065F46;
}

.operation-notice--error .operation-notice__text {
  color: #991B1B;
}

/* ======== 原生对话框 ======== */
.am-native-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: dialog-overlay-in 150ms ease;
}

@keyframes dialog-overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.am-native-dialog {
  background: #FFFFFF;
  border-radius: 12px;
  padding: 24px;
  min-width: 360px;
  max-width: 480px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  animation: dialog-content-in 200ms cubic-bezier(0.2, 0, 0, 1);
}

.am-native-dialog--wide {
  min-width: 420px;
}

@keyframes dialog-content-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.am-native-dialog__headline {
  font-size: 18px;
  font-weight: 600;
  color: #111827;
  margin: 0 0 12px;
}

.am-native-dialog__content {
  font-size: 14px;
  color: #6B7280;
  line-height: 1.6;
  margin: 0 0 24px;
}

.am-native-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.am-native-dialog__btn {
  padding: 8px 20px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  background: #F3F4F6;
  color: #374151;
  transition: all 150ms;
  font-family: inherit;
}

.am-native-dialog__btn:hover {
  background: #E5E7EB;
}

.am-native-dialog__btn--danger {
  background: #EF4444;
  color: #FFFFFF;
}

.am-native-dialog__btn--danger:hover {
  background: #DC2626;
}

.am-native-dialog__btn--danger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: #EF4444;
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
}

/* ======== fadeIn 动画 ======== */
.content-fadein {
  animation: admin-fadein 200ms linear 200ms both;
}

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ======== 响应式 ======== */
@media (max-width: 1280px) {
  .am-subnav {
    width: 220px;
  }

  .am-article-row {
    grid-template-columns: 40px 1fr 100px 100px 80px 150px 40px;
    gap: 8px;
  }
}

@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

@media (max-width: 1024px) {
  .am-subnav {
    display: none;
  }

  .am-article-row {
    grid-template-columns: 40px 1fr 90px 80px 40px;
  }

  .am-article-row__col-readtime,
  .am-article-row__col-tags {
    display: none;
  }

  .am-main {
    padding: 16px;
  }
}

@media (max-width: 768px) {
  .am-article-row {
    grid-template-columns: 32px 1fr 70px 40px;
    height: 72px;
    gap: 8px;
  }

  .am-article-row__col-readtime,
  .am-article-row__col-tags,
  .am-article-row__col-status {
    display: none;
  }

  .am-article-row__thumb {
    width: 36px;
    height: 36px;
  }

  .am-article-row__thumb .material-symbols-rounded {
    font-size: 18px;
  }

  .am-filter-bar {
    flex-wrap: wrap;
  }

  .am-bottom-bar {
    flex-direction: column;
    height: auto;
    padding: 8px 12px;
    gap: 8px;
  }
}

@media (max-width: 1294px) {
  .ed-body {
    grid-template-columns: 1fr 320px;
  }
  .ed-outline {
    display: none;
  }
}

@media (max-width: 840px) {
  .ed-body {
    grid-template-columns: 1fr;
  }
  .ed-settings {
    display: none;
  }
  .ed-content__title,
  .ed-content__excerpt,
  .ed-content__textarea,
  .ed-content__preview {
    padding-left: 24px;
    padding-right: 24px;
  }
}

/* ── 图片插入对话框 ── */
.ed-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0,0,0,0.32);
  display: flex;
  align-items: center;
  justify-content: center;
}
.ed-dialog {
  background: #FFFFFF;
  border-radius: 16px;
  width: 480px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  box-shadow: 0 8px 32px rgba(0,0,0,0.12);
}
.ed-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
}
.ed-dialog__title {
  font-size: 16px;
  font-weight: 600;
  color: #1c1b1f;
}
.ed-dialog__close {
  width: 32px;
  height: 32px;
  border: none;
  background: none;
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #49454f;
}
.ed-dialog__close:hover {
  background: #f3f0f4;
}
.ed-dialog__body {
  padding: 0 20px 16px;
}
.ed-dialog__label {
  display: block;
  font-size: 12px;
  font-weight: 500;
  color: #49454f;
  margin-bottom: 6px;
}
.ed-dialog__input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #cac4d0;
  border-radius: 8px;
  font-size: 14px;
  color: #1c1b1f;
  background: #FFFFFF;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
}
.ed-dialog__input:focus {
  border-color: #6366F1;
}
.ed-dialog__divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0;
  color: #49454f;
  font-size: 12px;
}
.ed-dialog__divider::before,
.ed-dialog__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #cac4d0;
}
.ed-dialog__upload-area {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px;
  border: 1.5px dashed #cac4d0;
  border-radius: 12px;
  cursor: pointer;
  font-size: 14px;
  color: #49454f;
  transition: border-color 0.15s, background 0.15s;
}
.ed-dialog__upload-area:hover {
  border-color: #6366F1;
  background: #f5f3ff;
}
.ed-dialog__upload-area--loading {
  pointer-events: none;
  opacity: 0.7;
}
.ed-dialog__preview {
  margin-top: 12px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}
.ed-dialog__preview img {
  display: block;
  width: 100%;
  max-height: 200px;
  object-fit: contain;
  background: #fafafa;
}
.ed-dialog__preview-error {
  padding: 8px 12px;
  font-size: 13px;
  color: #dc2626;
}
.ed-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
}

/* ── 编辑器预览中的 mio-image-elem ── */
.ed-content__preview :deep(.mio-image-elem) {
  display: block;
  margin: 24px 0;
  overflow: hidden;
}
.ed-content__preview :deep(.mio-image-elem figure) {
  display: flex;
  flex-direction: column;
  margin: 0;
}
.ed-content__preview :deep(.mio-image-elem .bordered) {
  display: flex;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  line-height: 0;
  font-size: 0;
}
.ed-content__preview :deep(.mio-image-elem .bordered img) {
  display: block;
  width: 100%;
  border-radius: 0;
  margin: 0;
}
.ed-content__preview :deep(.mio-image-elem figcaption) {
  display: flex;
  flex-direction: column;
}
.ed-content__preview :deep(.mio-image-elem .caption) {
  font-family: 'Google Sans Text', 'Noto Sans SC', sans-serif;
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  line-height: 20px;
  margin: 6px 10px 0;
  color: #64748b;
}
</style>

<!-- 非scoped样式：硬编码颜色 + 暗色主题覆盖 -->
<style>
/* ======== 状态标签颜色 ======== */
.am-status-tag--published {
  background: #ECFDF5;
  color: #065F46;
}

.am-status-tag--draft {
  background: #FFFBEB;
  color: #92400E;
}

.am-status-tag--scheduled {
  background: #EFF6FF;
  color: #1E40AF;
}

/* ======== 暗色主题：状态标签 ======== */
[data-theme="dark"] .am-status-tag--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .am-status-tag--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .am-status-tag--scheduled {
  background: var(--md-sys-color-primary-container, #4f378b);
  color: var(--md-sys-color-on-primary-container, #eaddff);
}

/* ======== 暗色主题：缩略图 ======== */
[data-theme="dark"] .am-article-row__thumb--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .am-article-row__thumb--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

/* ======== 暗色主题：全局背景 ======== */
[data-theme="dark"] .article-manager {
  background: var(--md-sys-color-surface-dim, #141314);
}

/* ======== 暗色主题：子导航面板 ======== */
[data-theme="dark"] .am-subnav {
  background-color: var(--md-sys-color-surface-container, #211f26);
  scrollbar-color: var(--md-sys-color-surface-container-high, #2b2930) transparent;
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .am-subnav__group-title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-subnav__group-edit,
[data-theme="dark"] .am-subnav__group-edit:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__item {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-subnav__item:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__item--active {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-subnav__item--active .am-subnav__item-count {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-subnav__item-count {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-subnav__divider {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__expand:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-subnav__expand-dots {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .tag-color-dot-btn--active {
  border-color: var(--md-sys-color-on-surface, #e6e1e5);
  box-shadow: 0 0 0 1px var(--md-sys-color-surface-container, #211f26);
}

/* ======== 暗色主题：主内容区 ======== */
[data-theme="dark"] .am-main {
  scrollbar-color: var(--md-sys-color-surface-container-high, #2b2930) transparent;
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
}

/* ======== 暗色主题：页面标题 ======== */
[data-theme="dark"] .am-page-header__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-page-header__subtitle {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：筛选栏 ======== */
[data-theme="dark"] .am-filter-bar__search {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-filter-bar__search-input {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-filter-bar__search-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-filter-bar__search .material-symbols-rounded {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-sort-btn {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-sort-btn:hover {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-sort-btn .material-symbols-rounded {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：文章列表 ======== */
[data-theme="dark"] .am-table {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row {
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row:hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row--selected {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .am-article-row--selected:hover {
  background-color: var(--md-sys-color-primary-container, #4f378b);
}

[data-theme="dark"] .am-article-row__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-article-row__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-article-row__col-date,
[data-theme="dark"] .am-article-row__col-readtime {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-article-row__col-tags-placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-tag-overflow {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-article-row__menu {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-article-row__menu:hover {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：复选框 ======== */
[data-theme="dark"] .am-checkbox__box {
  border-color: var(--md-sys-color-surface-container-high, #2b2930);
  background-color: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .am-checkbox input:checked ~ .am-checkbox__box {
  background-color: var(--md-sys-color-on-surface-variant, #cac4d0);
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：底部栏 ======== */
[data-theme="dark"] .am-bottom-bar {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-bottom-bar__count {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-bottom-bar__btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-bottom-bar__btn:not(:disabled):hover {
  background-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-bottom-bar__btn--danger {
  color: #F87171;
}

[data-theme="dark"] .am-bottom-bar__btn--danger:not(:disabled):hover {
  background-color: #450A0A;
  border-color: #7F1D1D;
}

/* ======== 暗色主题：分页 ======== */
[data-theme="dark"] .am-pagination__btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__btn:hover:not(:disabled) {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page:hover {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-pagination__page--active {
  background-color: var(--md-sys-color-surface-container-high, #2b2930);
  border-color: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-pagination__page--active:hover {
  background-color: var(--md-sys-color-primary-container, #4f378b);
  color: var(--md-sys-color-on-primary-container, #eaddff);
}

/* ======== 暗色主题：空状态 ======== */
[data-theme="dark"] .am-empty {
  background-color: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .am-empty__icon {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-empty__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-empty__desc {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：操作提示 ======== */
[data-theme="dark"] .operation-notice {
  background: var(--md-sys-color-tertiary-container, #633b48);
}

[data-theme="dark"] .operation-notice--error {
  background: #450A0A;
}

[data-theme="dark"] .operation-notice__icon {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .operation-notice--error .operation-notice__icon {
  color: #FCA5A5;
}

[data-theme="dark"] .operation-notice__text {
  color: #A7F3D0;
}

[data-theme="dark"] .operation-notice--error .operation-notice__text {
  color: #FECACA;
}

/* ======== 暗色主题：骨架屏 ======== */
[data-theme="dark"] .skeleton {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container, #211f26) 25%, var(--md-sys-color-outline-variant, #49454f) 50%, var(--md-sys-color-surface-container, #211f26) 75%);
  background-size: 200% 100%;
}

/* ======== 暗色主题：原生对话框 ======== */
[data-theme="dark"] .am-native-dialog {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .am-native-dialog__headline {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .am-native-dialog__content {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-native-dialog__btn {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .am-native-dialog__btn:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .am-native-dialog__btn--danger {
  background: #DC2626;
  color: #FFFFFF;
}

[data-theme="dark"] .am-native-dialog__btn--danger:hover {
  background: #EF4444;
}

/* ======== 暗色主题：编辑器 ======== */
[data-theme="dark"] .ed-topbar {
  background: var(--md-sys-color-surface-container, #211f26);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-topbar__search {
  background: var(--md-sys-color-surface-dim, #141314);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-topbar__search-input {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-topbar__search-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-topbar__back {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__back:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-topbar__crumb {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__crumb:hover {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__chevron {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-topbar__current {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-topbar__badge--draft {
  background: var(--md-sys-color-secondary-container, #4a4458);
  color: var(--md-sys-color-on-secondary-container, #e8def8);
}

[data-theme="dark"] .ed-topbar__badge--published {
  background: var(--md-sys-color-tertiary-container, #633b48);
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .ed-topbar__save-status {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-topbar__save-check {
  color: var(--md-sys-color-on-tertiary-container, #ffd8e4);
}

[data-theme="dark"] .ed-body {
  background: var(--md-sys-color-surface-dim, #141314);
}

[data-theme="dark"] .ed-outline {
  background: var(--md-sys-color-surface-container, #211f26);
  border-right-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-outline__add {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-outline__add:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__item {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-outline__item:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-outline__item--h3 {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-outline__item-remove {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-outline__empty {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-main {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-toolbar {
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__icon-btn:hover,
[data-theme="dark"] .ed-toolbar__heading-btn:hover,
[data-theme="dark"] .ed-bottombar__icon-btn:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-btn {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toolbar__heading-menu {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-option {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__heading-option:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-toolbar__heading-option--active {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__icon-btn {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toolbar__icon-btn:hover {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__icon-btn--active {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-toolbar__divider {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-content__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-content__title::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-content__excerpt {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__excerpt::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-content__textarea {
  background: var(--md-sys-color-surface-dim, #141314);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__preview {
  background: var(--md-sys-color-surface-dim, #141314);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* 内联预览中的代码块（editorMarked 渲染为普通 <pre><code>，无 mio-code-snippet）*/
.ed-content__preview pre {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 15px;
  font-weight: 500;
  line-height: 32px;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: #F3F4F6;
  border: 1px solid #E5E7EB;
  border-radius: 16px;
  padding: 16px 24px;
  margin: 24px 0;
  overflow-x: auto;
  white-space: pre;
  word-break: normal;
  overflow-wrap: normal;
}

.ed-content__preview pre code {
  font-family: inherit;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  font-variation-settings: inherit;
  background: none;
  border: none;
  padding: 0;
  border-radius: 0;
  color: inherit;
}

.ed-content__preview code {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 14px;
  font-weight: 500;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: var(--md-sys-color-on-surface, #e6e1e5);
  padding: 2px 8px;
  border-radius: 4px;
  color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-content__preview pre {
  background: var(--md-sys-color-surface-dim, #141314);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: #EEFFFF;
}

[data-theme="dark"] .ed-content__preview pre code {
  background: none;
  color: inherit;
}

[data-theme="dark"] .ed-content__preview code {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-content__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-content__title::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-bottombar {
  border-top-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-bottombar__mode-label {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-bottombar__stat {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-bottombar__icon-btn {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings {
  background: var(--md-sys-color-surface-dim, #141314);
  border-left-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__header {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__section {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__section-title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__section-arrow {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__section--collapsible {
  border-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-settings__section--collapsible:hover .ed-settings__section-title {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-row__label {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-switch {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-toggle-switch--on {
  background: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-toggle-switch__thumb {
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-related-item {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-related-item__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-related-item__remove:hover {
  background: rgba(239, 68, 68, 0.15);
  color: #F87171;
}

[data-theme="dark"] .ed-related-dropdown {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

[data-theme="dark"] .ed-related-dropdown__item:hover {
  background: rgba(142, 142, 147, 0.15);
}

[data-theme="dark"] .ed-related-dropdown__title {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-related-dropdown__slug {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__section--danger {
  border-color: var(--md-sys-color-outline-variant, #49454f);
  background: var(--md-sys-color-surface-container, #211f26);
}

[data-theme="dark"] .ed-settings__dropdown {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__dropdown:hover {
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__dropdown-menu {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-dropdown-animate--open {
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
}

[data-theme="dark"] .ed-toolbar__heading-menu.ed-dropdown-animate--open {
  box-shadow: 0 4px 16px rgba(0,0,0,0.4);
}

[data-theme="dark"] .ed-settings__dropdown-menu button {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__dropdown-menu button:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-settings__helper {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input-wrap {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input-wrap:focus-within {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__date-icon {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__date-input {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__date-input::-webkit-calendar-picker-indicator {
  filter: invert(1);
}

[data-theme="dark"] .ed-settings__date-clear:hover {
  background: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__tag-remove {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__tag-remove:hover {
  background: rgba(142, 142, 147, 0.15);
}

[data-theme="dark"] .ed-settings__tag-add {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag-add:hover {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__tag-input {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__tag-input:focus {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__tag-input-confirm {
  background: var(--md-sys-color-on-surface-variant, #cac4d0);
  color: #FFFFFF;
}

[data-theme="dark"] .ed-settings__featured-placeholder {
  background: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__alt-label {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__alt-input {
  background: var(--md-sys-color-outline-variant, #49454f);
  border-color: var(--md-sys-color-outline, #938f99);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-settings__alt-input:focus {
  border-color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-settings__alt-input::placeholder {
  color: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .ed-settings__delete-btn:hover {
  background: #450A0A;
}

[data-theme="dark"] .ed-btn--outlined {
  background: var(--md-sys-color-surface-container, #211f26);
  border-color: var(--md-sys-color-outline-variant, #49454f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-btn--outlined:hover {
  background: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-btn--filled {
  background: var(--md-sys-color-outline, #938f99);
  color: #FFFFFF;
}

[data-theme="dark"] .ed-btn--filled:hover {
  background: var(--md-sys-color-surface-container-high, #2b2930);
}

[data-theme="dark"] .ed-btn--filled:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* ======== 暗色主题：编辑器面板滚动条 ======== */
[data-theme="dark"] .ed-outline::-webkit-scrollbar-track,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-track,
[data-theme="dark"] .ed-content::-webkit-scrollbar-track,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .ed-outline::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-content::-webkit-scrollbar-thumb,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-outline, #938f99);
  border-radius: 3px;
}

[data-theme="dark"] .ed-outline::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-settings__body::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-content::-webkit-scrollbar-thumb:hover,
[data-theme="dark"] .ed-content__preview::-webkit-scrollbar-thumb:hover {
  background: var(--md-sys-color-outline, #938f99);
}

/* 暗色主题：preview 文字颜色确保可读 */
[data-theme="dark"] .ed-content__preview {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

/* ======== 暗色主题：文章列表滚动条 ======== */
[data-theme="dark"] .am-main::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-radius: 4px;
}

[data-theme="dark"] .am-main::-webkit-scrollbar-thumb:hover {
  background: var(--md-sys-color-outline, #938f99);
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-track {
  background: transparent;
}

[data-theme="dark"] .am-subnav::-webkit-scrollbar-thumb {
  background: var(--md-sys-color-surface-container-high, #2b2930);
  border-radius: 4px;
}

/* ======== 博客预览弹窗（完全复刻 BlogArticleView 发布页面布局）===== */
.ed-preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: #FFFFFF;
  display: flex;
  flex-direction: column;
}

/* 预览对话框进入：从底部滑入 + 淡入 */
.ed-preview-overlay--enter {
  animation: preview-slide-in 300ms cubic-bezier(0.2, 0, 0, 1) both;
}

/* 预览对话框离开：向下滑出 + 淡出 */
.ed-preview-overlay--leave {
  animation: preview-slide-out 250ms cubic-bezier(0.4, 0, 1, 1) both;
}

@keyframes preview-slide-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes preview-slide-out {
  from {
    opacity: 1;
    transform: translateY(0);
  }
  to {
    opacity: 0;
    transform: translateY(24px);
  }
}

.ed-preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  height: 56px;
  min-height: 56px;
  border-bottom: 1px solid var(--md-sys-color-outline-variant, #e7e0ec);
  background: #FFFFFF;
  flex-shrink: 0;
}

.ed-preview-toolbar__label {
  font-size: 16px;
  font-weight: 600;
  color: #1C1B1F;
}

.ed-preview-toolbar__right {
  display: flex;
  gap: 8px;
}

/* 可滚动内容区 */
.ed-preview-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

/* ---- mio-header（对照 BlogArticleView：双列 grid）---- */
.ed-preview-mio-header {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 0;
}

/* primary-container（对照 BlogArticleView：渐变背景 + padding）*/
.ed-preview-primary-container {
  display: flex;
  margin: 0;
  padding: 56px;
  border-radius: 24px;
  background: var(--md-sys-color-surface-container-low, #f8f1f6);
  background-repeat: no-repeat;
  background-position: 0 50%;
  background-size: cover;
  min-height: 544px;
}

.ed-preview-wrapper {
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 840px;
  margin: 0;
}

/* date（对照 BlogArticleView .date）*/
.ed-preview-date {
  font-family: var(--md-sys-typescale-article-desc-font-family);
  font-size: var(--md-sys-typescale-article-desc-font-size);
  font-weight: var(--md-sys-typescale-article-desc-font-weight);
  line-height: var(--md-sys-typescale-article-desc-line-height);
  color: #1C1B1F;
  margin: 0 0 16px;
  display: block;
}

/* title block（对照 BlogArticleView .title）*/
.ed-preview-title-block h1 {
  font-family: var(--md-sys-typescale-article-hero-font-family);
  font-size: var(--md-sys-typescale-article-hero-font-size);
  font-weight: var(--md-sys-typescale-article-hero-font-weight);
  line-height: var(--md-sys-typescale-article-hero-line-height);
  letter-spacing: var(--md-sys-typescale-article-hero-letter-spacing);
  color: #1C1B1F;
  margin: 0 0 8px;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-hero-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-hero-font-variation-opsz);
}

/* description（对照 BlogArticleView .description）*/
.ed-preview-description {
  font-family: var(--md-sys-typescale-article-desc-font-family);
  font-size: var(--md-sys-typescale-article-desc-font-size);
  font-weight: var(--md-sys-typescale-article-desc-font-weight);
  line-height: var(--md-sys-typescale-article-desc-line-height);
  color: #1C1B1F;
}

/* split-asset-image（对照 BlogArticleView：渐变占位）*/
.ed-preview-split-asset-image {
  display: flex;
  position: relative;
  justify-content: center;
  border: 1px solid var(--md-sys-color-surface-variant, #e8e0e8);
  border-radius: 24px;
  background-repeat: no-repeat;
  background-size: cover;
  overflow: hidden;
  min-height: 544px;
}

.ed-preview-split-asset-image__foreground {
  display: flex;
  position: absolute;
  align-self: stretch;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    135deg,
    var(--md-sys-color-primary-container, #eaddff) 0%,
    var(--md-sys-color-secondary-container, #e8def8) 50%,
    var(--md-sys-color-tertiary-container, #ffd8e4) 100%
  );
  background-repeat: no-repeat;
  background-position: 50% 50%;
  background-size: contain;
}

/* ---- content-container（对照 BlogArticleView）---- */
.ed-preview-blog-content-container {
  display: flex;
  flex-direction: row-reverse;
  justify-content: center;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

.ed-preview-blog-section {
  flex: 1 1 0%;
  min-width: 0;
  max-width: 840px;
}

/* authors（对照 BlogArticleView .authors）*/
.ed-preview-authors {
  margin: 80px 24px 0;
}

.ed-preview-overline {
  font-family: var(--md-sys-typescale-label-s-font-family);
  font-size: var(--md-sys-typescale-label-s-font-size);
  font-weight: var(--md-sys-typescale-label-s-font-weight);
  line-height: var(--md-sys-typescale-label-s-line-height);
  letter-spacing: var(--md-sys-typescale-label-s-letter-spacing);
  font-variation-settings: "GRAD" var(--md-sys-typescale-label-s-font-variation-GRAD), "opsz" var(--md-sys-typescale-label-s-font-variation-opsz);
  color: var(--md-sys-color-on-surface-variant, #4d4256);
  margin: 0 0 16px;
}

.ed-preview-byline {
  display: flex;
  align-items: center;
  gap: 0;
  margin-top: 8px;
  font-family: var(--md-sys-typescale-article-body-font-family);
}

.ed-preview-author-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.ed-preview-author-info {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  margin-left: 24px;
}

.ed-preview-author-name {
  font-family: var(--md-sys-typescale-title-m-font-family);
  font-size: var(--md-sys-typescale-title-m-font-size);
  font-weight: var(--md-sys-typescale-title-m-font-weight);
  line-height: var(--md-sys-typescale-title-m-line-height);
  color: #1C1B1F;
}

.ed-preview-author-role {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-preview-author-role::before {
  content: ', ';
}

/* separator（对照 BlogArticleView .separator）*/
.ed-preview-separator {
  border: none;
  border-top: 1px solid var(--md-sys-color-outline-variant, #e8e0e8);
  margin: 80px 24px 56px;
}

/* ================================================================
   ed-preview-blog-content — 完全复用 BlogArticleView .blog-content 样式
   ================================================================ */
.ed-preview-blog-content {
  font-family: var(--md-sys-typescale-article-body-font-family);
  padding: 0 24px;
  color: #1C1B1F;
}

/* h2.linkable（m3Renderer 输出的 h2 带 linkable class） */
.ed-preview-blog-content h2.linkable {
  font-family: var(--md-sys-typescale-article-h2-font-family);
  font-size: var(--md-sys-typescale-article-h2-font-size);
  font-weight: var(--md-sys-typescale-article-h2-font-weight);
  line-height: var(--md-sys-typescale-article-h2-line-height);
  color: #1C1B1F;
  margin: 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h2-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h2-font-variation-opsz);
}

/* 兜底：没有 linkable class 的 h2 */
.ed-preview-blog-content h2 {
  font-family: var(--md-sys-typescale-article-h2-font-family);
  font-size: var(--md-sys-typescale-article-h2-font-size);
  font-weight: var(--md-sys-typescale-article-h2-font-weight);
  line-height: var(--md-sys-typescale-article-h2-line-height);
  color: #1C1B1F;
  margin: 48px 0 16px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h2-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h2-font-variation-opsz);
}

.ed-preview-blog-content h3 {
  font-family: var(--md-sys-typescale-article-h3-font-family);
  font-size: var(--md-sys-typescale-article-h3-font-size);
  font-weight: var(--md-sys-typescale-article-h3-font-weight);
  line-height: var(--md-sys-typescale-article-h3-line-height);
  color: #1C1B1F;
  margin: 48px 0 16px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h3-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h3-font-variation-opsz);
}

.ed-preview-blog-content h4 {
  font-family: var(--md-sys-typescale-article-h4-font-family);
  font-size: var(--md-sys-typescale-article-h4-font-size);
  font-weight: var(--md-sys-typescale-article-h4-font-weight);
  line-height: var(--md-sys-typescale-article-h4-line-height);
  color: #1C1B1F;
  margin: 32px 0 12px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h4-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h4-font-variation-opsz);
}

.ed-preview-blog-content h5 {
  font-family: var(--md-sys-typescale-article-h5-font-family);
  font-size: var(--md-sys-typescale-article-h5-font-size);
  font-weight: var(--md-sys-typescale-article-h5-font-weight);
  line-height: var(--md-sys-typescale-article-h5-line-height);
  color: #1C1B1F;
  margin: 24px 0 8px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h5-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h5-font-variation-opsz);
}

.ed-preview-blog-content h6 {
  font-family: var(--md-sys-typescale-article-h6-font-family);
  font-size: var(--md-sys-typescale-article-h6-font-size);
  font-weight: var(--md-sys-typescale-article-h6-font-weight);
  line-height: var(--md-sys-typescale-article-h6-line-height);
  color: #1C1B1F;
  margin: 24px 0 8px 0;
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-h6-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-h6-font-variation-opsz);
}

.ed-preview-blog-content p {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: #1C1B1F;
  margin-bottom: 24px;
}

/* ol 药丸数字徽章 */
.ed-preview-blog-content ol {
  padding-left: 0;
  list-style: none;
  counter-reset: item 0;
  margin-top: 16px;
}

.ed-preview-blog-content ol > li {
  margin-top: 4px;
  margin-bottom: 20px;
  margin-left: 36px;
  counter-increment: item 1;
}

.ed-preview-blog-content ol > li::before {
  font-family: var(--md-sys-typescale-article-ol-badge-font-family);
  font-size: var(--md-sys-typescale-article-ol-badge-font-size);
  font-weight: var(--md-sys-typescale-article-ol-badge-font-weight);
  letter-spacing: var(--md-sys-typescale-article-ol-badge-letter-spacing);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-ol-badge-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-ol-badge-font-variation-opsz);
  display: block;
  width: 24px;
  height: 32px;
  margin-top: -4px;
  margin-right: 10px;
  margin-left: -36px;
  float: left;
  border-radius: 12px;
  background: var(--md-sys-color-inverse-surface, #323032);
  color: var(--md-sys-color-inverse-on-surface, #f2f2f2);
  line-height: 32px;
  text-align: center;
  content: counter(item);
}

/* ul 星形子弹 */
.ed-preview-blog-content ul {
  list-style: none;
  padding-left: 0;
  margin-left: 22px;
  margin-top: 16px;
}

.ed-preview-blog-content ul li {
  position: relative;
  margin-bottom: 16px;
}

.ed-preview-blog-content ul li::before {
  display: inline-block;
  position: absolute;
  top: calc((var(--md-sys-typescale-article-body-line-height, 24px) - 8px) / 2);
  left: -16px;
  width: 8px;
  height: 8px;
  transform: rotate(calc(var(--rotation, 0) * 36deg));
  background-image: url("data:image/svg+xml,%3Csvg width='8' height='8' viewBox='0 0 8 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4.95843 0.279933C5.5378 -0.353974 6.58452 0.173492 6.41974 1.01632L6.05454 2.88412C5.99767 3.17501 6.09646 3.47451 6.31525 3.67447L7.72007 4.95843C8.35397 5.5378 7.82651 6.58452 6.98368 6.41974L5.11588 6.05454C4.82499 5.99767 4.52549 6.09646 4.32553 6.31525L3.04157 7.72007C2.4622 8.35397 1.41548 7.82651 1.58026 6.98368L1.94545 5.11588C2.00233 4.82499 1.90354 4.52549 1.68475 4.32553L0.279933 3.04157C-0.353974 2.4622 0.173492 1.41548 1.01632 1.58026L2.88412 1.94545C3.17501 2.00233 4.47451 1.90354 3.67447 1.68475L4.95843 0.279933Z' fill='%231E1E1C'/%3E%3C/svg%3E");
  line-height: 0;
  text-align: center;
  content: "";
}

.ed-preview-blog-content li {
  font-size: var(--md-sys-typescale-article-body-font-size);
  font-weight: var(--md-sys-typescale-article-body-font-weight);
  line-height: var(--md-sys-typescale-article-body-line-height);
  color: #1C1B1F;
}

.ed-preview-blog-content strong {
  font-weight: 600;
  color: #1C1B1F;
}

/* inline code */
.ed-preview-blog-content code {
  font-family: var(--md-sys-typescale-article-code-font-family);
  font-size: var(--md-sys-typescale-article-code-font-size);
  font-weight: var(--md-sys-typescale-article-code-font-weight);
  line-height: var(--md-sys-typescale-article-code-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-code-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-code-font-variation-opsz);
  background: var(--md-sys-color-surface-container, #ece7e9);
  padding: 2px 8px;
  border-radius: 2px;
  color: #1C1B1F;
}

/* ================================================================
   mio-code-snippet + CodeMirror（对照 BlogArticleView 完整样式）
   ================================================================ */
.ed-preview-blog-content mio-code-snippet {
  display: block;
  margin-top: 56px;
  margin-bottom: 0;
}

.ed-preview-blog-content .mio-code-snippet__container {
  display: block;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror {
  box-sizing: border-box;
  height: auto;
  background: #fff;
  border: 1px solid var(--md-sys-color-surface-variant, #e8e0e8);
  border-radius: 16px;
  color: #2e383c;
  line-height: normal;
  position: relative;
  overflow: hidden;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-scroll {
  overflow-x: auto;
  overflow-y: hidden;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-lines {
  padding: 4px 0;
  cursor: text;
  min-height: 1px;
}

.ed-preview-blog-content .mio-code-snippet__container .CodeMirror-code {
  margin: 12px 0;
  outline: none;
}

.ed-preview-blog-content .mio-code-snippet__container pre.CodeMirror-line {
  font-family: 'Google Sans Mono', sans-serif;
  font-size: 15px;
  font-weight: 500;
  line-height: 32px;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  padding: 0 4px 0 24px;
  margin: 0;
  border-radius: 0;
  border: none;
  background: transparent;
  color: inherit;
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
}

/* cm-s-neo 语法高亮（亮色）*/
.ed-preview-blog-content .cm-s-neo .cm-variable,
.ed-preview-blog-content .cm-s-neo .cm-qualifier {
  color: #047d65;
}

.ed-preview-blog-content .cm-s-neo .cm-keyword,
.ed-preview-blog-content .cm-s-neo .cm-property {
  color: #1d75b3;
}

.ed-preview-blog-content .cm-s-neo .cm-atom,
.ed-preview-blog-content .cm-s-neo .cm-number {
  color: #75438a;
}

.ed-preview-blog-content .cm-s-neo .cm-node,
.ed-preview-blog-content .cm-s-neo .cm-tag {
  color: #9c3328;
}

.ed-preview-blog-content .cm-s-neo .cm-string {
  color: #b35e14;
}

.ed-preview-blog-content .cm-s-neo .cm-comment {
  color: #75787b;
}

.ed-preview-blog-content .cm-s-neo .cm-operator {
  color: #2e383c;
}

/* blockquote */
.ed-preview-blog-content blockquote {
  font-family: var(--md-sys-typescale-article-blockquote-font-family);
  font-size: var(--md-sys-typescale-article-blockquote-font-size);
  font-weight: var(--md-sys-typescale-article-blockquote-font-weight);
  line-height: var(--md-sys-typescale-article-blockquote-line-height);
  font-variation-settings: "GRAD" var(--md-sys-typescale-article-blockquote-font-variation-GRAD), "opsz" var(--md-sys-typescale-article-blockquote-font-variation-opsz);
  border-left: 4px solid var(--md-sys-color-primary);
  padding-left: 20px;
  margin: 56px 0;
  color: var(--md-sys-color-on-surface-variant);
}

/* img */
.ed-preview-blog-content img {
  width: 100%;
  border-radius: 16px;
  margin: 24px 0;
}

/* mio-image-elem — M3 博客图片 figure 组件 */
.ed-preview-blog-content .mio-image-elem {
  display: block;
  overflow: hidden;
  margin: 56px 0 0 0;
}
.ed-preview-blog-content .mio-image-elem + p,
.ed-preview-blog-content .mio-image-elem + ol,
.ed-preview-blog-content .mio-image-elem + ul {
  margin-top: 56px;
}
.ed-preview-blog-content .mio-image-elem figure {
  display: flex;
  flex-direction: column;
  margin: 0;
}
.ed-preview-blog-content .mio-image-elem .bordered {
  display: flex;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #cac4d0;
  line-height: 0;
  font-size: 0;
}
.ed-preview-blog-content .mio-image-elem .bordered img {
  display: block;
  width: 100%;
  border-radius: 0;
  margin: 0;
}
.ed-preview-blog-content .mio-image-elem figcaption {
  display: flex;
  flex-direction: column;
}
.ed-preview-blog-content .mio-image-elem .caption {
  font-family: 'Google Sans Text', 'Noto Sans SC', sans-serif;
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  line-height: 20px;
  margin: 8px 10px 0;
  color: #49454f;
}

/* links */
.ed-preview-blog-content a {
  color: var(--md-sys-color-primary);
  text-decoration: none;
  border-radius: 4px;
  padding: 1px 2px;
  transition: background-color 0.15s ease;
}

.ed-preview-blog-content a:hover {
  background: var(--md-sys-color-primary-container);
}

/* hr */
.ed-preview-blog-content hr {
  border: none;
  border-top: 1px solid var(--md-sys-color-outline-variant);
  margin: 48px 0;
}

/* table — 对照 M3: div.mio-table > div.table-wrapper > table */
.ed-preview-blog-content .mio-table {
  display: block;
  margin-top: 56px;
}

.ed-preview-blog-content .mio-table .table-wrapper {
  border: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  border-radius: 24px;
  overflow-x: auto;
}

.ed-preview-blog-content .mio-table table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  line-height: 24px;
}

.ed-preview-blog-content .mio-table table p {
  margin-block: 0;
}

.ed-preview-blog-content .mio-table table th,
.ed-preview-blog-content .mio-table table td {
  padding: 16px 24px;
  border-top: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  border-right: 1px solid var(--md-sys-color-surface-variant, #e7e0ec);
  vertical-align: middle;
  text-align: left;
}

.ed-preview-blog-content .mio-table table th {
  font-family: 'Google Sans Text', 'Google Sans', 'Noto Sans SC', sans-serif;
  font-weight: 500;
  font-variation-settings: "GRAD" 0, "opsz" 17;
  background: var(--md-sys-color-surface-container-low, #f7f2fa);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.ed-preview-blog-content .mio-table table thead:first-child tr:first-child th,
.ed-preview-blog-content .mio-table table tbody:first-child tr:first-child td,
.ed-preview-blog-content .mio-table table tbody:first-child tr:first-child th {
  border-top: 0;
}

.ed-preview-blog-content .mio-table table tr th:last-child,
.ed-preview-blog-content .mio-table table tr td:last-child {
  border-right: 0;
}

.ed-preview-blog-content .mio-table table td:empty,
.ed-preview-blog-content .mio-table table th:empty {
  border-top: 0;
}

.ed-preview-blog-content .mio-table + p {
  margin-top: 32px;
}

.ed-preview-blog-content .mio-table table td code {
  background: var(--md-sys-color-surface-container, #ece7e9);
  padding: 1px 6px;
  font-size: 13px;
}

/* ================================================================
   copy-link 样式（m3Renderer 输出包含 .block/.copy-button 等）
   完全对齐 BlogArticleView
   ================================================================ */
.ed-preview-blog-content .block {
  display: grid;
  position: relative;
  grid-template-columns: 68px auto 0px 0px;
  gap: 20px;
  margin: 80px 0 24px -90px;
}

.ed-preview-blog-content .copy-button-container {
  display: flex;
  position: relative;
  align-items: flex-start;
  justify-content: center;
  height: max-content;
  margin-left: 20px;
  margin-top: 2px;
  cursor: auto;
}

.ed-preview-blog-content .copy-button {
  display: flex;
  position: relative;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  transition: opacity 0.2s cubic-bezier(0.2, 0, 0, 1);
  border-radius: 24px;
  opacity: 0;
  z-index: 2;
  font-size: 24px;
  line-height: 24px;
  color: #1C1B1F;
  cursor: pointer;
  overflow: hidden;
  user-select: none;
}

.ed-preview-blog-content .block:hover .copy-button,
.ed-preview-blog-content .copy-button:focus-visible,
.ed-preview-blog-content .copy-button:hover {
  opacity: 1;
}

.ed-preview-blog-content .copy-button-background {
  position: absolute;
  width: 48px;
  height: 48px;
  transition: 0.2s cubic-bezier(0.2, 0, 0, 1);
  border-radius: 24px;
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent);
  opacity: 0;
  pointer-events: none;
  z-index: 1;
}

.ed-preview-blog-content .copy-button:focus-visible + .copy-button-background,
.ed-preview-blog-content .copy-button:focus-visible ~ .tooltip,
.ed-preview-blog-content .copy-button:hover + .copy-button-background,
.ed-preview-blog-content .copy-button:hover ~ .tooltip {
  opacity: 1;
}

/* activated 状态：背景变色 + tooltip 切换文字 */
.ed-preview-blog-content .copy-button.activated + .copy-button-background {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip {
  width: 86px;
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip .deactivated {
  opacity: 0;
  visibility: hidden;
}

.ed-preview-blog-content .copy-button.activated ~ .tooltip .activated {
  opacity: 1;
  visibility: visible;
}

.ed-preview-blog-content .scroll-target {
  display: block;
  position: absolute;
  width: 0;
  height: 0;
}

.ed-preview-blog-content .tooltip {
  display: block;
  position: absolute;
  bottom: -28px;
  width: 74px;
  height: 24px;
  padding: 4px 11px;
  transition: 0.2s cubic-bezier(0.2, 0, 0, 1);
  border-radius: 6px;
  background: rgba(48, 48, 48, 0.8);
  color: var(--md-sys-color-inverse-on-surface, #f2f2f2);
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  letter-spacing: 0.1px;
  opacity: 0;
  pointer-events: none;
  white-space: nowrap;
}

.ed-preview-blog-content .tooltip .deactivated {
  position: absolute;
  transition: opacity 0.2s cubic-bezier(0.2, 0, 0, 1);
  opacity: 1;
  visibility: visible;
}

.ed-preview-blog-content .tooltip .activated {
  position: absolute;
  transition: opacity 0.2s cubic-bezier(0.2, 0, 0, 1);
  opacity: 0;
  visibility: hidden;
}

.ed-preview-blog-content .text-chunk {
  display: block;
}

/* ================================================================
   相邻兄弟选择器（对照 BlogArticleView 间距规则）
   ================================================================ */
.ed-preview-blog-content mio-code-snippet + p {
  margin-top: 32px;
}

.ed-preview-blog-content mio-code-snippet + ol,
.ed-preview-blog-content mio-code-snippet + ul,
.ed-preview-blog-content figure + ol,
.ed-preview-blog-content figure + ul {
  margin-top: 56px;
}

.ed-preview-blog-content .mio-table + p {
  margin-top: 32px;
}

/* 移动端隐藏 copy-button */
@media screen and (max-width: 1294px) {
  .ed-preview-blog-content .block {
    display: block;
    margin: 64px 0 24px 0;
  }
  .ed-preview-blog-content .copy-button-container {
    display: none;
  }
}

/* ================================================================
   暗色模式（完全对齐 BlogArticleView）
   ================================================================ */
[data-theme="dark"] .ed-preview-overlay {
  background: var(--md-sys-color-surface, #141218);
}

[data-theme="dark"] .ed-preview-toolbar {
  background: var(--md-sys-color-surface, #1c1b1f);
  border-bottom-color: var(--md-sys-color-outline-variant, #49454f);
}

[data-theme="dark"] .ed-preview-toolbar__label {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

/* mio-header 暗色 */
[data-theme="dark"] .ed-preview-primary-container {
  background: var(--md-sys-color-surface-container-low, #1d1b20);
}

[data-theme="dark"] .ed-preview-date,
[data-theme="dark"] .ed-preview-title-block h1,
[data-theme="dark"] .ed-preview-description {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-split-asset-image {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-split-asset-image__foreground {
  background: linear-gradient(
    135deg,
    var(--md-sys-color-primary-container, #21005d) 0%,
    var(--md-sys-color-secondary-container, #4a4458) 50%,
    var(--md-sys-color-tertiary-container, #633b48) 100%
  );
}

/* authors 暗色 */
[data-theme="dark"] .ed-preview-overline {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-author-name {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-author-role {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-separator {
  border-top-color: var(--md-sys-color-outline-variant, #49454f);
}

/* blog-content 暗色 */
[data-theme="dark"] .ed-preview-blog-content {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content h2,
[data-theme="dark"] .ed-preview-blog-content h2.linkable {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content h3 {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content p,
[data-theme="dark"] .ed-preview-blog-content li {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content blockquote {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-blog-content code {
  background: var(--md-sys-color-surface-container, #2b292b);
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

/* CodeMirror 暗色 */
[data-theme="dark"] .ed-preview-blog-content .mio-code-snippet__container .CodeMirror {
  background: #212121;
  border-color: var(--md-sys-color-surface-variant, #49454f);
  color: #eeffff;
}

/* cm-s-neo + cm-s-material-darker 语法高亮（暗色）*/
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-variable,
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-qualifier,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-variable {
  color: #f07178;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-keyword,
[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-property,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-keyword,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-property {
  color: #c792ea;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-number,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-number {
  color: #ff5370;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-atom,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-atom {
  color: #f78c6c;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-string,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-string {
  color: #c3e88d;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-operator,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-operator {
  color: #89ddff;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-comment,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-comment {
  color: #545454;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-tag,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-tag {
  color: #ff5370;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-def,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-def {
  color: #82aaff;
}

[data-theme="dark"] .ed-preview-blog-content .cm-s-neo .cm-attribute,
[data-theme="dark"] .ed-preview-blog-content .cm-s-material-darker .cm-attribute {
  color: #c792ea;
}

[data-theme="dark"] .ed-preview-blog-content strong {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content a {
  color: var(--md-sys-color-primary, #d0bcff);
}

[data-theme="dark"] .ed-preview-blog-content a:hover {
  background: var(--md-sys-color-primary-container, #4a3d6a);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table .table-wrapper {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table th {
  background: var(--md-sys-color-surface-container-low, #1e1b1f);
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table td,
[data-theme="dark"] .ed-preview-blog-content .mio-table table th {
  border-top-color: var(--md-sys-color-surface-variant, #49454f);
  border-right-color: var(--md-sys-color-surface-variant, #49454f);
}

[data-theme="dark"] .ed-preview-blog-content .mio-table table td code {
  background: var(--md-sys-color-surface-container, #2b292b);
}

[data-theme="dark"] .ed-preview-blog-content ol > li::before {
  background: var(--md-sys-color-inverse-surface, #dadce0);
  color: var(--md-sys-color-inverse-on-surface, #1c1b1f);
}

[data-theme="dark"] .ed-preview-blog-content ul li::before {
  background-image: url("data:image/svg+xml,%3Csvg width='8' height='8' viewBox='0 0 8 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4.95843 0.279933C5.5378 -0.353974 6.58452 0.173492 6.41974 1.01632L6.05454 2.88412C5.99767 3.17501 6.09646 3.47451 6.31525 3.67447L7.72007 4.95843C8.35397 5.5378 7.82651 6.58452 6.98368 6.41974L5.11588 6.05454C4.82499 5.99767 4.52549 6.09646 4.32553 6.31525L3.04157 7.72007C2.4622 8.35397 1.41548 7.82651 1.58026 6.98368L1.94545 5.11588C2.00233 4.82499 1.90354 4.52549 1.68475 4.32553L0.279933 3.04157C-0.353974 2.4622 0.173492 1.41548 1.01632 1.58026L2.88412 1.94545C3.17501 2.00233 4.47451 1.90354 3.67447 1.68475L4.95843 0.279933Z' fill='%23E3E3E3'/%3E%3C/svg%3E");
}

/* copy-button 暗色 */
[data-theme="dark"] .ed-preview-blog-content .copy-button {
  color: var(--md-sys-color-on-surface, #e6e1e5);
}

[data-theme="dark"] .ed-preview-blog-content .copy-button-background {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent);
}

[data-theme="dark"] .ed-preview-blog-content .tooltip {
  background: #fefbff;
  color: #1f1f1f;
}

/* ======== 暗色主题：图片插入对话框 ======== */
[data-theme="dark"] .ed-dialog {
  background: #2b2930;
}
[data-theme="dark"] .ed-dialog__title {
  color: #e6e1e5;
}
[data-theme="dark"] .ed-dialog__close {
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__close:hover {
  background: #3c3841;
}
[data-theme="dark"] .ed-dialog__label {
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__input {
  background: #1c1b1f;
  border-color: #49454f;
  color: #e6e1e5;
}
[data-theme="dark"] .ed-dialog__input:focus {
  border-color: #6366F1;
}
[data-theme="dark"] .ed-dialog__divider::before,
[data-theme="dark"] .ed-dialog__divider::after {
  background: #49454f;
}
[data-theme="dark"] .ed-dialog__divider {
  color: #938f99;
}
[data-theme="dark"] .ed-dialog__upload-area {
  border-color: #49454f;
  color: #cac4d0;
}
[data-theme="dark"] .ed-dialog__upload-area:hover {
  border-color: #6366F1;
  background: rgba(99, 102, 241, 0.08);
}
[data-theme="dark"] .ed-dialog__preview {
  border-color: #49454f;
}
[data-theme="dark"] .ed-dialog__preview img {
  background: #1c1b1f;
}

/* ======== 暗色主题：编辑器预览 mio-image-elem ======== */
[data-theme="dark"] .ed-content__preview .mio-image-elem .bordered {
  border-color: #49454f;
}
[data-theme="dark"] .ed-content__preview .mio-image-elem .caption {
  color: #938f99;
}

/* ======== 暗色主题：博客预览弹窗 mio-image-elem ======== */
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem {
  overflow: hidden;
}
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem .bordered {
  border-color: var(--md-sys-color-surface-variant, #49454f);
}
[data-theme="dark"] .ed-preview-blog-content .mio-image-elem .caption {
  color: var(--md-sys-color-on-surface-variant, #cac4d0);
}
</style>
