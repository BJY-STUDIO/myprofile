<template>
  <div class="csm">
    <md-linear-progress
      v-if="loader.loadingActive.value"
      :class="{ 'loading-progress--fading': loader.loadingFading.value }"
      class="loading-progress"
      :value="loader.progressValue.value"
      :buffer="loader.progressBuffer.value"
    ></md-linear-progress>

    <div v-if="!loader.dataLoaded.value" class="skeleton-container" aria-label="正在加载首页布局">
      <div class="skeleton skeleton--page-title" style="width:45%;height:28px;"></div>
      <div class="skeleton skeleton--subtitle" style="width:60%;height:16px;margin-top:8px;"></div>
      <div class="csm-skeleton-layout">
        <div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:12px;margin-bottom:8px;"></div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:12px;margin-bottom:8px;"></div>
          <div class="skeleton" style="height:64px;width:100%;border-radius:12px;"></div>
        </div>
        <div class="skeleton" style="height:320px;width:100%;border-radius:12px;"></div>
      </div>
    </div>

    <div v-else :class="{ 'content-fadein': loader.fadeInActive.value }">
      <div class="csm-header">
        <div>
          <h1 class="csm-header__title">首页布局管理</h1>
          <p class="csm-header__subtitle">自定义首页内容区块、文章顺序与展示方式</p>
        </div>
      </div>

      <div v-if="loader.loadError.value" class="csm-load-state" role="alert">
        <span class="material-symbols-rounded csm-load-state__icon">cloud_off</span>
        <h2>首页布局暂时无法加载</h2>
        <p>{{ loadErrorMessage }}</p>
        <button type="button" class="csm-btn csm-btn--primary" @click="loadAll">
          <span class="material-symbols-rounded">refresh</span>
          重新加载
        </button>
      </div>

      <template v-else>
        <div v-if="refreshError" class="csm-refresh-notice" role="alert">
          <span class="material-symbols-rounded">sync_problem</span>
          <div>
            <strong>列表刷新失败</strong>
            <p>{{ refreshError }}。已保存的操作不会因此撤销，请重新加载以核对服务端数据。</p>
          </div>
          <button type="button" class="csm-btn csm-btn--outlined csm-btn--sm" :disabled="mutationPending" @click="retryRefresh">
            {{ refreshing ? '刷新中...' : '重新加载' }}
          </button>
        </div>

        <div class="csm-tabs" role="tablist" aria-label="首页布局管理视图">
          <button
            v-for="(tab, ti) in tabs"
            :id="`csm-tab-${tab.key}`"
            :key="tab.key"
            type="button"
            role="tab"
            class="csm-tab"
            :class="{ 'csm-tab--active': activeTab === tab.key }"
            :aria-selected="activeTab === tab.key"
            :aria-controls="`csm-panel-${tab.key}`"
            :tabindex="activeTab === tab.key ? 0 : -1"
            @click="activeTab = tab.key"
            @keydown="onTabKeydown($event, ti)"
          >{{ tab.label }}</button>
        </div>

        <div class="csm-body">
          <div class="csm-main">
            <div
              v-if="activeTab === 'structure'"
              id="csm-panel-structure"
              role="tabpanel"
              aria-labelledby="csm-tab-structure"
            >
              <div class="csm-card">
                <div class="csm-card__header">
                  <div>
                    <h2 class="csm-card__title">管理首页内容结构</h2>
                    <p class="csm-card__desc">选择区块编辑设置，或使用箭头调整区块顺序。</p>
                  </div>
                  <button type="button" class="csm-btn csm-btn--primary" :disabled="mutationPending || settingsDirty" @click="onCreateSection">
                    <span class="material-symbols-rounded">add</span>
                    添加区块
                  </button>
                </div>

                <div v-if="sections.length" class="csm-section-list">
                  <div
                    v-for="(sec, i) in sections"
                    :key="sec.documentId"
                    class="csm-section-row"
                    :class="{ 'csm-section-row--selected': selectedSectionId === sec.documentId }"
                  >
                    <button
                      type="button"
                      class="csm-section-row__select"
                      :aria-pressed="selectedSectionId === sec.documentId"
                      @click="selectSection(sec.documentId)"
                    >
                      <span class="csm-section-row__icon">{{ i + 1 }}</span>
                      <span class="csm-section-row__info">
                        <span class="csm-section-row__top">
                          <span class="csm-section-row__name">{{ sec.title || '（未命名）' }}</span>
                          <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                            {{ sec.headingLevel === 'section-header' ? '主标题' : '子标题' }}
                          </span>
                          <span v-if="sec.noJumplink" class="csm-section-row__badge csm-section-row__badge--nojumplink">无跳转链接</span>
                        </span>
                      </span>
                    </button>
                    <div class="csm-section-row__actions">
                      <button type="button" class="csm-icon-btn" :disabled="mutationPending || settingsDirty || i === 0" :aria-label="`上移区块：${sec.title || '未命名'}`" title="上移区块" @click="moveSection(sec.documentId, -1)">
                        <span class="material-symbols-rounded">arrow_upward</span>
                      </button>
                      <button type="button" class="csm-icon-btn" :disabled="mutationPending || settingsDirty || i === sections.length - 1" :aria-label="`下移区块：${sec.title || '未命名'}`" title="下移区块" @click="moveSection(sec.documentId, 1)">
                        <span class="material-symbols-rounded">arrow_downward</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div v-else class="csm-empty">
                  <span class="material-symbols-rounded">dashboard</span>
                  <p>暂无内容区块，请添加第一个区块。</p>
                </div>

                <button type="button" class="csm-add-cta" :disabled="mutationPending || settingsDirty" @click="onCreateSection">
                  <span class="material-symbols-rounded">add</span>
                  添加区块
                </button>
              </div>

              <form v-if="selectedSection" class="csm-card csm-settings-card" @submit.prevent="saveSettings">
                <div class="csm-card__header">
                  <div>
                    <h2 class="csm-card__title">区块设置</h2>
                    <p class="csm-card__desc">正在编辑：{{ selectedSection.title || '（未命名）' }}</p>
                  </div>
                  <button type="button" class="csm-btn csm-btn--danger csm-btn--sm" :disabled="mutationPending" @click="onRemoveSection(selectedSectionId)">
                    <span class="material-symbols-rounded">delete</span>
                    删除区块
                  </button>
                </div>
                <div class="csm-form-grid">
                  <div class="csm-field-group">
                    <label class="csm-field-label" for="csm-section-title">区块标题</label>
                    <input id="csm-section-title" ref="settingsTitleInput" type="text" class="csm-input" v-model="settingsForm.title" required maxlength="120" />
                    <span class="csm-field-hint">该标题将显示在首页</span>
                  </div>
                  <div class="csm-field-group">
                    <label class="csm-field-label" for="csm-heading-level">标题样式</label>
                    <select id="csm-heading-level" class="csm-input csm-native-select" v-model="settingsForm.headingLevel">
                      <option value="section-header">主标题</option>
                      <option value="sub-heading">子标题</option>
                    </select>
                    <span class="csm-field-hint">选择标题在首页的显示样式</span>
                  </div>
                  <div class="csm-field-group">
                    <label class="csm-field-label" for="csm-sort-order">排序</label>
                    <input id="csm-sort-order" type="number" class="csm-input csm-input--small" min="0" step="1" v-model.number="settingsForm.sortOrder" />
                    <span class="csm-field-hint">数值越小，排序越靠前</span>
                  </div>
                  <div class="csm-field-group">
                    <span id="csm-no-jumplink-label" class="csm-field-label">不生成跳转链接</span>
                    <div class="csm-switch-field">
                      <button
                        type="button"
                        class="csm-toggle"
                        :class="{ 'csm-toggle--on': settingsForm.noJumplink }"
                        role="switch"
                        :aria-checked="settingsForm.noJumplink"
                        aria-labelledby="csm-no-jumplink-label"
                        @click="settingsForm.noJumplink = !settingsForm.noJumplink"
                      ><span class="csm-toggle__handle"></span></button>
                      <span class="csm-toggle-label">{{ settingsForm.noJumplink ? '已开启' : '已关闭' }}</span>
                    </div>
                    <span class="csm-field-hint">开启后，此区块可作为下方内容的分组标题，且允许没有文章</span>
                  </div>
                  <div class="csm-field-group csm-field-group--full">
                    <label class="csm-field-label" for="csm-feature-article">置顶文章</label>
                    <select id="csm-feature-article" class="csm-input csm-native-select" v-model="settingsForm.featureArticleDocId">
                      <option value="">不设置</option>
                      <option v-for="art in featureArticleOptions" :key="art.documentId" :value="art.documentId">{{ art._optionLabel }}</option>
                    </select>
                    <span class="csm-field-hint">置顶文章将突出显示，并从同一区块的普通文章列表中排除</span>
                  </div>
                </div>
                <div class="csm-form-actions">
                  <button type="button" class="csm-btn csm-btn--outlined" @click="closeSettings">{{ settingsDirty ? '放弃更改' : '关闭' }}</button>
                  <button type="submit" class="csm-btn csm-btn--primary" :disabled="!settingsDirty || mutationPending">
                    <span v-if="settingsSaving" class="material-symbols-rounded csm-spin">progress_activity</span>
                    {{ settingsSaving ? '保存中...' : '保存更改' }}
                  </button>
                </div>
              </form>
            </div>

            <div
              v-else
              id="csm-panel-order"
              role="tabpanel"
              aria-labelledby="csm-tab-order"
            >
              <div class="csm-card">
                <div class="csm-card__header">
                  <div>
                    <h2 class="csm-card__title">管理首页文章顺序</h2>
                    <p class="csm-card__desc">拖拽文章，或使用上下移按钮完成键盘与触摸排序。</p>
                  </div>
                  <button type="button" class="csm-btn csm-btn--outlined" :disabled="mutationPending || !sections.length" @click="resetArticleOrder">
                    <span class="material-symbols-rounded">restart_alt</span>
                    恢复默认排序
                  </button>
                </div>

                <div v-if="sections.length">
                  <div v-for="(sec, si) in sections" :key="sec.documentId" class="csm-order-section">
                    <div
                      class="csm-order-section__header"
                      :class="{ 'csm-order-section__header--selected': selectedOrderSectionId === sec.documentId }"
                      :draggable="!mutationPending && !settingsDirty"
                      @dragstart="onSectionDragStart($event, sec.documentId)"
                      @dragend="dragSectionId = ''"
                      @dragover.prevent="onSectionDragOver"
                      @drop.prevent="onSectionDrop($event, sec.documentId)"
                    >
                      <button
                        type="button"
                        class="csm-order-section__toggle"
                        :aria-expanded="expandedOrderSectionIds.has(sec.documentId)"
                        :aria-controls="`csm-order-articles-${sec.documentId}`"
                        @click="toggleOrderSection(sec.documentId)"
                      >
                        <span class="material-symbols-rounded csm-order-section__drag">drag_indicator</span>
                        <span class="csm-order-section__icon">{{ si + 1 }}</span>
                        <span class="csm-order-section__name">{{ sec.title || '（未命名）' }}</span>
                        <span class="csm-section-row__badge" :class="`csm-section-row__badge--${sec.headingLevel}`">
                          {{ sec.headingLevel === 'section-header' ? '主标题' : '子标题' }}
                        </span>
                        <span class="material-symbols-rounded csm-order-section__chevron" :class="{ 'csm-order-section__chevron--open': expandedOrderSectionIds.has(sec.documentId) }">chevron_right</span>
                      </button>
                      <div class="csm-order-section__actions">
                        <button type="button" class="csm-icon-btn" :disabled="mutationPending || settingsDirty || si === 0" :aria-label="`上移区块：${sec.title || '未命名'}`" title="上移区块" @click="moveSection(sec.documentId, -1)">
                          <span class="material-symbols-rounded">arrow_upward</span>
                        </button>
                        <button type="button" class="csm-icon-btn" :disabled="mutationPending || settingsDirty || si === sections.length - 1" :aria-label="`下移区块：${sec.title || '未命名'}`" title="下移区块" @click="moveSection(sec.documentId, 1)">
                          <span class="material-symbols-rounded">arrow_downward</span>
                        </button>
                      </div>
                    </div>

                    <div v-if="expandedOrderSectionIds.has(sec.documentId)" :id="`csm-order-articles-${sec.documentId}`" class="csm-order-articles">
                      <div v-if="resolveArticle(sec.featureArticle)?.documentId" class="csm-order-article csm-order-article--feature">
                        <span class="csm-order-article__num"><span class="material-symbols-rounded">star</span></span>
                        <span class="csm-order-article__thumb csm-order-article__thumb--feature"><span class="material-symbols-rounded">article</span></span>
                        <div class="csm-order-article__info">
                          <span class="csm-order-article__title">{{ resolveArticle(sec.featureArticle).title || '（未命名）' }}</span>
                          <span class="csm-order-article__date">{{ formatArticleDate(resolveArticle(sec.featureArticle)) }}</span>
                        </div>
                        <span class="csm-order-article__badge csm-order-article__badge--feature"><span class="material-symbols-rounded">star</span>置顶文章</span>
                      </div>

                      <div
                        v-for="(art, ai) in getRegularArticles(sec)"
                        :key="art.documentId"
                        class="csm-order-article"
                        :draggable="!mutationPending"
                        @dragstart="onArticleDragStart($event, sec.documentId, art.documentId)"
                        @dragend="clearArticleDrag"
                        @dragover.prevent="onArticleDragOver"
                        @drop.prevent.stop="onArticleDrop($event, sec.documentId, art.documentId)"
                      >
                        <span class="material-symbols-rounded csm-order-article__drag">drag_indicator</span>
                        <span class="csm-order-article__num">{{ ai + 1 }}</span>
                        <span class="csm-order-article__thumb"><span class="material-symbols-rounded">article</span></span>
                        <div class="csm-order-article__info">
                          <span class="csm-order-article__title">{{ art.title || '（未命名）' }}</span>
                          <span class="csm-order-article__date">{{ formatArticleDate(art) }}</span>
                        </div>
                        <div class="csm-order-article__actions">
                          <button type="button" class="csm-icon-btn" :disabled="mutationPending || ai === 0" :aria-label="`上移文章：${art.title || '未命名'}`" title="上移文章" @click="moveArticle(sec.documentId, art.documentId, -1)">
                            <span class="material-symbols-rounded">arrow_upward</span>
                          </button>
                          <button type="button" class="csm-icon-btn" :disabled="mutationPending || ai === getRegularArticles(sec).length - 1" :aria-label="`下移文章：${art.title || '未命名'}`" title="下移文章" @click="moveArticle(sec.documentId, art.documentId, 1)">
                            <span class="material-symbols-rounded">arrow_downward</span>
                          </button>
                          <button type="button" class="csm-icon-btn csm-icon-btn--remove" :disabled="mutationPending" :aria-label="`从区块中移除：${art.title || '未命名'}`" title="从区块中移除文章" @click="removeArticleFromSection(sec.documentId, art.documentId)">
                            <span class="material-symbols-rounded">close</span>
                          </button>
                        </div>
                      </div>

                      <div v-if="!resolveArticle(sec.featureArticle)?.documentId && !getRegularArticles(sec).length" class="csm-order-empty">
                        <span class="material-symbols-rounded">article</span>
                        <span>此区块暂无文章</span>
                      </div>

                      <div class="csm-order-add">
                        <label class="csm-field-label" :for="`csm-add-article-${sec.documentId}`">向此区块添加已发布文章</label>
                        <div class="csm-order-add__controls">
                          <select
                            :id="`csm-add-article-${sec.documentId}`"
                            class="csm-input csm-native-select"
                            v-model="addArticleSelections[sec.documentId]"
                            :disabled="mutationPending || !getAvailableArticlesForSection(sec).length"
                          >
                            <option value="">{{ getAvailableArticlesForSection(sec).length ? '选择文章' : '暂无可添加的文章' }}</option>
                            <option v-for="art in getAvailableArticlesForSection(sec)" :key="art.documentId" :value="art.documentId">{{ art.title || '（未命名）' }}</option>
                          </select>
                          <button type="button" class="csm-btn csm-btn--outlined csm-btn--sm" :disabled="mutationPending || !addArticleSelections[sec.documentId]" @click="addArticleToSection(sec.documentId, addArticleSelections[sec.documentId])">
                            <span class="material-symbols-rounded">add</span>
                            添加文章
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div v-else class="csm-empty">
                  <span class="material-symbols-rounded">dashboard</span>
                  <p>请先在“内容结构”中添加区块。</p>
                </div>
              </div>
            </div>
          </div>

          <aside class="csm-preview" :class="{ 'csm-preview--mobile': previewMode === 'mobile' }" aria-label="首页内容预览">
            <div class="csm-preview__header">
              <div>
                <h2 class="csm-preview__title">首页预览</h2>
                <p class="csm-preview__desc">展示当前已保存的首页内容</p>
              </div>
              <div class="csm-view-toggle" role="group" aria-label="预览宽度">
                <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'desktop' }" :aria-pressed="previewMode === 'desktop'" aria-label="桌面预览" title="桌面预览" @click="previewMode = 'desktop'"><span class="material-symbols-rounded">desktop_windows</span></button>
                <button type="button" class="csm-view-toggle__btn" :class="{ 'csm-view-toggle__btn--active': previewMode === 'mobile' }" :aria-pressed="previewMode === 'mobile'" aria-label="手机预览" title="手机预览" @click="previewMode = 'mobile'"><span class="material-symbols-rounded">phone_iphone</span></button>
              </div>
            </div>
            <div class="csm-preview__content">
              <div v-if="previewGroups.length" class="csm-preview__layout">
                <div class="csm-preview__main">
                  <section v-for="group in previewGroups" :key="group.id" class="csm-preview__group">
                    <h3 v-if="group.parent" class="csm-preview__group-title">{{ group.parent.title || '（未命名）' }}</h3>
                    <div v-for="sec in group.children" :key="sec.documentId" class="csm-preview__section">
                      <h4 class="csm-preview__section-title" :class="{ 'csm-preview__section-title--sub': sec.headingLevel !== 'section-header' }">{{ sec.title || '（未命名）' }}</h4>
                      <div v-if="sec._fa.documentId" class="csm-featured-card">
                        <div class="csm-featured-card__thumb"><span class="material-symbols-rounded">article</span></div>
                        <div class="csm-featured-card__body">
                          <span class="csm-preview-card__date">{{ formatArticleDate(sec._fa) }}</span>
                          <span class="csm-preview-card__title">{{ sec._fa.title || '（未命名）' }}</span>
                          <span v-if="sec._fa.description" class="csm-preview-card__desc">{{ sec._fa.description }}</span>
                        </div>
                      </div>
                      <div v-if="sec._ga.length" class="csm-grid-cards">
                        <div v-for="art in sec._ga" :key="art.documentId" class="csm-grid-card">
                          <div class="csm-grid-card__thumb"><span class="material-symbols-rounded">article</span></div>
                          <div class="csm-grid-card__body">
                            <span class="csm-preview-card__date">{{ formatArticleDate(art) }}</span>
                            <span class="csm-preview-card__title">{{ art.title || '（未命名）' }}</span>
                            <span v-if="art.description" class="csm-preview-card__desc">{{ art.description }}</span>
                          </div>
                        </div>
                      </div>
                      <div v-if="!sec._fa.documentId && !sec._ga.length" class="csm-preview__placeholder">
                        <span class="material-symbols-rounded">article</span>
                        <span>暂无文章</span>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
              <div v-else class="csm-preview__placeholder">
                <span class="material-symbols-rounded">dashboard</span>
                <span>添加区块后即可预览首页内容</span>
              </div>
            </div>
            <div class="csm-preview__footer">
              <span class="material-symbols-rounded">info</span>
              <span>排序操作自动保存；区块标题与显示设置需手动保存。</span>
            </div>
          </aside>
        </div>
      </template>
    </div>

    <md-dialog
      class="csm-delete-dialog"
      :open="showDeleteConfirm"
      aria-labelledby="csm-delete-title"
      @closed="closeDeleteDialog"
    >
      <div slot="headline" id="csm-delete-title" class="csm-dialog__title">确认删除区块</div>
      <div slot="content" class="csm-dialog__body">{{ deleteConfirmMessage }}</div>
      <div slot="actions" class="csm-dialog__actions">
        <button type="button" class="csm-btn csm-btn--outlined" @click="showDeleteConfirm = false">取消</button>
        <button type="button" class="csm-btn csm-btn--danger" @click="onConfirmDeleteSection">删除</button>
      </div>
    </md-dialog>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted } from 'vue'
import { cmListAll, cmCreate, cmUpdate, cmDelete, AuthExpiredError } from '@/services/articleService'
import { useAdminLoader } from '@/composables/useAdminLoader'
import { useAdminToast } from '@/composables/useAdminToast'
import '@material/web/progress/linear-progress'
import '@material/web/dialog/dialog'

const HS_UID = 'api::home-section.home-section'
const ART_UID = 'api::article.article'
const props = defineProps({ token: { type: String, required: true } })

const loader = useAdminLoader()
const { showToast } = useAdminToast()
const sections = ref([])
const allArticles = ref([])
const saving = ref(false)
const settingsSaving = ref(false)
const refreshing = ref(false)
const refreshError = ref('')
const activeTab = ref('structure')
const previewMode = ref('desktop')
const selectedSectionId = ref('')
const selectedOrderSectionId = ref('')
const expandedOrderSectionIds = ref(new Set())
const addArticleSelections = reactive({})
const settingsTitleInput = ref(null)

const tabs = [
  { key: 'structure', label: '内容结构' },
  { key: 'order', label: '文章排序' },
]

const settingsForm = reactive({
  title: '',
  headingLevel: 'sub-heading',
  sortOrder: 0,
  noJumplink: false,
  featureArticleDocId: '',
})
const settingsBaseline = ref('')

const mutationPending = computed(() => saving.value || settingsSaving.value || refreshing.value)
const selectedSection = computed(() => getSectionById(selectedSectionId.value))
const loadErrorMessage = computed(() => loader.loadError.value ? parseApiError(loader.loadError.value) : '')

function parseApiError(error) {
  if (error instanceof AuthExpiredError) return '登录已过期，请重新登录'
  const msg = error?.message || ''
  try {
    const parsed = JSON.parse(msg)
    if (parsed.error?.status === 401 || parsed.error?.name === 'UnauthorizedError') return '登录已过期，请重新登录'
    if (parsed.error?.message) return parsed.error.message
  } catch { /* 非 JSON 错误 */ }
  if (msg.includes('401') || msg.includes('Unauthorized')) return '登录已过期，请重新登录'
  if (msg.includes('429') || msg.includes('Too Many')) return '请求过于频繁，请稍后重试'
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return '网络连接失败，请检查网络'
  if (msg.toLowerCase().includes('timeout') || msg.includes('aborted')) return '请求超时，请稍后重试'
  return '操作失败，请稍后重试'
}

function getSectionById(documentId) {
  return sections.value.find(sec => sec.documentId === documentId) || null
}

function getDocumentId(value) {
  if (!value) return ''
  return typeof value === 'string' ? value : value.documentId || ''
}

function resolveArticle(articleOrRef) {
  const documentId = getDocumentId(articleOrRef)
  if (!documentId) return {}
  const known = allArticles.value.find(article => article.documentId === documentId)
  if (typeof articleOrRef === 'string') return known || {}
  return known ? { ...known, ...articleOrRef } : articleOrRef
}

function getRegularArticles(section) {
  if (!Array.isArray(section?.articles)) return []
  const featureId = getDocumentId(section.featureArticle)
  const seen = new Set(featureId ? [featureId] : [])
  const result = []
  for (const ref of section.articles) {
    const article = resolveArticle(ref)
    const documentId = article.documentId || getDocumentId(ref)
    if (!documentId || seen.has(documentId)) continue
    seen.add(documentId)
    result.push(article.documentId ? article : { ...article, documentId })
  }
  return result
}

function isPublished(article) {
  return article?.status === 'published' || article?.status === 'modified' || Boolean(article?.publishedAt)
}

const publishedArticles = computed(() => allArticles.value.filter(isPublished))

const featureArticleOptions = computed(() => {
  const options = [...publishedArticles.value]
  const currentId = settingsForm.featureArticleDocId
  if (currentId && !options.some(article => article.documentId === currentId)) {
    const current = allArticles.value.find(article => article.documentId === currentId)
    if (current) options.unshift(current)
  }
  return options.map(article => ({
    ...article,
    _optionLabel: `${article.title || '（未命名）'}${isPublished(article) ? '' : '（未发布）'}`,
  }))
})

const previewSections = computed(() => sections.value.map(section => ({
  ...section,
  _fa: resolveArticle(section.featureArticle),
  _ga: getRegularArticles(section),
})))

// 与公开首页一致：noJumplink 作为父标题，后续子标题归入同组。
const previewGroups = computed(() => {
  const groups = []
  let current = null
  for (const section of previewSections.value) {
    if (section.noJumplink) {
      if (current) groups.push(current)
      current = { id: `parent-${section.documentId}`, parent: section, children: [] }
    } else if (current?.parent && section.headingLevel !== 'section-header') {
      current.children.push(section)
    } else {
      if (current) groups.push(current)
      current = { id: `section-${section.documentId}`, parent: null, children: [section] }
    }
  }
  if (current) groups.push(current)
  return groups
})

function getArticleDate(article) {
  return article?.date || article?.publishedAt || article?.createdAt || ''
}

function formatArticleDate(article) {
  const value = getArticleDate(article)
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function sortSections(items) {
  return items
    .map((section, index) => ({ section, index }))
    .sort((a, b) => ((a.section.sortOrder ?? 0) - (b.section.sortOrder ?? 0)) || (a.index - b.index))
    .map(item => item.section)
}

function snapshotFromSection(section) {
  return {
    title: (section?.title || '').trim(),
    headingLevel: section?.headingLevel || 'sub-heading',
    sortOrder: Number(section?.sortOrder ?? 0),
    noJumplink: Boolean(section?.noJumplink),
    featureArticleDocId: getDocumentId(section?.featureArticle),
  }
}

function snapshotFromForm() {
  return {
    title: settingsForm.title.trim(),
    headingLevel: settingsForm.headingLevel,
    sortOrder: settingsForm.sortOrder,
    noJumplink: Boolean(settingsForm.noJumplink),
    featureArticleDocId: settingsForm.featureArticleDocId || '',
  }
}

const currentSettingsSnapshot = computed(() => selectedSection.value ? JSON.stringify(snapshotFromForm()) : '')
const settingsDirty = computed(() => Boolean(selectedSection.value) && currentSettingsSnapshot.value !== settingsBaseline.value)

function populateSettingsForm(section = selectedSection.value) {
  if (!section) {
    settingsForm.title = ''
    settingsForm.headingLevel = 'sub-heading'
    settingsForm.sortOrder = 0
    settingsForm.noJumplink = false
    settingsForm.featureArticleDocId = ''
    settingsBaseline.value = ''
    return
  }
  settingsForm.title = section.title || ''
  settingsForm.headingLevel = section.headingLevel || 'sub-heading'
  settingsForm.sortOrder = Number(section.sortOrder ?? 0)
  settingsForm.noJumplink = Boolean(section.noJumplink)
  settingsForm.featureArticleDocId = getDocumentId(section.featureArticle)
  settingsBaseline.value = JSON.stringify(snapshotFromSection(section))
}

function selectSection(documentId) {
  if (documentId === selectedSectionId.value) return
  if (settingsDirty.value) {
    showToast('当前区块有未保存更改，请先保存或放弃更改后再切换', 'info')
    return
  }
  selectedSectionId.value = documentId
  populateSettingsForm(getSectionById(documentId))
}

function closeSettings() {
  selectedSectionId.value = ''
  populateSettingsForm(null)
}

function onTabKeydown(event, index) {
  let nextIndex = null
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = tabs.length - 1
  if (nextIndex === null) return
  event.preventDefault()
  activeTab.value = tabs[nextIndex].key
  const buttons = event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')
  buttons?.[nextIndex]?.focus()
}

function applySections(items) {
  sections.value = sortSections(items)
  const ids = new Set(sections.value.map(section => section.documentId))
  expandedOrderSectionIds.value = new Set([...expandedOrderSectionIds.value].filter(id => ids.has(id)))
  if (selectedOrderSectionId.value && !ids.has(selectedOrderSectionId.value)) selectedOrderSectionId.value = ''
  for (const id of Object.keys(addArticleSelections)) {
    if (!ids.has(id)) delete addArticleSelections[id]
  }
  if (selectedSectionId.value && !ids.has(selectedSectionId.value)) closeSettings()
}

const HS_PARAMS = { pageSize: 100, sort: ['sortOrder:asc'], populate: '*' }
const ART_PARAMS = { pageSize: 100, sort: ['createdAt:desc'] }

async function fetchSections() {
  const { results } = await cmListAll(props.token, HS_UID, HS_PARAMS)
  return results
}

async function fetchAllData() {
  const [sectionResults, articleResponse] = await Promise.all([
    fetchSections(),
    cmListAll(props.token, ART_UID, ART_PARAMS),
  ])
  return { sections: sectionResults, articles: articleResponse.results }
}

async function loadAll() {
  refreshError.value = ''
  await loader.loadCustom(fetchAllData, result => {
    applySections(result.sections)
    allArticles.value = result.articles
  }, () => false)
}

async function reloadSections() {
  try {
    const results = await fetchSections()
    applySections(results)
    refreshError.value = ''
    return results
  } catch (error) {
    refreshError.value = parseApiError(error)
    throw error
  }
}

async function retryRefresh() {
  if (mutationPending.value) return
  refreshing.value = true
  try {
    await reloadSections()
    showToast('首页布局已刷新', 'success')
  } catch { /* 保留可见错误与重试入口 */ }
  finally { refreshing.value = false }
}

onMounted(loadAll)

function applySavedSettings(documentId, snapshot) {
  const feature = snapshot.featureArticleDocId ? resolveArticle(snapshot.featureArticleDocId) : null
  const next = sections.value.map(section => section.documentId === documentId ? {
    ...section,
    title: snapshot.title,
    headingLevel: snapshot.headingLevel,
    sortOrder: snapshot.sortOrder,
    noJumplink: snapshot.noJumplink,
    featureArticle: feature?.documentId ? feature : null,
  } : section)
  sections.value = sortSections(next)
}

async function saveSettings() {
  const targetId = selectedSectionId.value
  const section = getSectionById(targetId)
  if (!section || mutationPending.value) return
  if (!settingsForm.title.trim()) {
    showToast('请输入区块标题', 'error')
    settingsTitleInput.value?.focus()
    return
  }
  if (settingsForm.sortOrder === '' || !Number.isInteger(Number(settingsForm.sortOrder)) || Number(settingsForm.sortOrder) < 0) {
    showToast('排序必须是大于或等于 0 的整数', 'error')
    return
  }

  const snapshot = { ...snapshotFromForm(), sortOrder: Number(settingsForm.sortOrder) }
  const snapshotJson = JSON.stringify(snapshot)
  const oldFeatureId = getDocumentId(section.featureArticle)
  const payload = {
    title: snapshot.title,
    headingLevel: snapshot.headingLevel,
    sortOrder: snapshot.sortOrder,
    noJumplink: snapshot.noJumplink,
  }
  if (snapshot.featureArticleDocId && snapshot.featureArticleDocId !== oldFeatureId) {
    payload.featureArticle = { connect: [snapshot.featureArticleDocId] }
  } else if (!snapshot.featureArticleDocId && oldFeatureId) {
    payload.featureArticle = { disconnect: [{ documentId: oldFeatureId }] }
  }

  settingsSaving.value = true
  try {
    await cmUpdate(props.token, HS_UID, targetId, payload)
  } catch (error) {
    showToast(parseApiError(error), 'error')
    settingsSaving.value = false
    return
  }

  // 写入成功后立即更新基线；保存期间继续输入的内容仍保持脏状态。
  applySavedSettings(targetId, snapshot)
  if (selectedSectionId.value === targetId) settingsBaseline.value = snapshotJson

  try {
    await reloadSections()
    if (selectedSectionId.value === targetId && currentSettingsSnapshot.value === snapshotJson) {
      populateSettingsForm(getSectionById(targetId))
    }
    showToast('区块设置已保存', 'success')
  } catch {
    if (selectedSectionId.value === targetId && currentSettingsSnapshot.value === snapshotJson) {
      populateSettingsForm(getSectionById(targetId))
    }
    showToast('区块设置已保存，但列表刷新失败，请重新加载核对', 'info')
  } finally {
    settingsSaving.value = false
  }
}

async function onCreateSection() {
  if (mutationPending.value) return
  if (settingsDirty.value) {
    showToast('请先保存或放弃当前区块的更改', 'info')
    return
  }
  saving.value = true
  let created
  try {
    created = await cmCreate(props.token, HS_UID, {
      title: '新区块',
      headingLevel: 'sub-heading',
      noJumplink: false,
      sortOrder: sections.value.length,
    })
  } catch (error) {
    showToast(parseApiError(error), 'error')
    saving.value = false
    return
  }

  const createdId = created?.documentId || ''
  if (createdId && !getSectionById(createdId)) {
    applySections([...sections.value, {
      title: '新区块',
      headingLevel: 'sub-heading',
      noJumplink: false,
      sortOrder: sections.value.length,
      articles: [],
      featureArticle: null,
      ...created,
    }])
  }

  try {
    await reloadSections()
    if (createdId && getSectionById(createdId)) selectSection(createdId)
    showToast('区块已创建', 'success')
  } catch {
    if (createdId && getSectionById(createdId)) selectSection(createdId)
    showToast('区块已创建，但列表刷新失败，请重新加载核对', 'info')
  } finally {
    saving.value = false
  }
}

const showDeleteConfirm = ref(false)
const deleteConfirmMessage = ref('')
const pendingDeleteId = ref('')

function onRemoveSection(documentId) {
  const section = getSectionById(documentId)
  if (!section || mutationPending.value) return
  pendingDeleteId.value = documentId
  deleteConfirmMessage.value = `确定删除区块“${section.title || '（未命名）'}”吗？此操作不会删除区块内的文章。`
  showDeleteConfirm.value = true
}

function closeDeleteDialog() {
  showDeleteConfirm.value = false
  pendingDeleteId.value = ''
}

async function onConfirmDeleteSection() {
  const documentId = pendingDeleteId.value
  showDeleteConfirm.value = false
  pendingDeleteId.value = ''
  if (!documentId) return
  await doRemoveSection(documentId)
}

async function doRemoveSection(documentId) {
  if (!getSectionById(documentId) || mutationPending.value) return
  saving.value = true
  try {
    await cmDelete(props.token, HS_UID, documentId)
  } catch (error) {
    showToast(parseApiError(error), 'error')
    saving.value = false
    return
  }

  applySections(sections.value.filter(section => section.documentId !== documentId))
  try {
    await reloadSections()
    showToast('区块已删除', 'success')
  } catch {
    showToast('区块已删除，但列表刷新失败，请重新加载核对', 'info')
  } finally {
    saving.value = false
  }
}

function toggleOrderSection(documentId) {
  const next = new Set(expandedOrderSectionIds.value)
  if (next.has(documentId)) next.delete(documentId)
  else next.add(documentId)
  expandedOrderSectionIds.value = next
  selectedOrderSectionId.value = documentId
}

function getAvailableArticlesForSection(section) {
  const existingIds = new Set(section.articles?.map(getDocumentId).filter(Boolean) || [])
  const featureId = getDocumentId(section.featureArticle)
  if (featureId) existingIds.add(featureId)
  return publishedArticles.value.filter(article => !existingIds.has(article.documentId))
}

async function persistArticleList(documentId, nextArticles, successMessage) {
  const section = getSectionById(documentId)
  if (!section || mutationPending.value) return false
  const articleIds = nextArticles.map(article => ({ documentId: getDocumentId(article) })).filter(item => item.documentId)
  saving.value = true
  try {
    await cmUpdate(props.token, HS_UID, documentId, { articles: { set: articleIds } })
  } catch (error) {
    showToast(parseApiError(error), 'error')
    saving.value = false
    return false
  }

  sections.value = sections.value.map(item => item.documentId === documentId ? { ...item, articles: nextArticles } : item)
  try {
    await reloadSections()
    showToast(successMessage, 'success')
  } catch {
    showToast(`${successMessage}，但列表刷新失败，请重新加载核对`, 'info')
  } finally {
    saving.value = false
  }
  return true
}

async function addArticleToSection(documentId, articleId) {
  const section = getSectionById(documentId)
  const article = resolveArticle(articleId)
  if (!section || !article?.documentId || mutationPending.value) return
  const current = getRegularArticles(section)
  if (current.some(item => item.documentId === articleId)) {
    showToast('该文章已在此区块中', 'info')
    return
  }
  const succeeded = await persistArticleList(documentId, [...current, article], '文章已添加到区块')
  if (succeeded) addArticleSelections[documentId] = ''
}

async function removeArticleFromSection(documentId, articleId) {
  const section = getSectionById(documentId)
  if (!section || mutationPending.value) return
  const next = getRegularArticles(section).filter(article => article.documentId !== articleId)
  await persistArticleList(documentId, next, '文章已从区块中移除')
}

function getArticleTimestamp(article) {
  const time = new Date(getArticleDate(article)).getTime()
  return Number.isFinite(time) ? time : 0
}

async function runSequentialUpdates(updates, onSuccess) {
  let completed = 0
  for (const update of updates) {
    try {
      await cmUpdate(props.token, HS_UID, update.documentId, update.payload)
      completed++
      onSuccess?.(update)
    } catch (error) {
      return { completed, total: updates.length, error }
    }
  }
  return { completed, total: updates.length, error: null }
}

async function reportPartialBatch(label, result) {
  let refreshed = false
  try {
    await reloadSections()
    refreshed = true
  } catch { /* refreshError 已提供重试入口 */ }
  const detail = refreshed ? '已重新加载服务端数据' : '列表刷新失败，请重新加载核对'
  showToast(`${label}未全部保存（${result.completed}/${result.total}），${detail}`, 'error')
}

async function resetArticleOrder() {
  if (mutationPending.value) return
  const updates = []
  for (const section of sections.value) {
    const current = getRegularArticles(section)
    if (current.length < 2) continue
    const sorted = [...current].sort((a, b) => getArticleTimestamp(b) - getArticleTimestamp(a) || a.documentId.localeCompare(b.documentId))
    if (sorted.map(article => article.documentId).join('|') === current.map(article => article.documentId).join('|')) continue
    updates.push({
      documentId: section.documentId,
      payload: { articles: { set: sorted.map(article => ({ documentId: article.documentId })) } },
      articles: sorted,
    })
  }
  if (!updates.length) {
    showToast('文章已经按默认顺序排列', 'info')
    return
  }

  saving.value = true
  const result = await runSequentialUpdates(updates, update => {
    sections.value = sections.value.map(section => section.documentId === update.documentId ? { ...section, articles: update.articles } : section)
  })
  if (result.error) {
    await reportPartialBatch('默认排序', result)
  } else {
    try {
      await reloadSections()
      showToast('已按文章日期从新到旧恢复默认顺序', 'success')
    } catch {
      showToast('默认排序已保存，但列表刷新失败，请重新加载核对', 'info')
    }
  }
  saving.value = false
}

let dragSectionId = ''

function onSectionDragStart(event, documentId) {
  if (mutationPending.value || settingsDirty.value) {
    event.preventDefault()
    return
  }
  dragSectionId = documentId
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', 'home-section')
  }
}

function onSectionDragOver(event) {
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
}

async function onSectionDrop(event, targetId) {
  const sourceId = dragSectionId
  dragSectionId = ''
  if (sourceId) await reorderSections(sourceId, targetId)
}

async function moveSection(documentId, direction) {
  const index = sections.value.findIndex(section => section.documentId === documentId)
  const target = sections.value[index + direction]
  if (index < 0 || !target) return
  await reorderSections(documentId, target.documentId)
}

async function reorderSections(sourceId, targetId) {
  if (mutationPending.value || sourceId === targetId) return
  if (settingsDirty.value) {
    showToast('请先保存或放弃当前区块的更改', 'info')
    return
  }
  const previous = sections.value
  const fromIndex = previous.findIndex(section => section.documentId === sourceId)
  const targetIndex = previous.findIndex(section => section.documentId === targetId)
  if (fromIndex < 0 || targetIndex < 0) return

  const reordered = [...previous]
  const [moved] = reordered.splice(fromIndex, 1)
  reordered.splice(targetIndex, 0, moved)
  const next = reordered.map((section, index) => ({ ...section, sortOrder: index }))
  const updates = next
    .filter(section => previous.find(item => item.documentId === section.documentId)?.sortOrder !== section.sortOrder)
    .map(section => ({ documentId: section.documentId, payload: { sortOrder: section.sortOrder } }))

  saving.value = true
  const result = await runSequentialUpdates(updates)
  if (result.error) {
    await reportPartialBatch('区块顺序', result)
  } else {
    sections.value = next
    try {
      await reloadSections()
      showToast('区块顺序已更新', 'success')
    } catch {
      showToast('区块顺序已保存，但列表刷新失败，请重新加载核对', 'info')
    }
  }
  saving.value = false
}

const dragArticle = reactive({ sectionId: '', articleId: '' })

function clearArticleDrag() {
  dragArticle.sectionId = ''
  dragArticle.articleId = ''
}

function onArticleDragStart(event, sectionId, articleId) {
  if (mutationPending.value) {
    event.preventDefault()
    return
  }
  dragArticle.sectionId = sectionId
  dragArticle.articleId = articleId
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', 'home-article')
  }
}

function onArticleDragOver(event) {
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
}

async function onArticleDrop(event, targetSectionId, targetArticleId) {
  const { sectionId, articleId } = dragArticle
  clearArticleDrag()
  if (sectionId !== targetSectionId || !articleId || articleId === targetArticleId || mutationPending.value) return
  const section = getSectionById(sectionId)
  const current = getRegularArticles(section)
  const fromIndex = current.findIndex(article => article.documentId === articleId)
  const targetIndex = current.findIndex(article => article.documentId === targetArticleId)
  if (fromIndex < 0 || targetIndex < 0) return
  const reordered = [...current]
  const [moved] = reordered.splice(fromIndex, 1)
  reordered.splice(targetIndex, 0, moved)
  await persistArticleList(sectionId, reordered, '文章顺序已更新')
}

async function moveArticle(sectionId, articleId, direction) {
  const section = getSectionById(sectionId)
  const current = getRegularArticles(section)
  const index = current.findIndex(article => article.documentId === articleId)
  const targetIndex = index + direction
  if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return
  const reordered = [...current]
  const [moved] = reordered.splice(index, 1)
  reordered.splice(targetIndex, 0, moved)
  await persistArticleList(sectionId, reordered, '文章顺序已更新')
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
  animation: skeleton-shimmer 1.5s linear infinite;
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

/* ======== 首页布局工作流：加载、操作与响应式补全 ======== */
.csm-skeleton-layout {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(280px, 3fr);
  gap: 24px;
  margin-top: 24px;
}

.csm-load-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 64px 24px;
  border: 1px dashed var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-medium);
  text-align: center;
  color: var(--md-sys-color-on-surface-variant);
}

.csm-load-state__icon { font-size: 40px; }
.csm-load-state h2 { margin: 0; color: var(--md-sys-color-on-surface); font-size: 20px; }
.csm-load-state p { margin: 0 0 8px; }

.csm-refresh-notice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--md-sys-shape-corner-medium);
  background: var(--md-sys-color-error-container);
  color: var(--md-sys-color-on-error-container);
}

.csm-refresh-notice > .material-symbols-rounded { font-size: 24px; }
.csm-refresh-notice strong { display: block; margin-bottom: 2px; }
.csm-refresh-notice p { margin: 0; font-size: 13px; line-height: 1.5; }

.csm-section-row { cursor: default; }
.csm-section-row__select {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 40px;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.csm-section-row__top { flex-wrap: wrap; min-width: 0; }
.csm-section-row__name { min-width: 0; overflow-wrap: anywhere; }
.csm-section-row__actions,
.csm-order-section__actions,
.csm-order-article__actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.csm-icon-btn:disabled { opacity: 0.38; cursor: not-allowed; }
.csm-icon-btn--remove { opacity: 1; }

.csm-order-section__toggle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 40px;
  padding: 0;
  border: 0;
  border-radius: var(--md-sys-shape-corner-small);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.csm-order-section__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.csm-order-article__num .material-symbols-rounded { font-size: 14px; }
.csm-order-add { padding-top: 16px; }
.csm-order-add .csm-field-label { display: block; }
.csm-order-add__controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.csm-native-select { min-width: 0; cursor: pointer; }
.csm-native-select:disabled { opacity: 0.38; cursor: not-allowed; }
.csm-field-group--full { grid-column: 1 / -1; }
.csm-settings-card { margin-top: 16px; }

.csm-section-row__select:focus-visible,
.csm-order-section__toggle:focus-visible,
.csm-add-cta:focus-visible,
.csm-tab:focus-visible,
.csm-native-select:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 2px;
}

.csm-input:focus { box-shadow: none; }
.csm-input:focus-visible {
  outline: 2px solid var(--md-sys-color-primary);
  outline-offset: 1px;
}

.csm-preview__group + .csm-preview__group {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--md-sys-color-outline-variant);
}

.csm-preview__group-title {
  margin: 0;
  color: var(--md-sys-color-on-surface);
  font-family: 'Google Sans', 'Noto Sans SC', sans-serif;
  font-size: 20px;
  line-height: 28px;
}

.csm-delete-dialog {
  width: min(420px, calc(100vw - 48px));
  max-width: calc(100vw - 48px);
}

.csm-spin { animation: spin 1s linear infinite; }

@media (max-width: 1024px) {
  .csm-skeleton-layout { grid-template-columns: 1fr; }
  .csm-main,
  .csm-preview { width: 100%; box-sizing: border-box; }
}

@media (max-width: 640px) {
  .csm { padding: 16px 12px; }
  .csm-tabs { overflow-x: auto; }
  .csm-card,
  .csm-preview { padding: 16px; }
  .csm-section-row { gap: 4px; padding: 8px; }
  .csm-section-row__select { gap: 8px; }
  .csm-section-row__top { gap: 4px; }
  .csm-order-section__header { gap: 4px; padding: 8px; }
  .csm-order-section__toggle { gap: 6px; }
  .csm-order-articles { padding-left: 0; }
  .csm-order-article { flex-wrap: wrap; padding: 10px 12px; }
  .csm-order-article__actions {
    flex-basis: 100%;
    justify-content: flex-end;
    padding-top: 4px;
  }
  .csm-order-add__controls { grid-template-columns: 1fr; }
  .csm-order-add__controls .csm-btn { width: 100%; }
  .csm-preview__header { flex-wrap: wrap; gap: 12px; }
  .csm-grid-cards { grid-template-columns: 1fr !important; }
  .csm-refresh-notice { grid-template-columns: auto minmax(0, 1fr); }
  .csm-refresh-notice .csm-btn { grid-column: 1 / -1; justify-self: start; }
  .csm-form-actions { flex-wrap: wrap; }
  .csm-load-state { padding: 48px 16px; }
}

@media (max-width: 480px) {
  .csm-section-row__select .csm-section-row__badge,
  .csm-order-section__toggle > .csm-section-row__badge,
  .csm-order-section__toggle > .csm-order-section__drag { display: none; }
  .csm-order-section__name { flex: 1; }
  .csm-order-section__chevron { margin-left: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .csm,
  .csm * {
    scroll-behavior: auto !important;
    animation: none !important;
    transition: none !important;
  }
}
</style>

<style>
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
