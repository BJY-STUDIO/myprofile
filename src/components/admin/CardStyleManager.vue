<template>
  <div class="csm">
    <!-- ======== 缓冲进度条 ======== -->
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <!-- ======== 操作提示 ======== -->
    <div v-if="operationMessage" class="operation-notice" :class="{ 'operation-notice--error': operationError }">
      <span class="material-symbols-rounded operation-notice__icon">{{ operationError ? 'error' : 'check_circle' }}</span>
      <span class="operation-notice__text">{{ operationMessage }}</span>
    </div>

    <!-- ======== 骨架屏 ======== -->
    <div v-if="!loader.dataLoaded.value" class="skeleton-container">
      <div class="skeleton skeleton--page-title" style="width:45%;height:28px;"></div>
      <div class="skeleton skeleton--subtitle" style="width:60%;height:16px;margin-top:8px;"></div>
      <div style="display:flex;gap:32px;margin-top:24px;">
        <div style="flex:7;">
          <div style="display:flex;gap:24px;margin-bottom:16px;">
            <span class="skeleton" style="height:40px;width:160px;border-radius:8px;"></span>
            <span class="skeleton" style="height:40px;width:140px;border-radius:8px;"></span>
            <span class="skeleton" style="height:40px;width:130px;border-radius:8px;"></span>
            <span class="skeleton" style="height:40px;width:120px;border-radius:8px;"></span>
          </div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:8px;margin-bottom:8px;"></div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:8px;margin-bottom:8px;"></div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:8px;"></div>
        </div>
        <div style="flex:3;">
          <div class="skeleton" style="height:320px;width:100%;border-radius:12px;"></div>
        </div>
      </div>
    </div>

    <!-- ======== 真实内容 ======== -->
    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">

      <!-- 页面标题 -->
      <div class="csm-header">
        <div>
          <h1 class="csm-header__title">Homepage Layout Management</h1>
          <p class="csm-header__subtitle">Customize how your content appears on the homepage</p>
        </div>
      </div>

      <!-- Tab 导航 -->
      <div class="csm-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="csm-tab"
          :class="{ 'csm-tab--active': activeTab === tab.key }"
          @click="activeTab = tab.key"
        >{{ tab.label }}</button>
      </div>

      <!-- ======== Tab: Content Structure ======== -->
      <div v-if="activeTab === 'structure'" class="csm-body">
        <div class="csm-main">
          <!-- Section 列表卡片 -->
          <div class="csm-card">
            <div class="csm-card__header">
              <div>
                <h2 class="csm-card__title">Manage homepage content structure</h2>
                <p class="csm-card__desc">Define your homepage sections and their display settings.</p>
              </div>
              <button class="csm-btn csm-btn--primary" @click="onCreateSection">
                <span class="material-symbols-rounded">add</span>
                Add Section
              </button>
            </div>

            <!-- Section 行列表 -->
            <div v-if="sections.length" class="csm-section-list">
              <div
                v-for="(sec, i) in sections"
                :key="sec.documentId"
                class="csm-section-row"
                :class="{ 'csm-section-row--selected': selectedSectionIndex === i }"
                @click="selectedSectionIndex = i"
              >
                <span class="material-symbols-rounded csm-section-row__drag">drag_indicator</span>
                <span class="csm-section-row__icon">{{ (sec.title || 'S')[0].toUpperCase() }}</span>
                <div class="csm-section-row__info">
                  <div class="csm-section-row__top">
                    <span class="csm-section-row__name">{{ sec.title || '(Untitled)' }}</span>
                    <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                      {{ sec.headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}{{ sec.noJumplink ? ' (No Jumplinks)' : '' }}
                    </span>
                  </div>
                  <span class="csm-section-row__desc">{{ getSectionDescription(sec) }}</span>
                </div>
                <div class="csm-section-row__controls">
                  <span class="csm-section-row__vis-label">{{ sec.noJumplink ? 'Hidden' : 'Visible' }}</span>
                  <button
                    type="button"
                    class="csm-toggle"
                    :class="{ 'csm-toggle--on': !sec.noJumplink }"
                    @click.stop="toggleSectionVisibility(i)"
                  ><span class="csm-toggle__handle"></span></button>
                  <button type="button" class="csm-icon-btn" @click.stop="onEditSection(i)"><span class="material-symbols-rounded">edit</span></button>
                  <button type="button" class="csm-icon-btn" @click.stop="onRemoveSection(i)"><span class="material-symbols-rounded">delete</span></button>
                  <button type="button" class="csm-icon-btn"><span class="material-symbols-rounded">expand_more</span></button>
                </div>
              </div>
            </div>

            <!-- 空状态 -->
            <div v-else class="csm-empty">
              <span class="material-symbols-rounded">dashboard</span>
              <p>No sections yet</p>
            </div>

            <!-- Add Section CTA -->
            <button class="csm-add-cta" @click="onCreateSection">
              <span class="material-symbols-rounded">add</span>
              Add Section
            </button>
          </div>

          <!-- Section Settings -->
          <div v-if="selectedSectionIndex >= 0 && sections[selectedSectionIndex]" class="csm-card" style="margin-top:16px;">
            <h3 class="csm-card__title">Section Settings</h3>
            <div class="csm-form-grid">
              <div class="csm-field-group">
                <label class="csm-field-label">Section Title</label>
                <input type="text" class="csm-input" :value="sections[selectedSectionIndex].title" @change="updateSectionField('title', $event.target.value)" />
                <span class="csm-field-hint">This title will be displayed on the homepage</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">Section ID (Optional)</label>
                <input type="text" class="csm-input" :value="sections[selectedSectionIndex].sectionId || ''" @change="updateSectionField('sectionId', $event.target.value)" placeholder="e.g. featured-section" />
                <span class="csm-field-hint">Used for internal reference and URL anchors</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">Title Style</label>
                <div class="csm-select-wrapper">
                  <button type="button" class="csm-select" :class="{ 'csm-select--open': titleStyleOpen }" @click="titleStyleOpen = !titleStyleOpen">
                    <span>{{ sections[selectedSectionIndex].headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}</span>
                    <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                  </button>
                  <Transition name="csm-dropdown">
                    <div v-if="titleStyleOpen" class="csm-dropdown">
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': sections[selectedSectionIndex].headingLevel === 'section-header' }" @click="updateSectionField('headingLevel', 'section-header'); titleStyleOpen = false">Section Header</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': sections[selectedSectionIndex].headingLevel === 'sub-heading' }" @click="updateSectionField('headingLevel', 'sub-heading'); titleStyleOpen = false">Sub Heading</button>
                    </div>
                  </Transition>
                </div>
                <span class="csm-field-hint">Choose how this title is displayed</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">Visibility</label>
                <div class="csm-toggle-row">
                  <button
                    type="button"
                    class="csm-toggle"
                    :class="{ 'csm-toggle--on': !sections[selectedSectionIndex].noJumplink }"
                    @click="toggleSectionVisibility(selectedSectionIndex)"
                  ><span class="csm-toggle__handle"></span></button>
                  <span class="csm-toggle-label">{{ sections[selectedSectionIndex].noJumplink ? 'Hidden' : 'Visible' }}</span>
                </div>
                <span class="csm-field-hint">Show this section on the homepage</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">Description (Optional)</label>
                <textarea class="csm-textarea" rows="3" :value="getSectionDescription(sections[selectedSectionIndex])" @change="updateSectionDesc($event.target.value)"></textarea>
                <span class="csm-field-hint">Optional description for this section</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">Max Articles to Show</label>
                <input type="number" class="csm-input" min="1" max="50" :value="sections[selectedSectionIndex].maxArticles || 6" @change="updateSectionField('maxArticles', parseInt($event.target.value) || 6)" />
                <span class="csm-field-hint">Maximum number of articles to display in this section</span>
              </div>
            </div>
            <div class="csm-form-actions">
              <button class="csm-btn csm-btn--outlined" @click="selectedSectionIndex = -1">Cancel</button>
              <button class="csm-btn csm-btn--primary" @click="saveSelectedSection">Save Section</button>
            </div>
          </div>
        </div>

        <!-- 右侧预览面板（占位） -->
        <div class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }">
          <div class="csm-preview__header">
            <div>
              <h2 class="csm-preview__title">Homepage Preview</h2>
              <p class="csm-preview__desc">This is how your homepage will look</p>
            </div>
            <div class="csm-view-toggle">
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards" :style="{ gridTemplateColumns: 'repeat(' + Math.min(sec._ga.length, 3) + ', 1fr)' }">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title }}</span>
                        <span v-if="sec._ga.length <= 2 && art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>No articles yet</span>
                  </div>
                </div>
              </div>
              <div v-if="visibleSections.length" class="csm-preview__sidebar">
                <span class="csm-preview__sidebar-label">On this page</span>
                <span class="csm-preview__sidebar-title">Kernel's Blog</span>
                <div v-for="(sec, i) in visibleSections" :key="sec.documentId" class="csm-preview__sidebar-item">
                  <span class="csm-preview__sidebar-link">{{ sec.title }}</span>
                  <span v-if="i === 0" class="csm-preview__sidebar-tag">Featured</span>
                </div>
              </div>
            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>Changes are autosaved and will be reflected on the homepage immediately.</span>
          </div>
        </div>
      </div>

      <!-- ======== Tab: Section Styles ======== -->
      <div v-if="activeTab === 'styles'" class="csm-body">
        <div class="csm-main">
          <div class="csm-body-split">
            <!-- 左：Section 列表 -->
            <div class="csm-style-list">
              <div class="csm-style-list__header">
                <h2 class="csm-card__title">Manage section styles</h2>
                <p class="csm-card__desc">Control the visual appearance of each section on your homepage</p>
              </div>
              <div v-if="sections.length" class="csm-style-items">
                <div
                  v-for="(sec, i) in sections"
                  :key="sec.documentId"
                  class="csm-style-item"
                  :class="{ 'csm-style-item--active': selectedStyleIndex === i }"
                  @click="selectedStyleIndex = i"
                >
                  <span class="material-symbols-rounded csm-style-item__drag">drag_indicator</span>
                  <span class="csm-style-item__icon">{{ (sec.title || 'S')[0].toUpperCase() }}</span>
                  <div>
                    <span class="csm-style-item__name">{{ sec.title || '(Untitled)' }}</span>
                    <span class="csm-style-item__subtitle">{{ sec.headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}</span>
                  </div>
                  <span class="material-symbols-rounded csm-style-item__chevron">chevron_right</span>
                </div>
              </div>
              <button class="csm-add-cta csm-add-cta--dashed" @click="onCreateSection">
                <span class="material-symbols-rounded">add</span>
                Add Section Style
              </button>
            </div>
            <!-- 右：编辑表单 -->
            <div v-if="selectedStyleIndex >= 0 && sections[selectedStyleIndex]" class="csm-style-form">
              <h3 class="csm-card__title">Edit Section Style</h3>
              <p class="csm-card__desc" style="margin-bottom:24px;">Customize the appearance of this section</p>

              <!-- 字段1: Section Type -->
              <div class="csm-field-group" style="margin-bottom:20px;">
                <label class="csm-field-label">Section Type</label>
                <div class="csm-select-wrapper">
                  <button type="button" class="csm-select" :class="{ 'csm-select--open': styleSectionTypeOpen }" @click="styleSectionTypeOpen = !styleSectionTypeOpen">
                    <span class="csm-select__icon-indicator">{{ (sections[selectedStyleIndex].title || 'S')[0].toUpperCase() }}</span>
                    <span>{{ sections[selectedStyleIndex].headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}</span>
                    <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                  </button>
                  <Transition name="csm-dropdown">
                    <div v-if="styleSectionTypeOpen" class="csm-dropdown">
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': sections[selectedStyleIndex].headingLevel === 'section-header' }" @click="updateStyleField('headingLevel', 'section-header'); styleSectionTypeOpen = false">Section Header</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': sections[selectedStyleIndex].headingLevel === 'sub-heading' }" @click="updateStyleField('headingLevel', 'sub-heading'); styleSectionTypeOpen = false">Sub Heading</button>
                    </div>
                  </Transition>
                </div>
              </div>

              <!-- 字段2: Section Title -->
              <div class="csm-field-group" style="margin-bottom:20px;">
                <label class="csm-field-label">Section Title</label>
                <input type="text" class="csm-input" :value="sections[selectedStyleIndex].title" @change="updateStyleField('title', $event.target.value)" />
                <span class="csm-field-hint">This title will be displayed on the homepage</span>
              </div>

              <!-- 字段3: Title Size -->
              <div class="csm-field-group" style="margin-bottom:20px;">
                <label class="csm-field-label">Title Style</label>
                <div class="csm-select-wrapper">
                  <button type="button" class="csm-select" :class="{ 'csm-select--open': styleTitleSizeOpen }" @click="styleTitleSizeOpen = !styleTitleSizeOpen">
                    <span>{{ getTitleSizeLabel(sections[selectedStyleIndex]) }}</span>
                    <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                  </button>
                  <Transition name="csm-dropdown">
                    <div v-if="styleTitleSizeOpen" class="csm-dropdown">
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleTitleSize() === 'large' }" @click="updateStyleField('headingLevel', 'section-header'); styleTitleSizeOpen = false">Large (H2)</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleTitleSize() === 'medium' }" @click="updateStyleField('headingLevel', 'sub-heading'); styleTitleSizeOpen = false">Medium (H3)</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleTitleSize() === 'small' }" @click="updateStyleField('headingLevel', 'small-heading'); styleTitleSizeOpen = false">Small (H4)</button>
                    </div>
                  </Transition>
                </div>
                <span class="csm-field-hint">Controls the size of the section title</span>
              </div>

              <!-- 字段4: Title Alignment -->
              <div class="csm-field-group" style="margin-bottom:20px;">
                <label class="csm-field-label">Title Alignment</label>
                <div class="csm-align-group">
                  <button type="button" class="csm-align-btn" :class="{ 'csm-align-btn--active': getStyleAlignment() === 'left' }" @click="updateStyleField('titleAlignment', 'left')" title="Left align">
                    <span class="material-symbols-rounded">format_align_left</span>
                  </button>
                  <button type="button" class="csm-align-btn" :class="{ 'csm-align-btn--active': getStyleAlignment() === 'center' }" @click="updateStyleField('titleAlignment', 'center')" title="Center align">
                    <span class="material-symbols-rounded">format_align_center</span>
                  </button>
                  <button type="button" class="csm-align-btn" :class="{ 'csm-align-btn--active': getStyleAlignment() === 'right' }" @click="updateStyleField('titleAlignment', 'right')" title="Right align">
                    <span class="material-symbols-rounded">format_align_right</span>
                  </button>
                </div>
              </div>

              <!-- 字段5: Title Color -->
              <div class="csm-field-group" style="margin-bottom:24px;">
                <label class="csm-field-label">Title Color</label>
                <div class="csm-color-input">
                  <input type="color" class="csm-color-swatch" :value="getStyleTitleColor()" @input="updateStyleField('titleColor', $event.target.value)" />
                  <input type="text" class="csm-input csm-input--hex" :value="getStyleTitleColor()" @change="updateStyleField('titleColor', $event.target.value)" />
                </div>
              </div>

              <!-- 字段6-7: Spacing (2-col) -->
              <div class="csm-form-grid">
                <div class="csm-field-group">
                  <label class="csm-field-label">Top Spacing</label>
                  <div class="csm-select-wrapper">
                    <button type="button" class="csm-select" :class="{ 'csm-select--open': styleTopSpacingOpen }" @click="styleTopSpacingOpen = !styleTopSpacingOpen">
                      <span>{{ getStyleTopSpacing() }}</span>
                      <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                    </button>
                    <Transition name="csm-dropdown">
                      <div v-if="styleTopSpacingOpen" class="csm-dropdown">
                        <button v-for="opt in spacingOptions" :key="opt" type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleTopSpacing() === opt }" @click="updateStyleField('topSpacing', opt.toLowerCase()); styleTopSpacingOpen = false">{{ opt }}</button>
                      </div>
                    </Transition>
                  </div>
                  <span class="csm-field-hint">Space above the section</span>
                </div>
                <div class="csm-field-group">
                  <label class="csm-field-label">Bottom Spacing</label>
                  <div class="csm-select-wrapper">
                    <button type="button" class="csm-select" :class="{ 'csm-select--open': styleBottomSpacingOpen }" @click="styleBottomSpacingOpen = !styleBottomSpacingOpen">
                      <span>{{ getStyleBottomSpacing() }}</span>
                      <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                    </button>
                    <Transition name="csm-dropdown">
                      <div v-if="styleBottomSpacingOpen" class="csm-dropdown">
                        <button v-for="opt in spacingOptions" :key="opt" type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleBottomSpacing() === opt }" @click="updateStyleField('bottomSpacing', opt.toLowerCase()); styleBottomSpacingOpen = false">{{ opt }}</button>
                      </div>
                    </Transition>
                  </div>
                  <span class="csm-field-hint">Space below the section</span>
                </div>
              </div>

              <!-- 字段8-9: Divider (2-col) -->
              <div class="csm-form-grid" style="margin-top:20px;">
                <div class="csm-field-group">
                  <label class="csm-field-label">Divider</label>
                  <div class="csm-toggle-row">
                    <button
                      type="button"
                      class="csm-toggle"
                      :class="{ 'csm-toggle--on': getStyleDivider() }"
                      @click="updateStyleField('divider', !getStyleDivider())"
                    ><span class="csm-toggle__handle"></span></button>
                    <span class="csm-toggle-label">{{ getStyleDivider() ? 'On' : 'Off' }}</span>
                  </div>
                  <span class="csm-field-hint">Show divider line below this section</span>
                </div>
                <div class="csm-field-group">
                  <label class="csm-field-label">Divider Style</label>
                  <div class="csm-select-wrapper">
                    <button type="button" class="csm-select" :class="{ 'csm-select--open': styleDividerStyleOpen }" @click="styleDividerStyleOpen = !styleDividerStyleOpen" :disabled="!getStyleDivider()">
                      <span class="csm-divider-preview" :style="{ borderTopStyle: getStyleDividerStyle() === 'dashed' ? 'dashed' : 'solid' }"></span>
                      <span>{{ getStyleDividerStyleLabel() }}</span>
                      <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                    </button>
                    <Transition name="csm-dropdown">
                      <div v-if="styleDividerStyleOpen" class="csm-dropdown">
                        <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleDividerStyle() === 'solid' }" @click="updateStyleField('dividerStyle', 'solid'); styleDividerStyleOpen = false">Solid</button>
                        <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleDividerStyle() === 'dashed' }" @click="updateStyleField('dividerStyle', 'dashed'); styleDividerStyleOpen = false">Dashed</button>
                        <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': getStyleDividerStyle() === 'dotted' }" @click="updateStyleField('dividerStyle', 'dotted'); styleDividerStyleOpen = false">Dotted</button>
                      </div>
                    </Transition>
                  </div>
                </div>
              </div>

              <div class="csm-form-actions" style="margin-top:24px;">
                <button class="csm-btn csm-btn--outlined" @click="resetStyleDefaults">
                  <span class="material-symbols-rounded">restart_alt</span>
                  Reset to Default
                </button>
                <button class="csm-btn csm-btn--primary" @click="saveStyleSection">
                  <span class="material-symbols-rounded">save</span>
                  Save Style
                </button>
              </div>
            </div>
          </div>
        </div>
        <!-- 右侧预览占位 -->
        <div class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }">
          <div class="csm-preview__header">
            <div>
              <h2 class="csm-preview__title">Homepage Preview</h2>
              <p class="csm-preview__desc">This is how your homepage will look</p>
            </div>
            <div class="csm-view-toggle">
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards" :style="{ gridTemplateColumns: 'repeat(' + Math.min(sec._ga.length, 3) + ', 1fr)' }">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title }}</span>
                        <span v-if="sec._ga.length <= 2 && art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>No articles yet</span>
                  </div>
                </div>
              </div>
              <div v-if="visibleSections.length" class="csm-preview__sidebar">
                <span class="csm-preview__sidebar-label">On this page</span>
                <span class="csm-preview__sidebar-title">Kernel's Blog</span>
                <div v-for="(sec, i) in visibleSections" :key="sec.documentId" class="csm-preview__sidebar-item">
                  <span class="csm-preview__sidebar-link">{{ sec.title }}</span>
                  <span v-if="i === 0" class="csm-preview__sidebar-tag">Featured</span>
                </div>
              </div>
            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>Changes are autosaved and will be reflected on the homepage immediately.</span>
          </div>
        </div>
      </div>

      <!-- ======== Tab: Article Order ======== -->
      <div v-if="activeTab === 'order'" class="csm-body">
        <div class="csm-main">
          <div class="csm-card">
            <div class="csm-card__header">
              <div>
                <h2 class="csm-card__title">Manage article order on homepage</h2>
                <p class="csm-card__desc">Drag and drop articles to customize the display order within each section.</p>
              </div>
              <button class="csm-btn csm-btn--outlined" @click="resetArticleOrder">
                <span class="material-symbols-rounded">restart_alt</span>
                Reset Order
              </button>
            </div>

            <div v-if="sections.length">
              <div v-for="(sec, si) in sections" :key="sec.documentId" class="csm-order-section">
                <div
                  class="csm-order-section__header"
                  :class="{ 'csm-order-section__header--selected': selectedOrderSection === si }"
                  @click="toggleOrderSection(si)"
                  draggable="true"
                  @dragstart="onSectionDragStart($event, si)"
                  @dragover.prevent="onSectionDragOver($event, si)"
                  @drop="onSectionDrop($event, si)"
                >
                  <span class="material-symbols-rounded csm-order-section__drag">drag_indicator</span>
                  <span class="csm-order-section__icon">{{ (sec.title || 'S')[0].toUpperCase() }}</span>
                  <span class="csm-order-section__name">{{ sec.title || '(Untitled)' }}</span>
                  <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                    {{ sec.headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}
                  </span>
                  <span class="material-symbols-rounded csm-order-section__chevron" :class="{ 'csm-order-section__chevron--open': expandedOrderSections.has(si) }">chevron_right</span>
                </div>
                <div v-if="expandedOrderSections.has(si) && getSectionArticles(sec).length" class="csm-order-articles">
                  <div
                    v-for="(art, ai) in getSectionArticles(sec)"
                    :key="art.documentId"
                    class="csm-order-article"
                    draggable="true"
                    @dragstart="onArticleDragStart($event, si, ai)"
                    @dragover.prevent="onArticleDragOver($event, si, ai)"
                    @drop="onArticleDrop($event, si, ai)"
                  >
                    <span class="material-symbols-rounded csm-order-article__drag">drag_indicator</span>
                    <span class="csm-order-article__num">{{ ai + 1 }}</span>
                    <span class="csm-order-article__thumb"><span class="material-symbols-rounded">deployed_code</span></span>
                    <div class="csm-order-article__info">
                      <span class="csm-order-article__title">{{ art.title || '(Untitled)' }}</span>
                      <span class="csm-order-article__date">{{ formatDate(art.createdAt) }}</span>
                    </div>
                    <span class="csm-order-article__badge">
                      <span class="material-symbols-rounded" style="font-size:14px;">style</span>
                      {{ getCardTypeLabel(art) }}
                    </span>
                    <button type="button" class="csm-icon-btn"><span class="material-symbols-rounded">more_vert</span></button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- 右侧预览占位 -->
        <div class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }">
          <div class="csm-preview__header">
            <div>
              <h2 class="csm-preview__title">Homepage Preview</h2>
              <p class="csm-preview__desc">This is how your homepage will look</p>
            </div>
            <div class="csm-view-toggle">
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards" :style="{ gridTemplateColumns: 'repeat(' + Math.min(sec._ga.length, 3) + ', 1fr)' }">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title }}</span>
                        <span v-if="sec._ga.length <= 2 && art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>No articles yet</span>
                  </div>
                </div>
              </div>
              <div v-if="visibleSections.length" class="csm-preview__sidebar">
                <span class="csm-preview__sidebar-label">On this page</span>
                <span class="csm-preview__sidebar-title">Kernel's Blog</span>
                <div v-for="(sec, i) in visibleSections" :key="sec.documentId" class="csm-preview__sidebar-item">
                  <span class="csm-preview__sidebar-link">{{ sec.title }}</span>
                  <span v-if="i === 0" class="csm-preview__sidebar-tag">Featured</span>
                </div>
              </div>
            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>Changes are autosaved and will be reflected on the homepage immediately.</span>
          </div>
        </div>
      </div>

      <!-- ======== Tab: Card Layout ======== -->
      <div v-if="activeTab === 'layout'" class="csm-body">
        <div class="csm-main">
          <div class="csm-card">
            <div class="csm-card__header">
              <div>
                <h2 class="csm-card__title">Manage article cards on homepage</h2>
                <p class="csm-card__desc">Choose which articles appear on the homepage, where they display, and what card style to use.</p>
              </div>
            </div>

            <!-- 搜索/操作栏 -->
            <div class="csm-search-bar">
              <div class="csm-search-bar__left">
                <div class="csm-search-input-wrap">
                  <span class="material-symbols-rounded">search</span>
                  <input type="text" class="csm-search-input" placeholder="Search articles..." v-model="cardSearchQuery" />
                </div>
                <button class="csm-btn csm-btn--outlined csm-btn--sm">
                  <span class="material-symbols-rounded">filter_list</span>
                  Filter
                </button>
              </div>
              <button class="csm-btn csm-btn--primary" @click="onCreateSection">
                <span class="material-symbols-rounded">add</span>
                Add Article
              </button>
            </div>

            <!-- 文章表格 -->
            <div class="csm-table-wrap">
              <table class="csm-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Section</th>
                    <th>Card Type</th>
                    <th>Size</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="art in filteredArticles" :key="art.documentId">
                    <td>
                      <div class="csm-table-article">
                        <span class="material-symbols-rounded csm-table-article__drag" draggable="true">drag_indicator</span>
                        <div class="csm-table-article__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                        <div>
                          <span class="csm-table-article__title">{{ art.title || '(Untitled)' }}</span>
                          <span class="csm-table-article__date">{{ formatDate(art.createdAt) }}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="csm-table-pill" :class="getSectionPillClass(art)">{{ getArticleSection(art) }}</span></td>
                    <td>
                      <div class="csm-select-wrapper csm-select-wrapper--inline">
                        <button type="button" class="csm-select csm-select--sm" :class="{ 'csm-select--open': cardTypeOpen[art.documentId] }" @click="toggleCardType(art.documentId)">
                          <span class="material-symbols-rounded" style="font-size:14px;">style</span>
                          <span>{{ getCardTypeLabel(art) }}</span>
                          <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                        </button>
                        <Transition name="csm-dropdown">
                          <div v-if="cardTypeOpen[art.documentId]" class="csm-dropdown">
                            <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': art.cardType === 'feature' }" @click="updateArticleCardType(art, 'feature')">Feature Card</button>
                            <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': art.cardType === 'regular' || !art.cardType }" @click="updateArticleCardType(art, 'regular')">Regular Card</button>
                            <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': art.cardType === 'compact' }" @click="updateArticleCardType(art, 'compact')">Compact Card</button>
                          </div>
                        </Transition>
                      </div>
                    </td>
                    <td><span class="csm-table-size">{{ getCardSizeLabel(art) }}</span></td>
                    <td><input type="number" class="csm-input csm-input--tiny" :value="art.sortOrder ?? 0" @change="updateArticleOrder(art, $event.target.value)" /></td>
                    <td>
                      <button
                        type="button"
                        class="csm-toggle"
                        :class="{ 'csm-toggle--on': !!art.publishedAt }"
                        @click.stop="toggleArticleStatus(art)"
                      ><span class="csm-toggle__handle"></span></button>
                    </td>
                    <td>
                      <div class="csm-actions-menu-wrap">
                        <button type="button" class="csm-icon-btn" @click.stop="toggleCardActions(art.documentId)"><span class="material-symbols-rounded">more_horiz</span></button>
                        <Transition name="csm-dropdown">
                          <div v-if="cardActionsOpen[art.documentId]" class="csm-dropdown csm-dropdown--right">
                            <button type="button" class="csm-dropdown__item" @click="viewArticle(art)">View</button>
                            <button type="button" class="csm-dropdown__item" @click="editArticle(art)">Edit</button>
                            <button type="button" class="csm-dropdown__item csm-dropdown__item--danger" @click="removeArticle(art)">Remove from Homepage</button>
                          </div>
                        </Transition>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="csm-table-footer">
              <span>Showing 1 to {{ filteredArticles.length }} of {{ filteredArticles.length }} articles</span>
            </div>
          </div>
        </div>
        <!-- 右侧预览占位 -->
        <div class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }">
          <div class="csm-preview__header">
            <div>
              <h2 class="csm-preview__title">Homepage Preview</h2>
              <p class="csm-preview__desc">This is how your homepage will look</p>
            </div>
            <div class="csm-view-toggle">
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards" :style="{ gridTemplateColumns: 'repeat(' + Math.min(sec._ga.length, 3) + ', 1fr)' }">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title }}</span>
                        <span v-if="sec._ga.length <= 2 && art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>No articles yet</span>
                  </div>
                </div>
              </div>
              <div v-if="visibleSections.length" class="csm-preview__sidebar">
                <span class="csm-preview__sidebar-label">On this page</span>
                <span class="csm-preview__sidebar-title">Kernel's Blog</span>
                <div v-for="(sec, i) in visibleSections" :key="sec.documentId" class="csm-preview__sidebar-item">
                  <span class="csm-preview__sidebar-link">{{ sec.title }}</span>
                  <span v-if="i === 0" class="csm-preview__sidebar-tag">Featured</span>
                </div>
              </div>
            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>Changes are autosaved and will be reflected on the homepage immediately.</span>
          </div>
        </div>
      </div>

    </div><!-- /真实内容 -->

    <!-- ======== 编辑对话框 ======== -->
    <div v-if="showDialog" class="csm-dialog-overlay" @click.self="showDialog = false">
      <div class="csm-dialog">
        <h3 class="csm-dialog__title">{{ editingIndex >= 0 ? 'Edit Section' : 'New Section' }}</h3>
        <form class="csm-dialog-form" @submit.prevent>
          <div class="csm-field-group">
            <label class="csm-field-label">Section Title *</label>
            <input type="text" class="csm-input" v-model="form.title" placeholder="Enter section title" />
          </div>
          <div class="csm-field-group">
            <label class="csm-field-label">Title Style</label>
            <div class="csm-select-wrapper">
              <button type="button" class="csm-select" :class="{ 'csm-select--open': dialogHeadingOpen }" @click="dialogHeadingOpen = !dialogHeadingOpen">
                <span>{{ form.headingLevel === 'section-header' ? 'Section Header' : 'Sub Heading' }}</span>
                <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
              </button>
              <Transition name="csm-dropdown">
                <div v-if="dialogHeadingOpen" class="csm-dropdown">
                  <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': form.headingLevel === 'section-header' }" @click="form.headingLevel = 'section-header'; dialogHeadingOpen = false">Section Header</button>
                  <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': form.headingLevel === 'sub-heading' }" @click="form.headingLevel = 'sub-heading'; dialogHeadingOpen = false">Sub Heading</button>
                </div>
              </Transition>
            </div>
          </div>
          <div class="csm-field-group">
            <label class="csm-field-label">Sort Order</label>
            <input type="number" class="csm-input csm-input--small" v-model.number="form.sortOrder" min="0" />
            <span class="csm-field-hint">Lower numbers appear higher</span>
          </div>
          <label class="csm-switch-field" @click.prevent="form.noJumplink = !form.noJumplink">
            <button type="button" class="csm-toggle" :class="{ 'csm-toggle--on': form.noJumplink }" @click.stop><span class="csm-toggle__handle"></span></button>
            <span>No jump links (noJumplink)</span>
          </label>
          <div v-if="allArticles.length" class="csm-field-group">
            <label class="csm-field-label">Feature Article</label>
            <div class="csm-select-wrapper">
              <button type="button" class="csm-select" :class="{ 'csm-select--open': dialogFeatureOpen }" @click="dialogFeatureOpen = !dialogFeatureOpen">
                <span :class="{ 'csm-select__placeholder': !form.featureArticleDocId }">{{ form.featureArticleDocId ? getArticleTitle(form.featureArticleDocId) : 'Select feature article' }}</span>
                <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
              </button>
              <Transition name="csm-dropdown">
                <div v-if="dialogFeatureOpen" class="csm-dropdown">
                  <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': !form.featureArticleDocId }" @click="form.featureArticleDocId = ''; dialogFeatureOpen = false">None</button>
                  <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': form.featureArticleDocId === art.documentId }" v-for="art in allArticles" :key="art.documentId" @click="form.featureArticleDocId = art.documentId; dialogFeatureOpen = false">{{ art.title || '(Untitled)' }}</button>
                </div>
              </Transition>
            </div>
          </div>
        </form>
        <div class="csm-dialog__actions">
          <button class="csm-btn csm-btn--outlined" @click="showDialog = false">Cancel</button>
          <button class="csm-btn csm-btn--danger" @click="confirmDeleteSection" v-if="deleteOnEdit">Delete Section</button>
          <button class="csm-btn csm-btn--primary" @click="onSaveSection" :disabled="saving">{{ saving ? 'Saving...' : 'Save Section' }}</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { cmList, cmCreate, cmUpdate, cmDelete, cmPublish, cmUnpublish, AuthExpiredError } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import '@material/web/progress/linear-progress'

const HS_UID = 'api::home-section.home-section'
const ART_UID = 'api::article.article'

const props = defineProps({ token: { type: String, required: true } })

// ===== 加载控制器 =====
const loader = useAdminLoader()

const sections = ref([])
const allArticles = ref([])
const saving = ref(false)
const activeTab = ref('structure')

const tabs = [
  { key: 'structure', label: 'Content Structure' },
  { key: 'styles', label: 'Section Styles' },
  { key: 'order', label: 'Article Order' },
  { key: 'layout', label: 'Card Layout' },
]

// Content Structure
const selectedSectionIndex = ref(-1)
const titleStyleOpen = ref(false)

// Section Styles
const selectedStyleIndex = ref(-1)
const styleTitleStyleOpen = ref(false)
const styleSectionTypeOpen = ref(false)
const styleTitleSizeOpen = ref(false)
const styleTopSpacingOpen = ref(false)
const styleBottomSpacingOpen = ref(false)
const styleDividerStyleOpen = ref(false)

// Article Order
const selectedOrderSection = ref(-1)
const expandedOrderSections = ref(new Set())

// Card Layout
const cardSearchQuery = ref('')
const cardTypeOpen = ref({})
const cardActionsOpen = ref({})
const previewMode = ref('desktop') // 'desktop' | 'mobile'

// Click outside to close dropdowns
function closeAllDropdowns() {
  styleSectionTypeOpen.value = false
  styleTitleSizeOpen.value = false
  styleTopSpacingOpen.value = false
  styleBottomSpacingOpen.value = false
  styleDividerStyleOpen.value = false
  cardTypeOpen.value = {}
  cardActionsOpen.value = {}
}

// 编辑对话框
const showDialog = ref(false)
const editingIndex = ref(-1)
const deleteOnEdit = ref(false)
const dialogHeadingOpen = ref(false)
const dialogFeatureOpen = ref(false)

const form = ref({
  title: '',
  headingLevel: 'sub-heading',
  noJumplink: false,
  sortOrder: 0,
  featureArticleDocId: '',
  selectedArticles: [],
})

// 操作提示
const operationMessage = ref('')
const operationError = ref(false)
let noticeTimer = null

function parseApiError(e) {
  if (e instanceof AuthExpiredError) return '登录已过期，请重新登录'
  const msg = e.message || ''
  try {
    const parsed = JSON.parse(msg)
    if (parsed.error?.status === 401 || parsed.error?.name === 'UnauthorizedError') return '登录已过期，请重新登录'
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

// ===== 计算属性 =====
const visibleSections = computed(() => sections.value.filter(s => !s.noJumplink))

const previewSections = computed(() => {
  return visibleSections.value.map(sec => {
    const fa = resolveArticle(sec.featureArticle)
    const ga = getGridArticles(sec)
    return { ...sec, _fa: fa, _ga: ga }
  })
})

const filteredArticles = computed(() => {
  let arts = allArticles.value
  if (cardSearchQuery.value) {
    const q = cardSearchQuery.value.toLowerCase()
    arts = arts.filter(a => (a.title || '').toLowerCase().includes(q))
  }
  return arts
})

// ===== 辅助方法 =====
function getArticleCount(sec) {
  if (!sec.articles) return 0
  return Array.isArray(sec.articles) ? sec.articles.length : 0
}

function getSectionDescription(sec) {
  const counts = getArticleCount(sec)
  if (sec.headingLevel === 'section-header') return `Highlight your top featured content.`
  if (sec.title?.toLowerCase().includes('project')) return `Showcase your projects and case studies.`
  return `Display your most recent blog posts.`
}

function getArticleTitle(docId) {
  const art = allArticles.value.find(a => a.documentId === docId)
  return art?.title || docId
}

function getSectionArticles(sec) {
  if (!sec.articles || !Array.isArray(sec.articles)) return []
  return sec.articles
}

function resolveArticle(artOrRef) {
  if (!artOrRef) return {}
  if (typeof artOrRef === 'string') {
    return allArticles.value.find(a => a.documentId === artOrRef) || {}
  }
  return artOrRef
}

function getGridArticles(sec) {
  const articles = getSectionArticles(sec)
  if (!sec.featureArticle) return articles
  const featureId = typeof sec.featureArticle === 'string'
    ? sec.featureArticle
    : sec.featureArticle?.documentId
  return articles.filter(a => {
    const id = typeof a === 'string' ? a : a?.documentId
    return id !== featureId
  })
}

function getArticleSection(art) {
  for (const sec of sections.value) {
    if (sec.articles && Array.isArray(sec.articles)) {
      const found = sec.articles.find(a => {
        const docId = typeof a === 'string' ? a : a.documentId
        return docId === art.documentId
      })
      if (found) return sec.title || 'Unknown'
    }
  }
  return 'Unassigned'
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

// ===== 数据加载 =====
const HS_PARAMS = { pageSize: 100, sort: ['sortOrder:asc'], populate: '*' }
const ART_PARAMS = { pageSize: 100, sort: ['sortOrder:asc', 'createdAt:desc'] }

function loadAll() {
  loader.loadWithRetry(props.token, HS_UID, HS_PARAMS, (results) => { sections.value = results })
  loadAllArticles()
}

async function loadAllArticles() {
  try {
    const { results } = await cmList(props.token, ART_UID, ART_PARAMS)
    allArticles.value = results
  } catch (e) {
    console.warn('loadAllArticles failed:', e)
    let attempt = 0
    while (attempt < 3) {
      attempt++
      const delay = Math.min(5000 * Math.pow(2, attempt - 1), 30000)
      await new Promise(resolve => setTimeout(resolve, delay))
      try {
        const { results } = await cmList(props.token, ART_UID, ART_PARAMS)
        allArticles.value = results
        return
      } catch { /* continue */ }
    }
  }
}

async function reloadSections() {
  await loader.silentReload(props.token, HS_UID, HS_PARAMS, (results) => {
    sections.value = results
  })
}

onMounted(loadAll)

// ===== Section CRUD =====
function onCreateSection() {
  editingIndex.value = -1
  deleteOnEdit.value = false
  form.value = {
    title: '',
    headingLevel: 'sub-heading',
    noJumplink: false,
    sortOrder: sections.value.length,
    featureArticleDocId: '',
    selectedArticles: [],
  }
  showDialog.value = true
}

function onEditSection(i) {
  const sec = sections.value[i]
  editingIndex.value = i
  deleteOnEdit.value = true
  let featureDocId = ''
  if (sec.featureArticle) {
    featureDocId = typeof sec.featureArticle === 'string' ? sec.featureArticle : sec.featureArticle.documentId || ''
  }
  form.value = {
    title: sec.title || '',
    headingLevel: sec.headingLevel || 'sub-heading',
    noJumplink: sec.noJumplink || false,
    sortOrder: sec.sortOrder ?? 0,
    featureArticleDocId: featureDocId,
    selectedArticles: [],
  }
  showDialog.value = true
}

async function onSaveSection() {
  const { title, headingLevel, noJumplink, sortOrder, featureArticleDocId } = form.value
  if (!title) { showNotice('Section title is required', true); return }

  const data = { title, headingLevel, noJumplink, sortOrder }

  if (featureArticleDocId) {
    data.featureArticle = { connect: [featureArticleDocId] }
  } else if (editingIndex.value >= 0) {
    const sec = sections.value[editingIndex.value]
    const oldFeature = sec.featureArticle
    if (oldFeature) {
      const oldDocId = typeof oldFeature === 'string' ? oldFeature : oldFeature.documentId
      if (oldDocId) data.featureArticle = { disconnect: [{ documentId: oldDocId }] }
    }
  }

  saving.value = true
  try {
    if (editingIndex.value >= 0) {
      await cmUpdate(props.token, HS_UID, sections.value[editingIndex.value].documentId, data)
      showNotice('Section updated')
    } else {
      await cmCreate(props.token, HS_UID, data)
      showNotice('Section created')
    }
    showDialog.value = false
    await reloadSections()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

function onRemoveSection(i) {
  const sec = sections.value[i]
  if (confirm(`Delete section "${sec.title || '(Untitled)'}"? This will not delete the associated articles.`)) {
    doRemoveSection(i)
  }
}

async function doRemoveSection(i) {
  const sec = sections.value[i]
  saving.value = true
  try {
    await cmDelete(props.token, HS_UID, sec.documentId)
    showNotice('Section deleted')
    await reloadSections()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

async function confirmDeleteSection() {
  if (editingIndex.value >= 0) {
    await doRemoveSection(editingIndex.value)
    showDialog.value = false
  }
}

// ===== Inline updates =====
async function updateSectionField(field, value) {
  if (selectedSectionIndex.value < 0) return
  const sec = sections.value[selectedSectionIndex.value]
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, { [field]: value })
    sec[field] = value
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

async function updateSectionDesc(value) {
  // Description field placeholder — no backend field yet
}

async function saveSelectedSection() {
  if (selectedSectionIndex.value < 0) return
  showNotice('Section saved')
}

async function toggleSectionVisibility(i) {
  const sec = sections.value[i]
  const newVal = !sec.noJumplink
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, { noJumplink: newVal })
    sec.noJumplink = newVal
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

// Section Styles
async function updateStyleField(field, value) {
  if (selectedStyleIndex.value < 0) return
  const sec = sections.value[selectedStyleIndex.value]
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, { [field]: value })
    sec[field] = value
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

async function saveStyleSection() {
  showNotice('Style saved')
}

// Card Layout helpers
function getSectionPillClass(art) {
  const sectionName = getArticleSection(art).toLowerCase()
  if (sectionName.includes('featured')) return 'csm-table-pill--featured'
  if (sectionName.includes('project')) return 'csm-table-pill--projects'
  if (sectionName.includes('latest') || sectionName.includes('post')) return 'csm-table-pill--posts'
  return 'csm-table-pill--section'
}

function getCardTypeLabel(art) {
  const t = art.cardType
  if (t === 'feature') return 'Feature Card'
  if (t === 'compact') return 'Compact Card'
  return 'Regular Card'
}

function getCardSizeLabel(art) {
  const s = art.cardSize
  if (s === 'large') return 'Large'
  if (s === 'small') return 'Small'
  return 'Medium'
}

function toggleCardType(docId) {
  cardTypeOpen.value = { ...cardTypeOpen.value, [docId]: !cardTypeOpen.value[docId] }
}

function toggleCardActions(docId) {
  cardActionsOpen.value = { ...cardActionsOpen.value, [docId]: !cardActionsOpen.value[docId] }
}

async function updateArticleCardType(art, type) {
  cardTypeOpen.value = { ...cardTypeOpen.value, [art.documentId]: false }
  try {
    await cmUpdate(props.token, ART_UID, art.documentId, { cardType: type })
    art.cardType = type
    showNotice('Card type updated')
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

async function updateArticleOrder(art, val) {
  try {
    await cmUpdate(props.token, ART_UID, art.documentId, { sortOrder: parseInt(val) || 0 })
    art.sortOrder = parseInt(val) || 0
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

async function toggleArticleStatus(art) {
  const isPublished = !!art.publishedAt
  try {
    if (isPublished) {
      await cmUnpublish(props.token, ART_UID, art.documentId)
      art.publishedAt = null
      showNotice('Article unpublished')
    } else {
      await cmPublish(props.token, ART_UID, art.documentId)
      art.publishedAt = new Date().toISOString()
      showNotice('Article published')
    }
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

function viewArticle(art) {
  cardActionsOpen.value = {}
  // Navigate to article view
}

function editArticle(art) {
  cardActionsOpen.value = {}
  // Navigate to article editor
}

async function removeArticle(art) {
  cardActionsOpen.value = {}
  if (!confirm(`Remove "${art.title || '(Untitled)'}" from homepage?`)) return
  // Remove article from all sections' article lists
  for (const sec of sections.value) {
    if (sec.articles && Array.isArray(sec.articles)) {
      const idx = sec.articles.findIndex(a => {
        const id = typeof a === 'string' ? a : a.documentId
        return id === art.documentId
      })
      if (idx >= 0) {
        const newArts = [...sec.articles]
        newArts.splice(idx, 1)
        const artIds = newArts.map(a => typeof a === 'string' ? a : a.documentId)
        try {
          await cmUpdate(props.token, HS_UID, sec.documentId, { articles: { set: artIds.map(id => ({ documentId: id })) } })
          sec.articles = newArts
          showNotice('Article removed from homepage')
        } catch (e) {
          showNotice(parseApiError(e), true)
        }
        break
      }
    }
  }
}

async function resetStyleDefaults() {
  if (selectedStyleIndex.value < 0) return
  const sec = sections.value[selectedStyleIndex.value]
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, {
      titleAlignment: 'left',
      titleColor: '#111827',
      topSpacing: 'large',
      bottomSpacing: 'large',
      divider: false,
      dividerStyle: 'solid',
    })
    sec.titleAlignment = 'left'
    sec.titleColor = '#111827'
    sec.topSpacing = 'large'
    sec.bottomSpacing = 'large'
    sec.divider = false
    sec.dividerStyle = 'solid'
    showNotice('Style reset to defaults')
  } catch (e) {
    showNotice(parseApiError(e), true)
  }
}

const spacingOptions = ['None', 'Small', 'Medium', 'Large']

function getTitleSizeLabel(sec) {
  const hl = sec.headingLevel
  if (hl === 'section-header') return 'Large (H2)'
  if (hl === 'sub-heading') return 'Medium (H3)'
  if (hl === 'small-heading') return 'Small (H4)'
  return 'Medium (H3)'
}

function getStyleTitleSize() {
  if (selectedStyleIndex.value < 0) return 'medium'
  const hl = sections.value[selectedStyleIndex.value].headingLevel
  if (hl === 'section-header') return 'large'
  if (hl === 'sub-heading') return 'medium'
  if (hl === 'small-heading') return 'small'
  return 'medium'
}

function getStyleAlignment() {
  if (selectedStyleIndex.value < 0) return 'left'
  return sections.value[selectedStyleIndex.value].titleAlignment || 'left'
}

function getStyleTitleColor() {
  if (selectedStyleIndex.value < 0) return '#111827'
  return sections.value[selectedStyleIndex.value].titleColor || '#111827'
}

function capitalizeFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Large' }

function getStyleTopSpacing() {
  if (selectedStyleIndex.value < 0) return 'Large'
  return capitalizeFirst(sections.value[selectedStyleIndex.value].topSpacing || 'large')
}

function getStyleBottomSpacing() {
  if (selectedStyleIndex.value < 0) return 'Large'
  return capitalizeFirst(sections.value[selectedStyleIndex.value].bottomSpacing || 'large')
}

function getStyleDivider() {
  if (selectedStyleIndex.value < 0) return false
  return !!sections.value[selectedStyleIndex.value].divider
}

function getStyleDividerStyle() {
  if (selectedStyleIndex.value < 0) return 'solid'
  return sections.value[selectedStyleIndex.value].dividerStyle || 'solid'
}

function getStyleDividerStyleLabel() {
  const s = getStyleDividerStyle()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Article Order
function toggleOrderSection(si) {
  const newSet = new Set(expandedOrderSections.value)
  if (newSet.has(si)) newSet.delete(si)
  else newSet.add(si)
  expandedOrderSections.value = newSet
  selectedOrderSection.value = si
}

function resetArticleOrder() {
  showNotice('Article order reset')
}

// Section drag-and-drop
let dragSectionIndex = -1

function onSectionDragStart(e, si) {
  dragSectionIndex = si
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', 'section')
}

function onSectionDragOver(e, si) {
  e.dataTransfer.dropEffect = 'move'
}

function onSectionDrop(e, si) {
  if (dragSectionIndex < 0 || dragSectionIndex === si) return
  const arr = [...sections.value]
  const [moved] = arr.splice(dragSectionIndex, 1)
  arr.splice(si, 0, moved)
  sections.value = arr
  // Persist new sort orders
  arr.forEach((sec, idx) => {
    cmUpdate(props.token, HS_UID, sec.documentId, { sortOrder: idx }).catch(() => {})
    sec.sortOrder = idx
  })
  dragSectionIndex = -1
  showNotice('Section order updated')
}

// Article drag-and-drop (within same section)
let dragArticleInfo = { sectionIdx: -1, articleIdx: -1 }

function onArticleDragStart(e, si, ai) {
  dragArticleInfo = { sectionIdx: si, articleIdx: ai }
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', 'article')
}

function onArticleDragOver(e, si, ai) {
  e.dataTransfer.dropEffect = 'move'
}

function onArticleDrop(e, si, ai) {
  const { sectionIdx, articleIdx } = dragArticleInfo
  if (sectionIdx < 0 || (sectionIdx === si && articleIdx === ai)) return
  // Only reorder within same section for now
  if (sectionIdx !== si) return
  const sec = sections.value[si]
  if (!sec.articles) return
  const arts = [...sec.articles]
  const [moved] = arts.splice(articleIdx, 1)
  arts.splice(ai, 0, moved)
  sec.articles = arts
  // Persist
  const artIds = arts.map(a => typeof a === 'string' ? a : a.documentId)
  cmUpdate(props.token, HS_UID, sec.documentId, { articles: { set: artIds.map(id => ({ documentId: id })) } })
    .then(() => showNotice('Article order updated'))
    .catch(e => showNotice(parseApiError(e), true))
  dragArticleInfo = { sectionIdx: -1, articleIdx: -1 }
}
</script>

<style scoped>
/* ======== 根容器 ======== */
.csm {
  min-height: 100%;
  padding: 32px 48px;
  box-sizing: border-box;
}

/* ======== 骨架屏 ======== */
.skeleton-container {
  max-height: 100vh;
  overflow: hidden;
}

.skeleton {
  background: linear-gradient(90deg, #F3F4F6 25%, #E5E7EB 50%, #F3F4F6 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s ease-in-out infinite;
  border-radius: 8px;
}

.skeleton--page-title { border-radius: 8px; }
.skeleton--subtitle { border-radius: 6px; }

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ======== 缓冲进度条 ======== */
.loading-progress {
  position: fixed;
  top: 0;
  left: 80px;
  z-index: 100;
  width: calc(100% - 80px);
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #635bff);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, #E5E7EB);
  transition: opacity 400ms ease-out;
}

.loading-progress--fading { opacity: 0; }

@media (max-width: 840px) {
  .loading-progress { left: 0; width: 100%; }
}

/* ======== 页面标题 ======== */
.csm-header {
  margin-bottom: 24px;
}

.csm-header__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #111827;
  margin: 0 0 4px;
}

.csm-header__subtitle {
  font-size: 14px;
  color: #64748B;
  margin: 0;
}

/* ======== Tab 导航 ======== */
.csm-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid #E5E7EB;
  margin-bottom: 24px;
}

.csm-tab {
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 400;
  color: #64748B;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition: color 120ms, border-color 120ms;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  white-space: nowrap;
}

.csm-tab:hover { color: #1E293B; }

.csm-tab--active {
  color: #635bff;
  font-weight: 500;
  border-bottom-color: #635bff;
}

/* ======== 双面板布局 ======== */
.csm-body {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.csm-main {
  flex: 7 1 0%;
  min-width: 0;
}

/* ======== 卡片 ======== */
.csm-card {
  background: #ffffff;
  border: 1px solid #F1F5F9;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.csm-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
  gap: 16px;
  flex-wrap: wrap;
}

.csm-card__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #1E293B;
  margin: 0 0 4px;
}

.csm-card__desc {
  font-size: 14px;
  color: #64748B;
  margin: 0;
}

/* ======== 按钮 ======== */
.csm-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background 120ms, border-color 120ms;
  white-space: nowrap;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
}

.csm-btn .material-symbols-rounded { font-size: 16px; }

.csm-btn--primary {
  background: #635bff;
  color: #ffffff;
  border-color: #635bff;
}

.csm-btn--primary:hover { background: #5249e0; }

.csm-btn--outlined {
  background: #ffffff;
  color: #334155;
  border-color: #E2E8F0;
}

.csm-btn--outlined:hover { background: #F9FAFB; }

.csm-btn--danger {
  background: #DC2626;
  color: #ffffff;
  border-color: #DC2626;
}

.csm-btn--danger:hover { background: #B91C1C; }

.csm-btn--sm {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}

.csm-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* ======== 图标按钮 ======== */
.csm-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: #64748B;
  transition: background 120ms;
  padding: 0;
  flex-shrink: 0;
}

.csm-icon-btn:hover { background: #F0F0F5; }
.csm-icon-btn .material-symbols-rounded { font-size: 20px; }

/* ======== Toggle 开关 ======== */
.csm-toggle {
  position: relative;
  width: 40px;
  height: 20px;
  border-radius: 10px;
  background: #D0D5DD;
  border: none;
  padding: 2px;
  cursor: pointer;
  transition: background 200ms;
  box-sizing: border-box;
  flex-shrink: 0;
}

.csm-toggle--on { background: #635bff; }

.csm-toggle__handle {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 200ms;
  box-shadow: 0 1px 3px rgba(0,0,0,0.15);
}

.csm-toggle--on .csm-toggle__handle { transform: translateX(20px); }

/* ======== Section 行 ======== */
.csm-section-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.csm-section-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  min-height: 64px;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: background 120ms;
  background: #ffffff;
}

.csm-section-row--selected {
  background: #F5F4FF;
  border-color: #D9D7FF;
}

.csm-section-row__drag {
  font-size: 20px;
  color: #94A3B8;
  cursor: grab;
  flex-shrink: 0;
}

.csm-section-row__icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #ECEBFF;
  color: #635bff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}

.csm-section-row__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.csm-section-row__top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.csm-section-row__name {
  font-size: 14px;
  font-weight: 500;
  color: #1E293B;
}

.csm-section-row__badge {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 4px;
  white-space: nowrap;
}

.csm-section-row__badge--section-header {
  background: #ECEBFF;
  color: #635bff;
}

.csm-section-row__badge--sub-heading {
  background: #F1F5F9;
  color: #334155;
}

.csm-section-row__desc {
  font-size: 12px;
  color: #64748B;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.csm-section-row__controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.csm-section-row__vis-label {
  font-size: 12px;
  color: #64748B;
}

/* ======== Add Section CTA ======== */
.csm-add-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 48px;
  border: 1px dashed #c4b5fd;
  border-radius: 8px;
  background: transparent;
  color: #635bff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 120ms;
  margin-top: 8px;
}

.csm-add-cta:hover { background: #F5F4FF; }
.csm-add-cta .material-symbols-rounded { font-size: 16px; }

.csm-add-cta--dashed {
  height: 56px;
  background: #FAFBFF;
}

/* ======== 空状态 ======== */
.csm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: #64748B;
  gap: 8px;
}

.csm-empty .material-symbols-rounded { font-size: 48px; opacity: 0.3; }
.csm-empty p { font-size: 14px; margin: 0; }

/* ======== 表单 ======== */
.csm-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 24px;
}

.csm-field-group {
  display: flex;
  flex-direction: column;
}

.csm-field-label {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
  margin-bottom: 6px;
}

.csm-field-hint {
  font-size: 12px;
  color: #64748B;
  margin-top: 6px;
}

.csm-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  font-size: 14px;
  color: #1E293B;
  background: #ffffff;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
  font-family: inherit;
}

.csm-input:focus {
  border-color: #635bff;
  box-shadow: 0 0 0 3px rgba(99,91,255,0.1);
}

.csm-input--small { max-width: 120px; }
.csm-input--tiny { width: 40px; height: 32px; padding: 0 4px; text-align: center; font-size: 14px; }

.csm-textarea {
  width: 100%;
  padding: 10px 12px;
  font-size: 14px;
  color: #1E293B;
  background: #ffffff;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  outline: none;
  transition: border-color 120ms;
  box-sizing: border-box;
  resize: vertical;
  font-family: inherit;
}

.csm-textarea:focus {
  border-color: #635bff;
  box-shadow: 0 0 0 3px rgba(99,91,255,0.1);
}

.csm-toggle-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.csm-toggle-label {
  font-size: 14px;
  color: #334155;
}

.csm-switch-field {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  cursor: pointer;
}

.csm-switch-field span {
  font-size: 14px;
  color: #334155;
}

.csm-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* ======== Alignment group ======== */
.csm-align-group {
  display: flex;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  overflow: hidden;
}

.csm-align-btn {
  width: 40px;
  height: 36px;
  border: none;
  background: #ffffff;
  cursor: pointer;
  color: #64748B;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 120ms, color 120ms;
}

.csm-align-btn:not(:last-child) { border-right: 1px solid #E2E8F0; }

.csm-align-btn:hover { background: #F9FAFB; }

.csm-align-btn--active {
  background: #ECEBFF;
  color: #635bff;
}

.csm-align-btn .material-symbols-rounded { font-size: 18px; }

/* ======== Color input ======== */
.csm-color-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.csm-color-swatch {
  width: 40px;
  height: 40px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  padding: 2px;
  cursor: pointer;
  background: none;
}

.csm-color-swatch::-webkit-color-swatch-wrapper { padding: 0; }
.csm-color-swatch::-webkit-color-swatch { border: none; border-radius: 6px; }

.csm-input--hex {
  max-width: 120px;
  font-family: 'Courier New', monospace;
  font-size: 13px;
}

/* ======== Select icon indicator ======== */
.csm-select__icon-indicator {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #ECEBFF;
  color: #635bff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  margin-right: 8px;
  flex-shrink: 0;
}

/* ======== Divider preview ======== */
.csm-divider-preview {
  display: inline-block;
  width: 24px;
  border-top-width: 2px;
  border-top-color: #94A3B8;
  margin-right: 8px;
  flex-shrink: 0;
}

/* ======== Select ======== */
.csm-select-wrapper { position: relative; }

.csm-select {
  width: 100%;
  height: 40px;
  padding: 0 36px 0 12px;
  font-size: 14px;
  color: #1E293B;
  background: #ffffff;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 120ms, box-shadow 120ms;
  outline: none;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  text-align: left;
  position: relative;
}

.csm-select:focus, .csm-select--open {
  border-color: #635bff;
  box-shadow: 0 0 0 3px rgba(99,91,255,0.1);
}

.csm-select__placeholder { color: #94A3B8; }

.csm-select__arrow {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 20px;
  color: #64748B;
  transition: transform 200ms;
  pointer-events: none;
}

.csm-select--open .csm-select__arrow { transform: translateY(-50%) rotate(180deg); }

.csm-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 100;
  background: #ffffff;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.12);
  padding: 4px;
  max-height: 240px;
  overflow-y: auto;
}

.csm-dropdown__item {
  display: block;
  width: 100%;
  padding: 8px 12px;
  font-size: 14px;
  font-weight: 400;
  color: #334155;
  background: none;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
  transition: background 120ms;
}

.csm-dropdown__item:hover { background: #F9FAFB; }

.csm-dropdown__item--active {
  background: #ECEBFF;
  color: #635bff;
  font-weight: 500;
}

/* ======== Section Styles split layout ======== */
.csm-body-split {
  display: flex;
  gap: 24px;
}

.csm-style-list {
  flex: 0 0 32%;
  min-width: 0;
}

.csm-style-list__header { margin-bottom: 16px; }

.csm-style-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.csm-style-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  height: 64px;
  border: 1px solid #F1F5F9;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms, border-color 120ms;
  background: #ffffff;
}

.csm-style-item--active {
  background: #F5F4FF;
  border-color: #D9D7FF;
}

.csm-style-item__drag { font-size: 16px; color: #94A3B8; cursor: grab; }
.csm-style-item__icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #ECEBFF;
  color: #635bff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}

.csm-style-item__name { font-size: 14px; font-weight: 500; color: #1E293B; display: block; }
.csm-style-item__subtitle { font-size: 12px; color: #64748B; display: block; }

.csm-style-item__chevron {
  margin-left: auto;
  font-size: 16px;
  color: #94A3B8;
}

.csm-style-form {
  flex: 1 1 0%;
  background: #ffffff;
  border: 1px solid #F1F5F9;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

/* ======== Article Order ======== */
.csm-order-section {
  margin-bottom: 8px;
}

.csm-order-section__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  min-height: 48px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms, border-color 120ms;
  background: #ffffff;
  border: 1px solid #F1F5F9;
  border-left: 2px solid transparent;
}

.csm-order-section__header--selected {
  border-left-color: #635bff;
  background: #F5F4FF;
}

.csm-order-section__drag { font-size: 16px; color: #94A3B8; cursor: grab; }
.csm-order-section__icon {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #ECEBFF;
  color: #635bff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.csm-order-section__name { font-size: 14px; font-weight: 500; color: #1E293B; }

.csm-order-section__chevron {
  margin-left: auto;
  font-size: 16px;
  color: #94A3B8;
  transition: transform 200ms;
}

.csm-order-section__chevron--open { transform: rotate(90deg); }

.csm-order-articles {
  padding-left: 24px;
  margin-top: 8px;
}

.csm-order-article {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: #ffffff;
  border: 1px solid #F1F5F9;
  transition: background 120ms;
}

.csm-order-article__drag { font-size: 16px; color: #94A3B8; cursor: grab; }

.csm-order-article__num {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #F1F5F9;
  color: #64748B;
  font-size: 12px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.csm-order-article__thumb {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #ECEBFF;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-order-article__thumb .material-symbols-rounded {
  font-size: 16px;
  color: #a5b4fc;
  opacity: 0.6;
}

.csm-order-article__info { flex: 1; min-width: 0; }
.csm-order-article__title { font-size: 14px; font-weight: 500; color: #1E293B; display: block; }
.csm-order-article__date { font-size: 12px; color: #64748B; display: block; }

.csm-order-article__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #64748B;
  flex-shrink: 0;
}

/* ======== Card Layout: 搜索栏 ======== */
.csm-search-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.csm-search-bar__left {
  display: flex;
  gap: 12px;
  align-items: center;
}

.csm-search-input-wrap {
  position: relative;
  width: 280px;
}

.csm-search-input-wrap .material-symbols-rounded {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 16px;
  color: #94A3B8;
  pointer-events: none;
}

.csm-search-input {
  width: 100%;
  height: 40px;
  padding: 0 12px 0 40px;
  font-size: 14px;
  color: #1E293B;
  background: #ffffff;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  outline: none;
  transition: border-color 120ms;
  box-sizing: border-box;
}

.csm-search-input:focus {
  border-color: #635bff;
  box-shadow: 0 0 0 3px rgba(99,91,255,0.1);
}

/* ======== Card Layout: 表格 ======== */
.csm-table-wrap { overflow-x: auto; }

.csm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.csm-table th {
  text-align: left;
  font-size: 13px;
  font-weight: 500;
  color: #64748B;
  padding: 8px 12px;
  border-bottom: 1px solid #F1F5F9;
  white-space: nowrap;
}

.csm-table td {
  padding: 12px;
  border-bottom: 1px solid #F1F5F9;
  vertical-align: middle;
}

.csm-table-article {
  display: flex;
  align-items: center;
  gap: 8px;
}

.csm-table-article__drag { font-size: 16px; color: #94A3B8; cursor: grab; }
.csm-table-article__thumb {
  width: 48px;
  height: 48px;
  border-radius: 4px;
  background: #ECEBFF;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-table-article__thumb .material-symbols-rounded {
  font-size: 20px;
  color: #a5b4fc;
  opacity: 0.6;
}

.csm-table-article__title { font-size: 14px; font-weight: 500; color: #1E293B; display: block; }
.csm-table-article__date { font-size: 12px; color: #64748B; display: block; }

.csm-table-pill {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 4px;
  white-space: nowrap;
}

.csm-table-pill--section {
  background: #ECEBFF;
  color: #635bff;
}

.csm-table-pill--featured {
  background: #ECEBFF;
  color: #635bff;
}

.csm-table-pill--projects {
  background: #DBEAFE;
  color: #2563EB;
}

.csm-table-pill--posts {
  background: #DCFCE7;
  color: #16A34A;
}

.csm-table-size {
  font-size: 12px;
  color: #64748B;
  background: #F5F5F8;
  padding: 4px 12px;
  border-radius: 4px;
}

.csm-table-footer {
  padding: 12px 0;
  font-size: 13px;
  color: #64748B;
}

/* ======== Card Layout: inline select ======== */
.csm-select-wrapper--inline { display: inline-block; }

.csm-select--sm {
  height: 32px;
  padding: 0 28px 0 8px;
  font-size: 13px;
  gap: 4px;
  min-width: 120px;
}

.csm-select--sm .csm-select__arrow {
  right: 6px;
  font-size: 16px;
}

/* ======== Card Layout: actions dropdown ======== */
.csm-actions-menu-wrap {
  position: relative;
}

.csm-dropdown--right {
  right: 0;
  left: auto;
  min-width: 180px;
}

.csm-dropdown__item--danger {
  color: #DC2626;
}

.csm-dropdown__item--danger:hover {
  background: #FEF2F2;
}

/* ======== 右侧预览面板 ======== */
.csm-preview {
  flex: 3 1 0%;
  min-width: 0;
  background: #ffffff;
  border: 1px solid #F1F5F9;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  position: sticky;
  top: 24px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
}

.csm-preview__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;
}

.csm-preview__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #1E293B;
  margin: 0 0 4px;
}

.csm-preview__desc {
  font-size: 14px;
  color: #64748B;
  margin: 0;
}

.csm-view-toggle {
  display: flex;
  gap: 4px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  padding: 4px;
}

.csm-view-toggle__btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  color: #64748B;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 120ms, color 120ms;
}

.csm-view-toggle__btn .material-symbols-rounded { font-size: 16px; }

.csm-view-toggle__btn--active {
  background: #ECEBFF;
  color: #635bff;
}

.csm-preview__content {
  /* wrapper only — layout handled by .csm-preview__layout */
}

.csm-preview__section {
  padding: 16px 0;
}

.csm-preview__section-title {
  font-size: 16px;
  font-weight: 600;
  color: #1E293B;
  margin: 0 0 12px;
}

.csm-preview__placeholder {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 24px;
  border: 1px dashed #E2E8F0;
  border-radius: 8px;
  color: #94A3B8;
  font-size: 13px;
}

.csm-preview__placeholder .material-symbols-rounded { font-size: 20px; }

.csm-preview__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #F1F5F9;
  font-size: 12px;
  color: #64748B;
}

.csm-preview__footer .material-symbols-rounded { font-size: 16px; flex-shrink: 0; }

/* ======== Preview mobile mode ======== */
.csm-preview--mobile .csm-preview__content {
  max-width: 375px;
  margin: 0 auto;
}

.csm-preview--mobile .csm-preview__layout {
  flex-direction: column;
}

.csm-preview--mobile .csm-preview__sidebar {
  flex: none;
  border-left: none;
  border-top: 1px solid #F1F5F9;
  padding-left: 0;
  padding-top: 16px;
}

.csm-preview--mobile .csm-featured-card {
  flex-direction: column;
}

.csm-preview--mobile .csm-featured-card__thumb {
  flex: none;
  width: 100%;
  min-height: 0;
  aspect-ratio: 16 / 9;
}

.csm-preview--mobile .csm-grid-cards {
  grid-template-columns: 1fr !important;
}

/* ======== 预览布局 ======== */
.csm-preview__layout {
  display: flex;
  gap: 20px;
}

.csm-preview__main {
  flex: 1;
  min-width: 0;
}

.csm-preview__sidebar {
  flex: 0 0 140px;
  padding-left: 16px;
  border-left: 1px solid #F1F5F9;
}

.csm-preview__sidebar-label {
  font-size: 11px;
  font-weight: 500;
  color: #94A3B8;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  display: block;
  margin-bottom: 12px;
}

.csm-preview__sidebar-title {
  font-size: 13px;
  font-weight: 600;
  color: #1E293B;
  display: block;
  margin-bottom: 8px;
}

.csm-preview__sidebar-item {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}

.csm-preview__sidebar-link {
  font-size: 13px;
  color: #64748B;
}

.csm-preview__sidebar-tag {
  font-size: 10px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 10px;
  background: #ECEBFF;
  color: #635bff;
}

/* ======== Featured 大卡片（横向） ======== */
.csm-featured-card {
  display: flex;
  border-radius: 8px;
  overflow: hidden;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  border: 1px solid #F1F5F9;
}

.csm-featured-card__thumb {
  flex: 0 0 40%;
  min-height: 120px;
  background: linear-gradient(135deg, #ECEBFF 0%, #DDD9FE 50%, #ECEBFF 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-featured-card__thumb .material-symbols-rounded {
  font-size: 36px;
  color: #a5b4fc;
  opacity: 0.6;
}

.csm-featured-card__body {
  flex: 1;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

/* ======== Grid 卡片（纵向） ======== */
.csm-grid-cards {
  display: grid;
  gap: 12px;
}

.csm-grid-card {
  border-radius: 8px;
  overflow: hidden;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  border: 1px solid #F1F5F9;
}

.csm-grid-card__thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: linear-gradient(135deg, #ECEBFF 0%, #DDD9FE 50%, #ECEBFF 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-grid-card__thumb .material-symbols-rounded {
  font-size: 28px;
  color: #a5b4fc;
  opacity: 0.6;
}

.csm-grid-card__body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

/* ======== 预览卡片共用文字 ======== */
.csm-preview-card__date {
  font-size: 12px;
  color: #94A3B8;
  display: block;
}

.csm-preview-card__title {
  font-size: 14px;
  font-weight: 600;
  color: #1E293B;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.csm-preview-card__desc {
  font-size: 12px;
  color: #94A3B8;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 2px;
}

/* ======== 对话框 ======== */
.csm-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(52,64,84,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-dialog {
  background: #ffffff;
  border-radius: 12px;
  padding: 24px;
  min-width: 440px;
  max-width: 560px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.15);
}

.csm-dialog__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #1E293B;
  margin: 0 0 20px;
}

.csm-dialog-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.csm-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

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
  box-shadow: 0 4px 16px rgba(0,0,0,0.1);
  animation: noticeSlideIn 300ms cubic-bezier(0.2,0,0,1);
}

.operation-notice--error { background: #FEF2F2; }
.operation-notice__icon { font-size: 18px; color: #065F46; }
.operation-notice--error .operation-notice__icon { color: #DC2626; }
.operation-notice__text { font-size: 13px; color: #344054; }
.operation-notice--error .operation-notice__text { color: #991B1B; }

/* ======== 动画 ======== */
.content-fadein { animation: admin-fadein 200ms linear 200ms both; }

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}

.csm-dropdown-enter-active { transition: opacity 150ms cubic-bezier(0.2,0,0,1), transform 150ms cubic-bezier(0.2,0,0,1); }
.csm-dropdown-leave-active { transition: opacity 100ms cubic-bezier(0.2,0,0,1), transform 100ms cubic-bezier(0.2,0,0,1); }
.csm-dropdown-enter-from { opacity: 0; transform: translateY(-4px); }
.csm-dropdown-leave-to { opacity: 0; transform: translateY(-4px); }

/* ======== 响应式 ======== */
@media (max-width: 1294px) {
  .csm { padding: 24px 32px; }
}

@media (max-width: 1024px) {
  .csm { padding: 20px 24px; }
  .csm-body { flex-direction: column; }
  .csm-preview { position: static; max-height: none; }
  .csm-form-grid { grid-template-columns: 1fr; }
  .csm-body-split { flex-direction: column; }
  .csm-style-list { flex: none; }
  .csm-preview__layout { flex-direction: column; }
  .csm-preview__sidebar { flex: none; border-left: none; border-top: 1px solid #F1F5F9; padding-left: 0; padding-top: 16px; }
  .csm-grid-cards { grid-template-columns: repeat(2, 1fr) !important; }
}

@media (max-width: 768px) {
  .csm { padding: 16px; }
  .csm-header__title { font-size: 20px; }
  .csm-card { padding: 16px; }
  .csm-table { font-size: 13px; }
  .csm-section-row__desc { display: none; }
  .csm-search-input-wrap { width: 200px; }
}

/* ======== 暗色主题 ======== */
:global([data-theme="dark"] .csm) { background: #0F172A; }

:global([data-theme="dark"] .skeleton) {
  background: linear-gradient(90deg, #1E293B 25%, #334155 50%, #1E293B 75%);
  background-size: 200% 100%;
}

:global([data-theme="dark"] .csm-header__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-header__subtitle) { color: #94A3B8; }

:global([data-theme="dark"] .csm-tabs) { border-bottom-color: #334155; }
:global([data-theme="dark"] .csm-tab) { color: #94A3B8; }
:global([data-theme="dark"] .csm-tab--active) { color: #818cf8; border-bottom-color: #818cf8; }

:global([data-theme="dark"] .csm-card) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-card__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-card__desc) { color: #94A3B8; }

:global([data-theme="dark"] .csm-section-row) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-section-row--selected) { background: #312e81; border-color: #4338ca; }
:global([data-theme="dark"] .csm-section-row__name) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-section-row__desc) { color: #94A3B8; }
:global([data-theme="dark"] .csm-section-row__badge--section-header) { background: #312e81; color: #a5b4fc; }
:global([data-theme="dark"] .csm-section-row__badge--sub-heading) { background: #334155; color: #94A3B8; }
:global([data-theme="dark"] .csm-section-row__icon) { background: #312e81; color: #a5b4fc; }
:global([data-theme="dark"] .csm-section-row__vis-label) { color: #94A3B8; }

:global([data-theme="dark"] .csm-style-item) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-style-item--active) { background: #312e81; border-color: #4338ca; }
:global([data-theme="dark"] .csm-style-item__name) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-style-item__icon) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-style-form) { background: #1E293B; border-color: #334155; }

:global([data-theme="dark"] .csm-order-section__header) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-order-article) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-order-section__name) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-order-article__title) { color: #F1F5F9; }

:global([data-theme="dark"] .csm-input),
:global([data-theme="dark"] .csm-search-input),
:global([data-theme="dark"] .csm-textarea) { background: #1E293B; border-color: #334155; color: #F1F5F9; }
:global([data-theme="dark"] .csm-input:focus),
:global([data-theme="dark"] .csm-search-input:focus),
:global([data-theme="dark"] .csm-textarea:focus) { border-color: #818cf8; box-shadow: 0 0 0 3px rgba(129,140,248,0.2); }

:global([data-theme="dark"] .csm-select) { background: #1E293B; border-color: #334155; color: #F1F5F9; }
:global([data-theme="dark"] .csm-select:focus),
:global([data-theme="dark"] .csm-select--open) { border-color: #818cf8; box-shadow: 0 0 0 3px rgba(129,140,248,0.2); }
:global([data-theme="dark"] .csm-select__placeholder) { color: #475569; }

:global([data-theme="dark"] .csm-dropdown) { background: #1E293B; border-color: #334155; box-shadow: 0 8px 24px rgba(0,0,0,0.4); }
:global([data-theme="dark"] .csm-dropdown__item) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-dropdown__item:hover) { background: #334155; }
:global([data-theme="dark"] .csm-dropdown__item--active) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-btn--primary) { background: #635bff; border-color: #635bff; }
:global([data-theme="dark"] .csm-btn--outlined) { background: #1E293B; color: #F1F5F9; border-color: #334155; }
:global([data-theme="dark"] .csm-btn--outlined:hover) { background: #334155; }
:global([data-theme="dark"] .csm-icon-btn) { color: #94A3B8; }
:global([data-theme="dark"] .csm-icon-btn:hover) { background: #334155; }

:global([data-theme="dark"] .csm-toggle) { background: #475569; }
:global([data-theme="dark"] .csm-toggle--on) { background: #635bff; }

:global([data-theme="dark"] .csm-add-cta) { border-color: #4338ca; color: #a5b4fc; }
:global([data-theme="dark"] .csm-add-cta:hover) { background: #312e81; }

:global([data-theme="dark"] .csm-preview) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-preview__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-preview__desc) { color: #94A3B8; }
:global([data-theme="dark"] .csm-preview__section-title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-preview__placeholder) { border-color: #334155; color: #475569; }
:global([data-theme="dark"] .csm-preview__footer) { border-top-color: #334155; color: #94A3B8; }

:global([data-theme="dark"] .csm-view-toggle) { border-color: #334155; }
:global([data-theme="dark"] .csm-view-toggle__btn) { color: #94A3B8; }
:global([data-theme="dark"] .csm-view-toggle__btn--active) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-dialog-overlay) { background: rgba(0,0,0,0.5); }
:global([data-theme="dark"] .csm-dialog) { background: #1E293B; border: 1px solid #334155; }
:global([data-theme="dark"] .csm-dialog__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-field-label) { color: #CBD5E1; }
:global([data-theme="dark"] .csm-field-hint) { color: #64748B; }

:global([data-theme="dark"] .csm-table th) { color: #94A3B8; border-bottom-color: #334155; }
:global([data-theme="dark"] .csm-table td) { border-bottom-color: #334155; }
:global([data-theme="dark"] .csm-table-article__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-table-article__thumb) { background: #312e81; }
:global([data-theme="dark"] .csm-table-pill--section) { background: #312e81; color: #a5b4fc; }
:global([data-theme="dark"] .csm-table-size) { background: #334155; color: #94A3B8; }
:global([data-theme="dark"] .csm-table-footer) { color: #94A3B8; }

:global([data-theme="dark"] .csm-order-article__thumb) { background: #312e81; }
:global([data-theme="dark"] .csm-order-section__icon) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .operation-notice) { background: #064E3B; }
:global([data-theme="dark"] .operation-notice--error) { background: #450A0A; }

/* 暗色 — 预览面板新元素 */
:global([data-theme="dark"] .csm-preview__layout) {  }
:global([data-theme="dark"] .csm-preview__sidebar) { border-left-color: #334155; }
:global([data-theme="dark"] .csm-preview__sidebar-title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-preview__sidebar-link) { color: #94A3B8; }
:global([data-theme="dark"] .csm-preview__sidebar-tag) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-featured-card) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-featured-card__thumb) { background: linear-gradient(135deg, #312e81 0%, #3730a3 50%, #312e81 100%); }
:global([data-theme="dark"] .csm-featured-card__thumb .material-symbols-rounded) { color: #6366f1; }

:global([data-theme="dark"] .csm-grid-card) { background: #1E293B; border-color: #334155; }
:global([data-theme="dark"] .csm-grid-card__thumb) { background: linear-gradient(135deg, #312e81 0%, #3730a3 50%, #312e81 100%); }
:global([data-theme="dark"] .csm-grid-card__thumb .material-symbols-rounded) { color: #6366f1; }

:global([data-theme="dark"] .csm-preview-card__title) { color: #F1F5F9; }
:global([data-theme="dark"] .csm-preview-card__date) { color: #64748B; }
:global([data-theme="dark"] .csm-preview-card__desc) { color: #94A3B8; }

/* 暗色 — 响应式覆盖 */
@media (max-width: 1024px) {
  :global([data-theme="dark"] .csm-preview__sidebar) { border-left-color: #334155; }
}

/* 暗色 — Section Styles 新控件 */
:global([data-theme="dark"] .csm-align-group) { border-color: #334155; }
:global([data-theme="dark"] .csm-align-btn) { background: #1E293B; color: #94A3B8; }
:global([data-theme="dark"] .csm-align-btn:not(:last-child)) { border-right-color: #334155; }
:global([data-theme="dark"] .csm-align-btn--active) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-color-swatch) { border-color: #334155; background: #1E293B; }

:global([data-theme="dark"] .csm-select__icon-indicator) { background: #312e81; color: #a5b4fc; }

:global([data-theme="dark"] .csm-divider-preview) { border-top-color: #94A3B8; }

:global([data-theme="dark"] .csm-select--sm) { background: #1E293B; border-color: #334155; color: #F1F5F9; }

/* 暗色 — Article Order 选中状态 */
:global([data-theme="dark"] .csm-order-section__header--selected) { background: #312e81; border-left-color: #818cf8; border-color: #334155; }

/* 暗色 — Section pill 颜色 */
:global([data-theme="dark"] .csm-table-pill--featured) { background: #312e81; color: #a5b4fc; }
:global([data-theme="dark"] .csm-table-pill--projects) { background: #1e3a5f; color: #60a5fa; }
:global([data-theme="dark"] .csm-table-pill--posts) { background: #14532d; color: #4ade80; }

/* 暗色 — Actions menu */
:global([data-theme="dark"] .csm-dropdown__item--danger) { color: #f87171; }
:global([data-theme="dark"] .csm-dropdown__item--danger:hover) { background: #450A0A; }

/* 暗色 — Preview mobile mode */
:global([data-theme="dark"] .csm-preview--mobile .csm-preview__sidebar) { border-top-color: #334155; }
</style>
