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
          <h1 class="csm-header__title">首页布局管理</h1>
          <p class="csm-header__subtitle">自定义首页内容区块、文章顺序与展示方式</p>
        </div>
      </div>

      <!-- Tab 导航 -->
      <div class="csm-tabs" role="tablist" aria-label="首页布局管理视图">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="csm-tab"
          :class="{ 'csm-tab--active': activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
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
                <h2 class="csm-card__title">管理首页内容结构</h2>
                <p class="csm-card__desc">配置首页区块及其显示设置。</p>
              </div>
              <button type="button" class="csm-btn csm-btn--primary" :disabled="saving" @click="onCreateSection">
                <span class="material-symbols-rounded">add</span>
                添加区块
              </button>
            </div>

            <!-- Section 行列表 -->
            <div v-if="sections.length" class="csm-section-list">
              <div
                v-for="(sec, i) in sections"
                :key="sec.documentId"
                class="csm-section-row"
                :class="{ 'csm-section-row--selected': selectedSectionIndex === i }"
                role="button"
                tabindex="0"
                :aria-pressed="selectedSectionIndex === i"
                @click="selectedSectionIndex = i"
                @keydown.enter="selectedSectionIndex = i"
                @keydown.space.prevent="selectedSectionIndex = i"
              >
                <span class="material-symbols-rounded csm-section-row__drag">drag_indicator</span>
                <span class="csm-section-row__icon">{{ i + 1 }}</span>
                <div class="csm-section-row__info">
                  <div class="csm-section-row__top">
                    <span class="csm-section-row__name">{{ sec.title || '（未命名）' }}</span>
                    <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                      {{ sec.headingLevel === 'section-header' ? '主标题' : '子标题' }}
                    </span>
                    <span v-if="sec.noJumplink" class="csm-section-row__badge csm-section-row__badge--nojumplink">无跳转链接</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 空状态 -->
            <div v-else class="csm-empty">
              <span class="material-symbols-rounded">dashboard</span>
              <p>暂无内容区块</p>
            </div>

            <!-- Add Section CTA -->
            <button type="button" class="csm-add-cta" :disabled="saving" @click="onCreateSection">
              <span class="material-symbols-rounded">add</span>
              添加区块
            </button>
          </div>

          <!-- Section Settings -->
          <div v-if="selectedSectionIndex >= 0 && sections[selectedSectionIndex]" class="csm-card" style="margin-top:16px;">
            <div class="csm-card__header" style="margin-bottom:16px;">
              <h3 class="csm-card__title">区块设置</h3>
              <button type="button" class="csm-btn csm-btn--danger csm-btn--sm" :disabled="saving" @click="onRemoveSection(selectedSectionIndex)">
                <span class="material-symbols-rounded">delete</span>
                删除区块
              </button>
            </div>
            <div class="csm-form-grid">
              <div class="csm-field-group">
                <label class="csm-field-label">区块标题</label>
                <input type="text" class="csm-input" v-model="settingsForm.title" @input="settingsForm._dirty = true" />
                <span class="csm-field-hint">该标题将显示在首页</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">标题样式</label>
                <div class="csm-select-wrapper">
                  <button type="button" class="csm-select" :class="{ 'csm-select--open': titleStyleOpen }" @click="titleStyleOpen = !titleStyleOpen">
                    <span>{{ settingsForm.headingLevel === 'section-header' ? '主标题' : '子标题' }}</span>
                    <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                  </button>
                  <Transition name="csm-dropdown">
                    <div v-if="titleStyleOpen" class="csm-dropdown">
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': settingsForm.headingLevel === 'section-header' }" @click="settingsForm.headingLevel = 'section-header'; settingsForm._dirty = true; titleStyleOpen = false">主标题</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': settingsForm.headingLevel === 'sub-heading' }" @click="settingsForm.headingLevel = 'sub-heading'; settingsForm._dirty = true; titleStyleOpen = false">子标题</button>
                    </div>
                  </Transition>
                </div>
                <span class="csm-field-hint">选择标题在首页的显示样式</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">排序</label>
                <input type="number" class="csm-input csm-input--small" min="0" v-model.number="settingsForm.sortOrder" @input="settingsForm._dirty = true" />
                <span class="csm-field-hint">数值越小，排序越靠前</span>
              </div>
              <div class="csm-field-group">
                <label class="csm-field-label">不生成跳转链接</label>
                <label class="csm-switch-field" style="padding:0;" @click.prevent="settingsForm.noJumplink = !settingsForm.noJumplink; settingsForm._dirty = true">
                  <button
                    type="button"
                    class="csm-toggle"
                    :class="{ 'csm-toggle--on': settingsForm.noJumplink }"
                    role="switch"
                    :aria-checked="settingsForm.noJumplink"
                    aria-label="不生成跳转链接"
                    @click.stop="settingsForm.noJumplink = !settingsForm.noJumplink; settingsForm._dirty = true"
                  ><span class="csm-toggle__handle"></span></button>
                  <span class="csm-toggle-label">{{ settingsForm.noJumplink ? '已开启' : '已关闭' }}</span>
                </label>
                <span class="csm-field-hint">开启后，此区块可作为下方内容的分组标题，且允许没有文章</span>
              </div>
              <div class="csm-field-group" style="grid-column: 1 / -1;">
                <label class="csm-field-label">置顶文章</label>
                <div class="csm-select-wrapper">
                  <button type="button" class="csm-select" :class="{ 'csm-select--open': settingsFeatureOpen }" @click="settingsFeatureOpen = !settingsFeatureOpen">
                    <span :class="{ 'csm-select__placeholder': !settingsForm.featureArticleDocId }">{{ settingsForm.featureArticleDocId ? getArticleTitle(settingsForm.featureArticleDocId) : '选择置顶文章' }}</span>
                    <span class="material-symbols-rounded csm-select__arrow">expand_more</span>
                  </button>
                  <Transition name="csm-dropdown">
                    <div v-if="settingsFeatureOpen" class="csm-dropdown">
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': !settingsForm.featureArticleDocId }" @click="settingsForm.featureArticleDocId = ''; settingsForm._dirty = true; settingsFeatureOpen = false">不设置</button>
                      <button type="button" class="csm-dropdown__item" :class="{ 'csm-dropdown__item--active': settingsForm.featureArticleDocId === art.documentId }" v-for="art in publishedArticles" :key="art.documentId" @click="settingsForm.featureArticleDocId = art.documentId; settingsForm._dirty = true; settingsFeatureOpen = false">{{ art.title || '（未命名）' }}</button>
                    </div>
                  </Transition>
                </div>
                <span class="csm-field-hint">置顶文章将突出显示在此区块顶部</span>
              </div>
            </div>
            <div class="csm-form-actions">
              <button type="button" class="csm-btn csm-btn--outlined" @click="selectedSectionIndex = -1">关闭</button>
              <button type="button" class="csm-btn csm-btn--primary" :disabled="!settingsForm._dirty || settingsSaving" @click="saveSettings">
                <span v-if="settingsSaving" class="material-symbols-rounded" style="animation:spin 1s linear infinite;">progress_activity</span>
                {{ settingsSaving ? '保存中...' : '保存更改' }}
              </button>
            </div>
          </div>
        </div>

        <!-- 右侧预览面板（占位） -->
        <div class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }">
          <div class="csm-preview__header">
            <div>
              <h2 class="csm-preview__title">首页预览</h2>
              <p class="csm-preview__desc">预览首页内容的展示效果</p>
            </div>
            <div class="csm-view-toggle">
              <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" :aria-pressed="previewMode === 'desktop'" aria-label="桌面预览" title="桌面预览" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" :aria-pressed="previewMode === 'mobile'" aria-label="手机预览" title="手机预览" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title || '（未命名）' }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title || '（未命名）' }}</span>
                        <span v-if="art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>暂无文章</span>
                  </div>
                </div>
              </div>


            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>拖拽排序会自动保存；区块标题与显示设置需手动保存。</span>
          </div>
        </div>
      </div>

      <!-- ======== Tab: Article Order ======== -->
      <div v-if="activeTab === 'order'" class="csm-body">
        <div class="csm-main">
          <div class="csm-card">
            <div class="csm-card__header">
              <div>
                <h2 class="csm-card__title">管理首页文章顺序</h2>
                <p class="csm-card__desc">拖拽文章，调整其在各区块内的显示顺序。</p>
              </div>
              <button type="button" class="csm-btn csm-btn--outlined" :disabled="saving || !sections.length" @click="resetArticleOrder">
                <span class="material-symbols-rounded">restart_alt</span>
                恢复默认排序
              </button>
            </div>

            <div v-if="sections.length">
              <div v-for="(sec, si) in sections" :key="sec.documentId" class="csm-order-section">
                <div
                  class="csm-order-section__header"
                  :class="{ 'csm-order-section__header--selected': selectedOrderSection === si }"
                  role="button"
                  tabindex="0"
                  :aria-expanded="expandedOrderSections.has(si)"
                  :draggable="!saving"
                  @click="toggleOrderSection(si)"
                  @keydown.enter="toggleOrderSection(si)"
                  @keydown.space.prevent="toggleOrderSection(si)"
                  @dragstart="onSectionDragStart($event, si)"
                  @dragover.prevent="onSectionDragOver($event, si)"
                  @drop="onSectionDrop($event, si)"
                >
                  <span class="material-symbols-rounded csm-order-section__drag">drag_indicator</span>
                  <span class="csm-order-section__icon">{{ si + 1 }}</span>
                  <span class="csm-order-section__name">{{ sec.title || '（未命名）' }}</span>
                  <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                    {{ sec.headingLevel === 'section-header' ? '主标题' : '子标题' }}
                  </span>
                  <span class="material-symbols-rounded csm-order-section__chevron" :class="{ 'csm-order-section__chevron--open': expandedOrderSections.has(si) }">chevron_right</span>
                </div>
                <div v-if="expandedOrderSections.has(si)" class="csm-order-articles">
                  <!-- Feature Article（置顶显示，仅有 feature article 时才显示） -->
                  <div
                    v-if="resolveArticle(sec.featureArticle)?.title"
                    class="csm-order-article csm-order-article--feature"
                  >
                    <span class="material-symbols-rounded csm-order-article__drag" style="opacity:.3;">drag_indicator</span>
                    <span class="csm-order-article__num">
                      <span class="material-symbols-rounded" style="font-size:16px;color:var(--md-sys-color-primary, #6750a4);">star</span>
                    </span>
                    <span class="csm-order-article__thumb csm-order-article__thumb--feature"><span class="material-symbols-rounded">deployed_code</span></span>
                    <div class="csm-order-article__info">
                      <span class="csm-order-article__title">{{ resolveArticle(sec.featureArticle).title }}</span>
                      <span class="csm-order-article__date">{{ formatDate(resolveArticle(sec.featureArticle).createdAt) }}</span>
                    </div>
                    <span class="csm-order-article__badge csm-order-article__badge--feature">
                      <span class="material-symbols-rounded" style="font-size:14px;">star</span>
                      置顶文章
                    </span>
                  </div>
                  <!-- Regular Articles -->
                  <div
                    v-for="(art, ai) in getSectionArticles(sec)"
                    :key="art.documentId"
                    class="csm-order-article"
                    :draggable="!saving"
                    @dragstart="onArticleDragStart($event, si, ai)"
                    @dragover.prevent="onArticleDragOver($event, si, ai)"
                    @drop="onArticleDrop($event, si, ai)"
                  >
                    <span class="material-symbols-rounded csm-order-article__drag">drag_indicator</span>
                    <span class="csm-order-article__num">{{ ai + 1 }}</span>
                    <span class="csm-order-article__thumb"><span class="material-symbols-rounded">deployed_code</span></span>
                    <div class="csm-order-article__info">
                      <span class="csm-order-article__title">{{ art.title || '（未命名）' }}</span>
                      <span class="csm-order-article__date">{{ formatDate(art.createdAt) }}</span>
                    </div>
                    <button type="button" class="csm-icon-btn csm-icon-btn--remove" :disabled="saving" @click.stop="removeArticleFromSection(si, art)" aria-label="从区块中移除文章" title="从区块中移除文章">
                      <span class="material-symbols-rounded">close</span>
                    </button>
                  </div>
                  <!-- Empty state -->
                  <div v-if="!resolveArticle(sec.featureArticle)?.title && !getSectionArticles(sec).length" class="csm-order-empty">
                    <span class="material-symbols-rounded">article</span>
                    <span>此区块暂无文章</span>
                  </div>
                  <!-- Add Article button -->
                  <div class="csm-order-add">
                    <div class="csm-select-wrapper">
                      <button type="button" class="csm-add-cta csm-add-cta--small" :disabled="saving" :aria-expanded="addArticleOpen === si" @click="toggleAddArticleDropdown(si)">
                        <span class="material-symbols-rounded">add</span>
                        添加文章
                      </button>
                      <Transition name="csm-dropdown">
                        <div v-if="addArticleOpen === si" class="csm-dropdown csm-dropdown--add">
                          <div v-if="getAvailableArticlesForSection(sec).length === 0" class="csm-dropdown__item csm-dropdown__item--disabled">暂无可添加的文章</div>
                          <button
                            type="button"
                            class="csm-dropdown__item"
                            v-for="art in getAvailableArticlesForSection(sec)"
                            :key="art.documentId"
                            @click="addArticleToSection(si, art.documentId)"
                          >{{ art.title || '（未命名）' }}</button>
                        </div>
                      </Transition>
                    </div>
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
              <h2 class="csm-preview__title">首页预览</h2>
              <p class="csm-preview__desc">预览首页内容的展示效果</p>
            </div>
            <div class="csm-view-toggle">
              <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" :aria-pressed="previewMode === 'desktop'" aria-label="桌面预览" title="桌面预览" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
              <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" :aria-pressed="previewMode === 'mobile'" aria-label="手机预览" title="手机预览" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
            </div>
          </div>
          <div class="csm-preview__content">
            <div class="csm-preview__layout">
              <div class="csm-preview__main">
                <div v-for="sec in previewSections" :key="sec.documentId" class="csm-preview__section">
                  <h3 class="csm-preview__section-title">{{ sec.title || '（未命名）' }}</h3>
                  <div v-if="sec._fa.title" class="csm-featured-card">
                    <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                    <div class="csm-featured-card__body">
                      <span class="csm-preview-card__date">{{ formatDate(sec._fa.createdAt) }}</span>
                      <span class="csm-preview-card__title">{{ sec._fa.title }}</span>
                      <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                    </div>
                  </div>
                  <div v-if="sec._ga.length" class="csm-grid-cards">
                    <div v-for="art in sec._ga" :key="art.documentId || art" class="csm-grid-card">
                      <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">deployed_code</span></div>
                      <div class="csm-grid-card__body">
                        <span class="csm-preview-card__date">{{ formatDate(art.createdAt) }}</span>
                        <span class="csm-preview-card__title">{{ art.title || '（未命名）' }}</span>
                         <span v-if="art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-if="!sec._fa.title && !sec._ga.length" class="csm-preview__placeholder">
                    <span class="material-symbols-rounded">article</span>
                    <span>暂无文章</span>
                  </div>
                </div>
              </div>


            </div>
          </div>
          <div class="csm-preview__footer">
            <span class="material-symbols-rounded">info</span>
            <span>拖拽排序会自动保存；区块标题与显示设置需手动保存。</span>
          </div>
        </div>
      </div>

    </div><!-- /真实内容 -->

    <!-- ======== 删除确认对话框 ======== -->
    <div v-if="showDeleteConfirm" class="csm-dialog-overlay" @click.self="showDeleteConfirm = false">
      <div class="csm-dialog" role="dialog" aria-modal="true" aria-labelledby="csm-delete-title">
        <h3 id="csm-delete-title" class="csm-dialog__title">确认删除区块</h3>
        <p class="csm-dialog__body">{{ deleteConfirmMessage }}</p>
        <div class="csm-dialog__actions">
          <button type="button" class="csm-btn csm-btn--outlined" @click="showDeleteConfirm = false">取消</button>
          <button type="button" class="csm-btn csm-btn--danger" @click="onConfirmDeleteSection" :disabled="saving">删除</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, reactive, watch, onMounted } from 'vue'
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
  { key: 'structure', label: '内容结构' },
  { key: 'order', label: '文章排序' },
]

// Content Structure
const selectedSectionIndex = ref(-1)
const titleStyleOpen = ref(false)
const settingsFeatureOpen = ref(false)

// Settings form (local edit, saves on button click)
const settingsForm = reactive({
  title: '',
  headingLevel: 'sub-heading',
  sortOrder: 0,
  noJumplink: false,
  featureArticleDocId: '',
  _dirty: false,
})

function populateSettingsForm() {
  if (selectedSectionIndex.value < 0 || !sections.value[selectedSectionIndex.value]) {
    settingsForm._dirty = false
    return
  }
  const sec = sections.value[selectedSectionIndex.value]
  settingsForm.title = sec.title || ''
  settingsForm.headingLevel = sec.headingLevel || 'sub-heading'
  settingsForm.sortOrder = sec.sortOrder ?? 0
  settingsForm.noJumplink = sec.noJumplink || false
  settingsForm.featureArticleDocId = getSelectedFeatureDocId()
  settingsForm._dirty = false
}

const settingsSaving = ref(false)

// Article Order
const selectedOrderSection = ref(-1)
const expandedOrderSections = ref(new Set())
const addArticleOpen = ref(-1) // section index for add-article dropdown
const previewMode = ref('desktop') // 'desktop' | 'mobile'

// Click outside to close dropdowns
function closeAllDropdowns() {
  settingsFeatureOpen.value = false
  titleStyleOpen.value = false
  addArticleOpen.value = -1
}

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
const visibleSections = computed(() => sections.value)

const publishedArticles = computed(() => allArticles.value.filter(a => a.status === 'published'))

const previewSections = computed(() => {
  return visibleSections.value.map(sec => {
    const fa = resolveArticle(sec.featureArticle)
    const ga = getGridArticles(sec)
    return { ...sec, _fa: fa, _ga: ga }
  })
})

// ===== 辅助方法 =====
function getArticleCount(sec) {
  if (!sec.articles) return 0
  return Array.isArray(sec.articles) ? sec.articles.length : 0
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
      if (found) return sec.title || '未命名区块'
    }
  }
  return '未分配'
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}

// ===== 数据加载 =====
const HS_PARAMS = { pageSize: 100, sort: ['sortOrder:asc'], populate: '*' }
const ART_PARAMS = { pageSize: 100, sort: ['createdAt:desc'] }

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

// Watch section selection to populate settings form
watch(selectedSectionIndex, () => {
  populateSettingsForm()
})

// Save all settings form fields at once
async function saveSettings() {
  if (selectedSectionIndex.value < 0) return
  const sec = sections.value[selectedSectionIndex.value]
  settingsSaving.value = true
  try {
    const payload = {
      title: settingsForm.title,
      headingLevel: settingsForm.headingLevel,
      sortOrder: settingsForm.sortOrder,
      noJumplink: settingsForm.noJumplink,
    }
    // Handle feature article relation
    const oldDocId = getSelectedFeatureDocId()
    const newDocId = settingsForm.featureArticleDocId
    if (newDocId && newDocId !== oldDocId) {
      payload.featureArticle = { connect: [newDocId] }
    } else if (!newDocId && oldDocId) {
      payload.featureArticle = { disconnect: [{ documentId: oldDocId }] }
    }
    await cmUpdate(props.token, HS_UID, sec.documentId, payload)
    await reloadSections()
    settingsForm._dirty = false
    showNotice('区块设置已保存')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    settingsSaving.value = false
  }
}

// ===== Section CRUD =====
async function onCreateSection() {
  const sortOrder = sections.value.length
  saving.value = true
  try {
    await cmCreate(props.token, HS_UID, {
      title: '',
      headingLevel: 'sub-heading',
      noJumplink: false,
      sortOrder,
    })
    showNotice('区块已创建')
    await reloadSections()
    // Select the newly created section
    selectedSectionIndex.value = sections.value.length - 1
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

function onEditSection(i) {
  selectedSectionIndex.value = i
}

function getSelectedFeatureDocId() {
  if (selectedSectionIndex.value < 0) return ''
  const sec = sections.value[selectedSectionIndex.value]
  if (!sec.featureArticle) return ''
  return typeof sec.featureArticle === 'string' ? sec.featureArticle : sec.featureArticle.documentId || ''
}

const showDeleteConfirm = ref(false)
const deleteConfirmMessage = ref('')
const pendingDeleteIndex = ref(-1)

function onRemoveSection(i) {
  const sec = sections.value[i]
  deleteConfirmMessage.value = `确定删除区块“${sec.title || '（未命名）'}”吗？此操作不会删除区块内的文章。`
  pendingDeleteIndex.value = i
  showDeleteConfirm.value = true
}

function onConfirmDeleteSection() {
  showDeleteConfirm.value = false
  if (pendingDeleteIndex.value >= 0) {
    doRemoveSection(pendingDeleteIndex.value)
    pendingDeleteIndex.value = -1
  }
}

async function doRemoveSection(i) {
  const sec = sections.value[i]
  saving.value = true
  try {
    await cmDelete(props.token, HS_UID, sec.documentId)
    showNotice('区块已删除')
    selectedSectionIndex.value = -1
    await reloadSections()
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// Article Order
function toggleOrderSection(si) {
  const newSet = new Set(expandedOrderSections.value)
  if (newSet.has(si)) newSet.delete(si)
  else newSet.add(si)
  expandedOrderSections.value = newSet
  selectedOrderSection.value = si
}

function toggleAddArticleDropdown(si) {
  addArticleOpen.value = addArticleOpen.value === si ? -1 : si
}

function getAvailableArticlesForSection(sec) {
  // Only published articles, not already in this section's article list and not the feature article
  const existingIds = new Set()
  if (sec.articles && Array.isArray(sec.articles)) {
    sec.articles.forEach(a => {
      existingIds.add(typeof a === 'string' ? a : a.documentId)
    })
  }
  if (sec.featureArticle) {
    const faId = typeof sec.featureArticle === 'string' ? sec.featureArticle : sec.featureArticle.documentId
    if (faId) existingIds.add(faId)
  }
  return publishedArticles.value.filter(a => !existingIds.has(a.documentId))
}

async function addArticleToSection(si, docId) {
  if (saving.value) return
  addArticleOpen.value = -1
  const sec = sections.value[si]
  const currentArts = sec.articles && Array.isArray(sec.articles) ? sec.articles : []
  const currentIds = currentArts.map(a => typeof a === 'string' ? a : a.documentId)
  if (currentIds.includes(docId)) return // already in section
  const newIds = [...currentIds, docId]
  saving.value = true
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, {
      articles: { set: newIds.map(id => ({ documentId: id })) }
    })
    await reloadSections()
    showNotice('文章已添加到区块')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

async function removeArticleFromSection(si, art) {
  if (saving.value) return
  const sec = sections.value[si]
  if (!sec.articles || !Array.isArray(sec.articles)) return
  const artDocId = typeof art === 'string' ? art : art.documentId
  const newArts = sec.articles.filter(a => {
    const id = typeof a === 'string' ? a : a.documentId
    return id !== artDocId
  })
  const newIds = newArts.map(a => typeof a === 'string' ? a : a.documentId)
  saving.value = true
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, {
      articles: { set: newIds.map(id => ({ documentId: id })) }
    })
    await reloadSections()
    showNotice('文章已从区块中移除')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

async function resetArticleOrder() {
  if (saving.value) return
  const sectionsToReset = sections.value.filter(sec => Array.isArray(sec.articles) && sec.articles.length > 1)
  if (!sectionsToReset.length) {
    showNotice('当前没有需要重新排序的文章')
    return
  }

  saving.value = true
  try {
    await Promise.all(sectionsToReset.map(sec => {
      const sortedArticles = [...sec.articles].sort((a, b) => {
        const timeA = new Date(resolveArticle(a).createdAt || 0).getTime() || 0
        const timeB = new Date(resolveArticle(b).createdAt || 0).getTime() || 0
        return timeB - timeA
      })
      const articleIds = sortedArticles.map(article => ({
        documentId: typeof article === 'string' ? article : article.documentId,
      }))
      return cmUpdate(props.token, HS_UID, sec.documentId, { articles: { set: articleIds } })
    }))
    await reloadSections()
    showNotice('已按发布时间从新到旧恢复文章顺序')
  } catch (e) {
    showNotice(parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// Section drag-and-drop
let dragSectionIndex = -1

function onSectionDragStart(e, si) {
  if (saving.value) {
    e.preventDefault()
    return
  }
  dragSectionIndex = si
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', 'section')
}

function onSectionDragOver(e, si) {
  e.dataTransfer.dropEffect = 'move'
}

async function onSectionDrop(e, si) {
  const fromIndex = dragSectionIndex
  dragSectionIndex = -1
  if (saving.value || fromIndex < 0 || fromIndex === si) return

  const previousSections = sections.value
  const reorderedSections = [...previousSections]
  const [moved] = reorderedSections.splice(fromIndex, 1)
  reorderedSections.splice(si, 0, moved)
  const nextSections = reorderedSections.map((sec, index) => ({ ...sec, sortOrder: index }))
  sections.value = nextSections
  saving.value = true
  let persisted = false

  try {
    await Promise.all(nextSections.map(sec =>
      cmUpdate(props.token, HS_UID, sec.documentId, { sortOrder: sec.sortOrder })
    ))
    persisted = true
    await reloadSections()
    showNotice('区块顺序已更新')
  } catch (e) {
    if (!persisted) sections.value = previousSections
    showNotice(persisted ? '区块顺序已保存，但列表刷新失败，请刷新页面' : parseApiError(e), true)
  } finally {
    saving.value = false
  }
}

// Article drag-and-drop (within same section)
let dragArticleInfo = { sectionIdx: -1, articleIdx: -1 }

function onArticleDragStart(e, si, ai) {
  if (saving.value) {
    e.preventDefault()
    return
  }
  dragArticleInfo = { sectionIdx: si, articleIdx: ai }
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', 'article')
}

function onArticleDragOver(e, si, ai) {
  e.dataTransfer.dropEffect = 'move'
}

async function onArticleDrop(e, si, ai) {
  const { sectionIdx, articleIdx } = dragArticleInfo
  dragArticleInfo = { sectionIdx: -1, articleIdx: -1 }
  if (saving.value || sectionIdx < 0 || (sectionIdx === si && articleIdx === ai)) return
  // 目前仅支持同一区块内排序
  if (sectionIdx !== si) return
  const sec = sections.value[si]
  if (!Array.isArray(sec?.articles)) return

  const previousArticles = [...sec.articles]
  const reorderedArticles = [...previousArticles]
  const [moved] = reorderedArticles.splice(articleIdx, 1)
  if (!moved) return
  reorderedArticles.splice(ai, 0, moved)
  sec.articles = reorderedArticles
  const articleIds = reorderedArticles.map(article => ({
    documentId: typeof article === 'string' ? article : article.documentId,
  }))

  saving.value = true
  let persisted = false
  try {
    await cmUpdate(props.token, HS_UID, sec.documentId, { articles: { set: articleIds } })
    persisted = true
    await reloadSections()
    showNotice('文章顺序已更新')
  } catch (e) {
    if (!persisted) sec.articles = previousArticles
    showNotice(persisted ? '文章顺序已保存，但列表刷新失败，请刷新页面' : parseApiError(e), true)
  } finally {
    saving.value = false
  }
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
  background: linear-gradient(90deg, var(--md-sys-color-surface-container-high, #ece6f0) 25%, var(--md-sys-color-outline-variant, #e6e0e9) 50%, var(--md-sys-color-surface-container-high, #ece6f0) 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s var(--md-sys-motion-easing-standard-accelerate)-out infinite;
  border-radius: var(--md-sys-shape-corner-small);
}

.skeleton--page-title { border-radius: var(--md-sys-shape-corner-small); }
.skeleton--subtitle { border-radius: var(--md-sys-shape-corner-small); }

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
  --md-linear-progress-active-indicator-color: var(--md-sys-color-primary, #6750a4);
  --md-linear-progress-track-color: var(--md-sys-color-surface-container-highest, var(--md-sys-color-outline-variant, #e6e0e9));
  transition: opacity var(--md-sys-motion-duration-medium2) var(--md-sys-motion-easing-standard-decelerate);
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
}

.csm-header__subtitle {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

/* ======== Tab 导航 ======== */
.csm-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  margin-bottom: 24px;
}

.csm-tab {
  min-height: 48px;
  padding: 0 20px;
  font-size: 14px;
  font-weight: 500;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition: color 120ms, border-color 120ms, background 120ms;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  white-space: nowrap;
}

.csm-tab:hover {
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: color-mix(in srgb, var(--md-sys-color-on-surface, #1c1b1f) 8%, transparent);
}

.csm-tab--active {
  color: var(--md-sys-color-primary, #6750a4);
  font-weight: 500;
  border-bottom-color: var(--md-sys-color-primary, #6750a4);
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
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  padding: 24px;
  box-shadow: none;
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
}

.csm-card__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

/* ======== 按钮 ======== */
.csm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 40px;
  padding: 0 20px;
  border-radius: var(--md-sys-shape-corner-full);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background 120ms, border-color 120ms;
  white-space: nowrap;
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
}

.csm-btn .material-symbols-rounded { font-size: 18px; }

.csm-btn--primary {
  background: var(--md-sys-color-primary, #6750a4);
  color: var(--md-sys-color-on-primary, #ffffff);
  border-color: var(--md-sys-color-primary, #6750a4);
}

.csm-btn--primary:hover:not(:disabled) { background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 92%, var(--md-sys-color-on-primary, #ffffff)); }

.csm-btn--outlined {
  background: transparent;
  color: var(--md-sys-color-primary, #6750a4);
  border-color: var(--md-sys-color-outline, #79747e);
}

.csm-btn--outlined:hover:not(:disabled) { background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 8%, transparent); }

.csm-btn--danger {
  background: var(--md-sys-color-error, #b3261e);
  color: var(--md-sys-color-on-error, #ffffff);
  border-color: var(--md-sys-color-error, #b3261e);
}

.csm-btn--danger:hover:not(:disabled) { background: color-mix(in srgb, var(--md-sys-color-error, #b3261e) 92%, var(--md-sys-color-on-error, #ffffff)); }

.csm-btn--sm {
  height: 40px;
  padding: 0 16px;
  font-size: 14px;
}

.csm-btn:disabled { opacity: 0.38; cursor: not-allowed; }

.csm-btn:focus-visible,
.csm-icon-btn:focus-visible,
.csm-toggle:focus-visible,
.csm-dropdown__item:focus-visible,
.csm-section-row:focus-visible,
.csm-order-section__header:focus-visible,
.csm-view-toggle__btn:focus-visible {
  outline: 2px solid var(--md-sys-color-primary, #6750a4);
  outline-offset: 2px;
}

/* ======== 图标按钮 ======== */
.csm-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--md-sys-shape-corner-full);
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: background 120ms;
  padding: 0;
  flex-shrink: 0;
}

.csm-icon-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent); }
.csm-icon-btn .material-symbols-rounded { font-size: 20px; }

/* ======== Toggle 开关 ======== */
/* M3 开关：52×32px 轨道，无投影 */
.csm-toggle {
  position: relative;
  width: 52px;
  height: 32px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-surface-container-highest, #e6e0e9);
  border: 2px solid var(--md-sys-color-outline, #79747e);
  padding: 0;
  cursor: pointer;
  transition: background var(--md-sys-motion-duration-short2), border-color var(--md-sys-motion-duration-short2);
  box-sizing: border-box;
  flex-shrink: 0;
}

.csm-toggle--on {
  background: var(--md-sys-color-primary, #6750a4);
  border-color: var(--md-sys-color-primary, #6750a4);
}

.csm-toggle__handle {
  position: absolute;
  top: 50%;
  left: 6px;
  display: block;
  width: 16px;
  height: 16px;
  border-radius: var(--md-sys-shape-corner-full);
  background: var(--md-sys-color-outline, #79747e);
  transform: translateY(-50%);
  transition: left var(--md-sys-motion-duration-short2), width var(--md-sys-motion-duration-short2), height var(--md-sys-motion-duration-short2), background var(--md-sys-motion-duration-short2);
  box-shadow: none;
}

.csm-toggle--on .csm-toggle__handle {
  left: 20px;
  width: 24px;
  height: 24px;
  background: var(--md-sys-color-on-primary, #ffffff);
}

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
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  margin-bottom: 8px;
  cursor: pointer;
  transition: background 120ms;
  background: var(--md-sys-color-surface-container, #f3edf7);
}

.csm-section-row:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.csm-section-row--selected,
.csm-section-row--selected:hover {
  background: var(--md-sys-color-secondary-container, #e8def8);
  border-color: var(--md-sys-color-outline-variant, #e6e0e9);
}

.csm-section-row__drag {
  font-size: 20px;
  color: var(--md-sys-color-outline, #79747e);
  cursor: grab;
  flex-shrink: 0;
}

.csm-section-row__icon {
  width: 32px;
  height: 32px;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
}

.csm-section-row__badge {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  white-space: nowrap;
}

.csm-section-row__badge--section-header {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
}

.csm-section-row__badge--sub-heading {
  background: var(--md-sys-color-outline-variant, #e6e0e9);
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.csm-section-row__badge--nojumplink {
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  color: var(--md-sys-color-on-tertiary-container, #31111d);
}

/* ======== Add Section CTA ======== */
.csm-add-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  border: 1px dashed var(--md-sys-color-primary, #6750a4);
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  color: var(--md-sys-color-primary, #6750a4);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 120ms;
  margin-top: 8px;
}

.csm-add-cta:hover:not(:disabled) { background: color-mix(in srgb, var(--md-sys-color-primary, #6750a4) 8%, transparent); }
.csm-add-cta .material-symbols-rounded { font-size: 16px; }

.csm-add-cta--dashed {
  height: 56px;
  background: var(--md-sys-color-surface-container-high, #ece6f0);
}

/* ======== 空状态 ======== */
.csm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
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
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-bottom: 6px;
}

.csm-field-hint {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin-top: 6px;
}

.csm-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  font-size: 14px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  outline: none;
  transition: border-color 120ms, box-shadow 120ms;
  box-sizing: border-box;
  font-family: inherit;
}

.csm-input:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103,80,164,0.1);
}

.csm-input--small { max-width: 120px; }
.csm-input--tiny { width: 40px; height: 32px; padding: 0 4px; text-align: center; font-size: 14px; }

.csm-textarea {
  width: 100%;
  padding: 10px 12px;
  font-size: 14px;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  outline: none;
  transition: border-color 120ms;
  box-sizing: border-box;
  resize: vertical;
  font-family: inherit;
}

.csm-textarea:focus {
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103,80,164,0.1);
}

.csm-toggle-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.csm-toggle-label {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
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
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.csm-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* ======== 删除确认对话框 ======== */
.csm-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(52, 64, 84, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-dialog {
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  border-radius: var(--md-sys-shape-corner-extra-large, 28px);
  padding: 24px;
  width: min(420px, calc(100vw - 48px));
  min-width: 0;
  box-sizing: border-box;
  box-shadow: var(--md-sys-elevation-3);
}

.csm-dialog__title {
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 8px;
}

.csm-dialog__body {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0 0 24px;
  line-height: 1.5;
}

.csm-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* ======== Alignment group ======== */
.csm-align-group {
  display: flex;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  overflow: hidden;
}

.csm-align-btn {
  width: 40px;
  height: 36px;
  border: none;
  background: var(--md-sys-color-surface-container, #f3edf7);
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 120ms, color 120ms;
}

.csm-align-btn:not(:last-child) { border-right: 1px solid var(--md-sys-color-outline-variant, #e6e0e9); }

.csm-align-btn:hover { background: var(--md-sys-color-surface, #fffbfe); }

.csm-align-btn--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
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
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  padding: 2px;
  cursor: pointer;
  background: none;
}

.csm-color-swatch::-webkit-color-swatch-wrapper { padding: 0; }
.csm-color-swatch::-webkit-color-swatch { border: none; border-radius: var(--md-sys-shape-corner-small); }

.csm-input--hex {
  max-width: 120px;
  font-family: 'Courier New', monospace;
  font-size: 13px;
}

/* ======== Select icon indicator ======== */
.csm-select__icon-indicator {
  width: 20px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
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
  border-top-color: var(--md-sys-color-outline, #79747e);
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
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
  border-color: var(--md-sys-color-primary, #6750a4);
  box-shadow: 0 0 0 3px rgba(103,80,164,0.1);
}

.csm-select__placeholder { color: var(--md-sys-color-outline, #79747e); }

.csm-select__arrow {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 20px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  transition: transform var(--md-sys-motion-duration-short2);
  pointer-events: none;
}

.csm-select--open .csm-select__arrow { transform: translateY(-50%) rotate(180deg); }

.csm-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 100;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  box-shadow: var(--md-sys-elevation-2);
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
  color: var(--md-sys-color-on-surface-variant, #49454f);
  background: none;
  border: none;
  border-radius: var(--md-sys-shape-corner-small);
  cursor: pointer;
  text-align: left;
  transition: background 120ms;
}

.csm-dropdown__item:hover { background: color-mix(in srgb, var(--md-sys-color-on-surface, #1c1b1f) 8%, transparent); }

.csm-dropdown__item--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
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
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  cursor: pointer;
  transition: background 120ms, border-color 120ms;
  background: var(--md-sys-color-surface-container, #f3edf7);
}

.csm-style-item--active {
  background: var(--md-sys-color-secondary-container, #e8def8);
  border-color: var(--md-sys-color-outline-variant, #e6e0e9);
}

.csm-style-item__drag { font-size: 16px; color: var(--md-sys-color-outline, #79747e); cursor: grab; }
.csm-style-item__icon {
  width: 32px;
  height: 32px;
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}

.csm-style-item__name { font-size: 14px; font-weight: 500; color: var(--md-sys-color-on-surface, #1c1b1f); display: block; }
.csm-style-item__subtitle { font-size: 12px; color: var(--md-sys-color-on-surface-variant, #49454f); display: block; }

.csm-style-item__chevron {
  margin-left: auto;
  font-size: 16px;
  color: var(--md-sys-color-outline, #79747e);
}

.csm-style-form {
  flex: 1 1 0%;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  padding: 24px;
  box-shadow: none;
}

/* ======== Article Order ======== */
.csm-order-section {
  margin-bottom: 8px;
}

.csm-order-section__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 12px 18px;
  min-height: 48px;
  border-radius: var(--md-sys-shape-corner-medium);
  cursor: pointer;
  transition: background 120ms, border-color 120ms;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  position: relative;
}

.csm-order-section__header:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.csm-order-section__header--selected,
.csm-order-section__header--selected:hover {
  background: var(--md-sys-color-secondary-container, #e8def8);
}

.csm-order-section__drag { font-size: 16px; color: var(--md-sys-color-outline, #79747e); cursor: grab; }
.csm-order-section__icon {
  width: 20px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.csm-order-section__name { font-size: 14px; font-weight: 500; color: var(--md-sys-color-on-surface, #1c1b1f); }

.csm-order-section__chevron {
  margin-left: auto;
  font-size: 16px;
  color: var(--md-sys-color-outline, #79747e);
  transition: transform var(--md-sys-motion-duration-short2);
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
  border-radius: var(--md-sys-shape-corner-medium);
  margin-bottom: 8px;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  transition: background 120ms;
}

.csm-order-article:hover {
  background: color-mix(in srgb, var(--md-sys-color-surface-container, #f3edf7) 92%, var(--md-sys-color-on-surface, #1c1b1f));
}

.csm-order-article__drag { font-size: 16px; color: var(--md-sys-color-outline, #79747e); cursor: grab; }

.csm-order-article__num {
  width: 20px;
  height: 20px;
  border-radius: var(--md-sys-shape-corner-extra-small);
  background: var(--md-sys-color-outline-variant, #e6e0e9);
  color: var(--md-sys-color-on-surface-variant, #49454f);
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
  border-radius: var(--md-sys-shape-corner-small);
  background: var(--md-sys-color-secondary-container, #e8def8);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-order-article__thumb .material-symbols-rounded {
  font-size: 16px;
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  opacity: 0.6;
}

.csm-order-article__info { flex: 1; min-width: 0; }
.csm-order-article__title { font-size: 14px; font-weight: 500; color: var(--md-sys-color-on-surface, #1c1b1f); display: block; }
.csm-order-article__date { font-size: 12px; color: var(--md-sys-color-on-surface-variant, #49454f); display: block; }

.csm-order-article__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  flex-shrink: 0;
}

.csm-order-article--feature {
  border-color: var(--md-sys-color-outline-variant, #e6e0e9);
  background: var(--md-sys-color-surface-container-high, #ece6f0);
  margin-bottom: 8px;
}

.csm-order-article__thumb--feature {
  background: var(--md-sys-color-secondary-container, #e8def8);
}
.csm-order-article__thumb--feature .material-symbols-rounded {
  color: var(--md-sys-color-primary, #6750a4);
  opacity: 1;
}

.csm-order-article__badge--feature {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--md-sys-color-primary, #6750a4);
  background: var(--md-sys-color-secondary-container, #e8def8);
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-small);
  font-weight: 500;
  flex-shrink: 0;
}

/* ======== Article Order: Remove button ======== */
.csm-icon-btn--remove {
  color: var(--md-sys-color-outline, #79747e);
  opacity: 0;
  transition: opacity 150ms, color 150ms;
}

.csm-order-article:hover .csm-icon-btn--remove,
.csm-icon-btn--remove:focus-visible { opacity: 1; }

.csm-icon-btn--remove:hover { color: var(--md-sys-color-error, #b3261e) !important; background: var(--md-sys-color-error-container, #f9dedc) !important; }

/* ======== Article Order: Empty state ======== */
.csm-order-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  border: 1px dashed var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  color: var(--md-sys-color-outline, #79747e);
  font-size: 13px;
  margin-bottom: 8px;
}

.csm-order-empty .material-symbols-rounded { font-size: 20px; }

/* ======== Article Order: Add Article ======== */
.csm-order-add {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed var(--md-sys-color-outline-variant, #e6e0e9);
}

.csm-add-cta--small {
  height: 40px;
  font-size: 14px;
  border-radius: var(--md-sys-shape-corner-full);
  margin-top: 0;
}

.csm-dropdown--add {
  max-height: 200px;
  min-width: 280px;
  left: 0;
}

.csm-dropdown__item--disabled {
  color: var(--md-sys-color-outline, #79747e);
  cursor: default;
  pointer-events: none;
}

/* ======== 右侧预览面板 ======== */
.csm-preview {
  flex: 3 1 0%;
  min-width: 0;
  background: var(--md-sys-color-surface-container, #f3edf7);
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-medium);
  padding: 24px;
  box-shadow: none;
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 4px;
}

.csm-preview__desc {
  font-size: 14px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  margin: 0;
}

.csm-view-toggle {
  display: flex;
  gap: 4px;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-full);
  padding: 4px;
}

.csm-view-toggle__btn {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: var(--md-sys-shape-corner-full);
  background: transparent;
  cursor: pointer;
  color: var(--md-sys-color-on-surface-variant, #49454f);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 120ms, color 120ms;
}

.csm-view-toggle__btn .material-symbols-rounded { font-size: 20px; }

.csm-view-toggle__btn:hover {
  background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #49454f) 8%, transparent);
}

.csm-view-toggle__btn--active,
.csm-view-toggle__btn--active:hover {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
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
  color: var(--md-sys-color-on-surface, #1c1b1f);
  margin: 0 0 12px;
}

.csm-preview__placeholder {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 24px;
  border: 1px dashed var(--md-sys-color-outline-variant, #e6e0e9);
  border-radius: var(--md-sys-shape-corner-small);
  color: var(--md-sys-color-outline, #79747e);
  font-size: 13px;
}

.csm-preview__placeholder .material-symbols-rounded { font-size: 20px; }

.csm-preview__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #49454f);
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
  border-top: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  padding-left: 0;
  padding-top: 16px;
}

.csm-preview--mobile .csm-featured-card {
  grid-template-columns: 1fr;
}

.csm-preview--mobile .csm-featured-card__thumb {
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
  border-left: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
}

.csm-preview__sidebar-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--md-sys-color-outline, #79747e);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  display: block;
  margin-bottom: 12px;
}

.csm-preview__sidebar-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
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
  color: var(--md-sys-color-on-surface-variant, #49454f);
}

.csm-preview__sidebar-tag {
  font-size: 10px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-primary, #6750a4);
}

/* ======== Featured 大卡片（横向，匹配 HomeView） ======== */
.csm-featured-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
  box-shadow: none;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  margin-bottom: 6px;
  overflow: hidden;
}

.csm-featured-card__thumb {
  min-height: 80px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: linear-gradient(135deg, var(--md-sys-color-secondary-container, #e8def8) 0%, var(--md-sys-color-primary-container, #eaddff) 50%, var(--md-sys-color-secondary-container, #e8def8) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-featured-card__thumb .material-symbols-rounded {
  font-size: 28px;
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  opacity: 0.6;
}

.csm-featured-card__body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

/* ======== Grid 卡片（纵向，匹配 HomeView column-reverse） ======== */
.csm-grid-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.csm-grid-card {
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-surface-container, #f3edf7);
  box-shadow: none;
  border: 1px solid var(--md-sys-color-outline-variant, #e6e0e9);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.csm-grid-card__thumb {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: var(--md-sys-shape-corner-medium);
  background: linear-gradient(135deg, var(--md-sys-color-secondary-container, #e8def8) 0%, var(--md-sys-color-primary-container, #eaddff) 50%, var(--md-sys-color-secondary-container, #e8def8) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.csm-grid-card__thumb .material-symbols-rounded {
  font-size: 22px;
  color: var(--md-sys-color-on-secondary-container, #1d192b);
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
  color: var(--md-sys-color-outline, #79747e);
  display: block;
}

.csm-preview-card__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--md-sys-color-on-surface, #1c1b1f);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.csm-preview-card__desc {
  font-size: 12px;
  color: var(--md-sys-color-outline, #79747e);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 2px;
}

/* ======== 操作提示 ======== */
.operation-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-tertiary-container, #ffd8e4);
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 10000;
  box-shadow: var(--md-sys-elevation-1);
  animation: noticeSlideIn var(--md-sys-motion-duration-short4) var(--md-sys-motion-easing-emphasized-decelerate);
}

.operation-notice--error { background: var(--md-sys-color-error-container, #f9dedc); }
.operation-notice__icon { font-size: 18px; color: var(--md-sys-color-on-tertiary-container, #31111d); }
.operation-notice--error .operation-notice__icon { color: var(--md-sys-color-error, #b3261e); }
.operation-notice__text { font-size: 13px; color: var(--md-sys-color-on-surface-variant, #49454f); }
.operation-notice--error .operation-notice__text { color: var(--md-sys-color-on-error-container, #410e0b); }

/* ======== 动画 ======== */
.content-fadein { animation: admin-fadein var(--md-sys-motion-duration-short2) linear var(--md-sys-motion-duration-short2) both; }

@keyframes admin-fadein {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes noticeSlideIn {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}



.csm-dropdown-enter-active { transition: opacity 200ms var(--md-sys-motion-easing-emphasized-decelerate), transform 200ms var(--md-sys-motion-easing-emphasized-decelerate); }
.csm-dropdown-leave-active { transition: opacity 150ms var(--md-sys-motion-easing-emphasized-accelerate), transform 150ms var(--md-sys-motion-easing-emphasized-accelerate); }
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
  .csm-preview__sidebar { flex: none; border-left: none; border-top: 1px solid var(--md-sys-color-outline-variant, #e6e0e9); padding-left: 0; padding-top: 16px; }
  .csm-grid-cards { grid-template-columns: repeat(2, 1fr) !important; }
}

@media (max-width: 768px) {
  .csm { padding: 16px; }
  .csm-header__title { font-size: 20px; }
  .csm-card { padding: 16px; }
}

/* ======== 暗色主题 ======== */
:global([data-theme="dark"] .csm) { background: var(--md-sys-color-surface-dim, #141314); }

:global([data-theme="dark"] .skeleton) {
  background: linear-gradient(90deg, var(--md-sys-color-surface-container, #211f26) 25%, var(--md-sys-color-outline-variant, #49454f) 50%, var(--md-sys-color-surface-container, #211f26) 75%);
  background-size: 200% 100%;
}

:global([data-theme="dark"] .csm-header__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-header__subtitle) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

:global([data-theme="dark"] .csm-tabs) { border-bottom-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-tab) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-tab:hover) { color: var(--md-sys-color-on-surface, #e6e1e5); background: color-mix(in srgb, var(--md-sys-color-on-surface, #e6e1e5) 8%, transparent); }
:global([data-theme="dark"] .csm-tab--active) { color: var(--md-sys-color-primary, #d0bcff); border-bottom-color: var(--md-sys-color-primary, #d0bcff); }

:global([data-theme="dark"] .csm-card) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-card__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-card__desc) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

:global([data-theme="dark"] .csm-section-row) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-section-row:hover) { background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5)); }
:global([data-theme="dark"] .csm-section-row--selected),
:global([data-theme="dark"] .csm-section-row--selected:hover) { background: var(--md-sys-color-secondary-container, #4a4458); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-section-row__name) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-section-row__badge--section-header) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }
:global([data-theme="dark"] .csm-section-row__badge--sub-heading) { background: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-section-row__badge--nojumplink) { background: var(--md-sys-color-tertiary-container, #633b48); color: var(--md-sys-color-on-tertiary-container, #ffd8e4); }
:global([data-theme="dark"] .csm-section-row__icon) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }

:global([data-theme="dark"] .csm-style-item) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-style-item--active) { background: var(--md-sys-color-secondary-container, #4a4458); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-style-item__name) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-style-item__icon) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }

:global([data-theme="dark"] .csm-style-form) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }

:global([data-theme="dark"] .csm-order-section__header) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-order-section__header:hover) { background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5)); }
:global([data-theme="dark"] .csm-order-article) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-order-article:hover) { background: color-mix(in srgb, var(--md-sys-color-surface-container, #211f26) 92%, var(--md-sys-color-on-surface, #e6e1e5)); }
:global([data-theme="dark"] .csm-order-article--feature) { background: var(--md-sys-color-surface-container-high, #2b2930); }
:global([data-theme="dark"] .csm-order-section__name) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-order-article__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }

:global([data-theme="dark"] .csm-input),
:global([data-theme="dark"] .csm-textarea) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-input:focus),
:global([data-theme="dark"] .csm-textarea:focus) { border-color: var(--md-sys-color-primary, #d0bcff); box-shadow: 0 0 0 3px rgba(103, 80, 164, 0.12); }

:global([data-theme="dark"] .csm-select) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-select:focus),
:global([data-theme="dark"] .csm-select--open) { border-color: var(--md-sys-color-primary, #d0bcff); box-shadow: 0 0 0 3px rgba(103, 80, 164, 0.12); }
:global([data-theme="dark"] .csm-select__placeholder) { color: var(--md-sys-color-outline, #938f99); }

:global([data-theme="dark"] .csm-dropdown) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); box-shadow: var(--md-sys-elevation-2); }
:global([data-theme="dark"] .csm-dropdown__item) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-dropdown__item:hover) { background: color-mix(in srgb, var(--md-sys-color-on-surface, #e6e1e5) 8%, transparent); }
:global([data-theme="dark"] .csm-dropdown__item--active) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }

/* .csm-btn--primary: 不覆盖暗色 bg，让 primary/on-primary token 自动翻转（暗色=浅紫底+深字）*/
:global([data-theme="dark"] .csm-btn--outlined) { background: transparent; color: var(--md-sys-color-primary, #d0bcff); border-color: var(--md-sys-color-outline, #938f99); }
:global([data-theme="dark"] .csm-btn--outlined:hover:not(:disabled)) { background: color-mix(in srgb, var(--md-sys-color-primary, #d0bcff) 8%, transparent); }
:global([data-theme="dark"] .csm-icon-btn) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-icon-btn:hover:not(:disabled)) { background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent); }

:global([data-theme="dark"] .csm-toggle) { background: var(--md-sys-color-surface-container-highest, #36343b); border-color: var(--md-sys-color-outline, #938f99); }
:global([data-theme="dark"] .csm-toggle--on) { background: var(--md-sys-color-primary, #d0bcff); border-color: var(--md-sys-color-primary, #d0bcff); }

:global([data-theme="dark"] .csm-add-cta) { border-color: var(--md-sys-color-primary, #d0bcff); color: var(--md-sys-color-on-primary-container, #eaddff); }
:global([data-theme="dark"] .csm-add-cta:hover:not(:disabled)) { background: color-mix(in srgb, var(--md-sys-color-primary, #d0bcff) 8%, transparent); }

:global([data-theme="dark"] .csm-preview) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-preview__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-preview__desc) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-preview__section-title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-preview__placeholder) { border-color: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-outline, #938f99); }
:global([data-theme="dark"] .csm-preview__footer) { border-top-color: var(--md-sys-color-outline-variant, #49454f); color: var(--md-sys-color-on-surface-variant, #cac4d0); }

:global([data-theme="dark"] .csm-view-toggle) { border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-view-toggle__btn) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-view-toggle__btn:hover) { background: color-mix(in srgb, var(--md-sys-color-on-surface-variant, #cac4d0) 8%, transparent); }
:global([data-theme="dark"] .csm-view-toggle__btn--active),
:global([data-theme="dark"] .csm-view-toggle__btn--active:hover) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }

:global([data-theme="dark"] .csm-field-label) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-field-hint) { color: var(--md-sys-color-outline, #938f99); }

:global([data-theme="dark"] .csm-order-article__thumb) { background: var(--md-sys-color-secondary-container, #4a4458); }
:global([data-theme="dark"] .csm-order-section__icon) { background: var(--md-sys-color-secondary-container, #4a4458); color: var(--md-sys-color-on-secondary-container, #e8def8); }

:global([data-theme="dark"] .operation-notice) { background: var(--md-sys-color-tertiary-container, #633b48); }
:global([data-theme="dark"] .operation-notice--error) { background: var(--md-sys-color-error-container, #8c1d18); }

/* 暗色 — 预览面板新元素 */
:global([data-theme="dark"] .csm-preview__layout) {  }
:global([data-theme="dark"] .csm-preview__sidebar) { border-left-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-preview__sidebar-title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-preview__sidebar-link) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-preview__sidebar-tag) { background: var(--md-sys-color-primary-container, #4f378b); color: var(--md-sys-color-on-primary-container, #eaddff); }

:global([data-theme="dark"] .csm-featured-card) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-featured-card__thumb) { background: linear-gradient(135deg, var(--md-sys-color-primary-container, #4f378b) 0%, var(--md-sys-color-primary-container, #4f378b) 50%, var(--md-sys-color-primary-container, #4f378b) 100%); }
:global([data-theme="dark"] .csm-featured-card__thumb .material-symbols-rounded) { color: var(--md-sys-color-primary, #d0bcff); }

:global([data-theme="dark"] .csm-grid-card) { background: var(--md-sys-color-surface-container, #211f26); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-grid-card__thumb) { background: linear-gradient(135deg, var(--md-sys-color-primary-container, #4f378b) 0%, var(--md-sys-color-primary-container, #4f378b) 50%, var(--md-sys-color-primary-container, #4f378b) 100%); }
:global([data-theme="dark"] .csm-grid-card__thumb .material-symbols-rounded) { color: var(--md-sys-color-primary, #d0bcff); }

:global([data-theme="dark"] .csm-preview-card__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-preview-card__date) { color: var(--md-sys-color-outline, #938f99); }
:global([data-theme="dark"] .csm-preview-card__desc) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }

/* 暗色 — 响应式覆盖 */
@media (max-width: 1024px) {
  :global([data-theme="dark"] .csm-preview__sidebar) { border-left-color: var(--md-sys-color-outline-variant, #49454f); }
}

/* 暗色 — Article Order 选中状态 */
:global([data-theme="dark"] .csm-order-section__header--selected),
:global([data-theme="dark"] .csm-order-section__header--selected:hover) { background: var(--md-sys-color-secondary-container, #4a4458); border-color: var(--md-sys-color-outline-variant, #49454f); }

/* 暗色 — Preview mobile mode */
:global([data-theme="dark"] .csm-preview--mobile .csm-preview__sidebar) { border-top-color: var(--md-sys-color-outline-variant, #49454f); }

/* 暗色 — Order Add/Remove */
:global([data-theme="dark"] .csm-icon-btn--remove) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
:global([data-theme="dark"] .csm-icon-btn--remove:hover) { background: var(--md-sys-color-error-container, #8c1d18); color: var(--md-sys-color-error, #f2b8b5); }
:global([data-theme="dark"] .csm-dropdown__item--disabled) { color: var(--md-sys-color-outline, #938f99); }
:global([data-theme="dark"] .csm-order-empty) { color: var(--md-sys-color-on-surface-variant, #cac4d0); border-color: var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-order-add) { border-color: var(--md-sys-color-primary, #d0bcff); }
/* .csm-btn--danger: 不覆盖暗色，让 error/on-error token 自动翻转（暗色=浅红底+深字，可读）*/

/* 暗色 — 删除确认对话框 */
:global([data-theme="dark"] .csm-dialog-overlay) { background: rgba(0,0,0,0.5); }
:global([data-theme="dark"] .csm-dialog) { background: var(--md-sys-color-surface-container-high, #2b2930); border: 1px solid var(--md-sys-color-outline-variant, #49454f); }
:global([data-theme="dark"] .csm-dialog__title) { color: var(--md-sys-color-on-surface, #e6e1e5); }
:global([data-theme="dark"] .csm-dialog__body) { color: var(--md-sys-color-on-surface-variant, #cac4d0); }
</style>

<style>
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
