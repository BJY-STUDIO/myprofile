/**
 * 文章数据统一访问层
 *
 * 支持两种数据源模式：
 *   - auto（默认）：优先从 Strapi API 获取，不可达时回退到本地
 *   - local：仅使用 import.meta.glob 自动发现 src/articles/ 下的 .js 文件
 *   - api：仅从 Strapi API 获取
 *
 * 配置方式：
 *   环境变量 VITE_ARTICLE_SOURCE=auto|local|api
 *   环境变量 VITE_API_BASE_URL=http://localhost:1337/api
 *
 * 公共 API 使用 GraphQL（精确字段选择，避免 over-fetching）：
 *   POST /graphql
 *   → { data: { articles: [...], homeSections: [...], navItems: [...] } }
 *
 * 管理 API 仍使用 REST content-manager endpoints：
 *   GET/POST/PUT/DELETE /content-manager/collection-types/{uid}/...
 *
 * 内部统一格式：
 *   ArticleMeta {
 *     slug: string
 *     title: string
 *     description: string
 *     date: string          // 'Jul 1, 2026' 格式
 *     icon?: string
 *     authors: { name: string, role: string, avatar?: string }[]
 *     tags?: string[]
 *   }
 *
 *   ArticleDetail extends ArticleMeta {
 *     content?: string      // HTML 字符串（v-html 渲染）
 *     contentComponent?: Component  // 本地交互式组件（优先于 content）
 *   }
 */

import { defineAsyncComponent } from 'vue'
import { marked, Renderer } from 'marked'
import hljs from 'highlight.js/lib/core'
import { highlightWithLezer, isLezerSupported } from './lezerHighlight.js'

// 按需注册 highlight.js 语言（仅 Lezer 不支持的语言）
// Lezer 支持：javascript, js, typescript, ts, html, css, json, python, py, java, xml
// hljs 保留：bash, shell, yaml, yml, sql（Lezer 无对应语法包）
import bash from 'highlight.js/lib/languages/bash'
import sql from 'highlight.js/lib/languages/sql'
import yaml from 'highlight.js/lib/languages/yaml'
import shell from 'highlight.js/lib/languages/shell'

hljs.registerLanguage('bash', bash)
hljs.registerLanguage('shell', shell)
hljs.registerLanguage('sh', shell)
hljs.registerLanguage('sql', sql)
hljs.registerLanguage('yaml', yaml)
hljs.registerLanguage('yml', yaml)

// ===== hljs → CodeMirror token 类名映射 =====
// M3 官方使用 CodeMirror 的 cm-s-neo 主题，token 类名为 cm-variable / cm-keyword 等
// highlight.js 使用 hljs-title / hljs-keyword 等，需要映射以复用现有 CSS
const hljsToCm = {
  'hljs-keyword': 'cm-keyword',
  'hljs-built_in': 'cm-variable',
  'hljs-type': 'cm-variable',
  'hljs-literal': 'cm-atom',
  'hljs-number': 'cm-number',
  'hljs-operator': 'cm-operator',
  'hljs-punctuation': 'cm-operator',
  'hljs-property': 'cm-property',
  'hljs-title': 'cm-property',
  'hljs-title class_': 'cm-variable',
  'hljs-title function_': 'cm-variable',
  'hljs-class': 'cm-variable',
  'hljs-function': 'cm-variable',
  'hljs-variable': 'cm-variable',
  'hljs-variable language_': 'cm-variable',
  'hljs-variable constant_': 'cm-number',
  'hljs-symbol': 'cm-number',
  'hljs-attr': 'cm-property',
  'hljs-attribute': 'cm-property',
  'hljs-selector-tag': 'cm-tag',
  'hljs-selector-class': 'cm-variable',
  'hljs-selector-id': 'cm-variable',
  'hljs-selector-attr': 'cm-property',
  'hljs-name': 'cm-tag',
  'hljs-tag': 'cm-tag',
  'hljs-subst': 'cm-variable',
  'hljs-template-tag': 'cm-keyword',
  'hljs-template-variable': 'cm-variable',
  'hljs-comment': 'cm-comment',
  'hljs-doctag': 'cm-comment',
  'hljs-meta': 'cm-comment',
  'hljs-string': 'cm-string',
  'hljs-regexp': 'cm-string',
  'hljs-addition': 'cm-string',
  'hljs-deletion': 'cm-string',
  'hljs-params': 'cm-variable',
  'hljs-section': 'cm-keyword',
  'hljs-link': 'cm-string',
}

/**
 * 将 highlight.js 输出的 HTML 中的 hljs-* 类名替换为 cm-* 类名
 * hljs 输出格式: <span class="hljs-keyword">const</span>
 * 目标格式: <span class="cm-keyword">const</span>
 */
function remapHljsToCm(html) {
  return html.replace(/class="([^"]*hljs[^"]*)"/g, (match, classList) => {
    const classes = classList.split(/\s+/)
    const mapped = classes.map(cls => hljsToCm[cls] || cls)
    // 去重并过滤掉残留的 hljs-* 类
    const unique = [...new Set(mapped.filter(c => !c.startsWith('hljs')))]
    return unique.length > 0 ? `class="${unique.join(' ')}"` : ''
  })
}

// ===== bash/shell 后处理器 — 增强 hljs 不擅长的场景 =====
// 问题：hljs bash 模式的不足：
//   1. curl -d '{...}' 内的 JSON 全部归为"字符串"
//   2. 现代 CLI 命令（npm, git, curl, docker 等）不被识别
//   3. -x / --xxx 形式的 flag 参数无着色
//   4. 裸 URL（含 postgresql:// 等非 HTTP 协议）无着色
// 方案：hljs.highlight() 输出后，对 bash/shell 结果做二次处理
function enhanceBashHighlighting(html) {
  let result = html

  // ① 重新着色 bash 单引号字符串内的 JSON
  // 模式：<span class="hljs-string">&#x27;{ ... }&#x27;</span>
  result = result.replace(
    /<span class="hljs-string">&#x27;(\{[\s\S]*?\})&#x27;<\/span>/g,
    (_match, jsonEncoded) => {
      const decoded = decodeHtmlEntities(jsonEncoded)
      try {
        JSON.parse(decoded)
        const jsonHL = hljs.highlight(decoded, { language: 'json' }).value
        return `'${jsonHL}'`
      } catch {
        return _match
      }
    }
  )

  // ② 重新着色 bash 双引号字符串内的 JSON
  // 模式：<span class="hljs-string">&quot;{ ... }&quot;</span>
  result = result.replace(
    /<span class="hljs-string">&quot;(\{[\s\S]*?\})&quot;<\/span>/g,
    (_match, jsonEncoded) => {
      const decoded = decodeHtmlEntities(jsonEncoded)
      try {
        JSON.parse(decoded)
        const jsonHL = hljs.highlight(decoded, { language: 'json' }).value
        return `"${jsonHL}"`
      } catch {
        return _match
      }
    }
  )

  // ③④ 对 span 外部的文本节点做增强：命令着色 + flag 着色 + URL 着色
  // 方案：按 <span>/<span/> 标签拆分 HTML，仅在 depth=0 的文本节点中处理
  // hljs-built_in 映射为 cm-variable（命令），hljs-attr 映射为 cm-property（flag）
  const DEV_COMMANDS = [
    // 多部分命令需排最前（最长优先匹配，避免 docker-compose 只匹配到 docker）
    'docker-compose', 'apt-get',
    // Node.js / JS ecosystem
    'npm', 'npx', 'yarn', 'pnpm', 'bun', 'deno', 'node',
    // Git / VCS
    'git', 'svn', 'hg',
    // Network
    'curl', 'wget', 'ssh', 'scp', 'rsync', 'ping', 'nc',
    // Docker / containers
    'docker', 'podman', 'kubectl', 'helm',
    // Python
    'python', 'python3', 'pip', 'pip3', 'conda', 'poetry', 'uv',
    // Build tools
    'make', 'cmake', 'gradle', 'mvn', 'cargo', 'rustc',
    // Cloud / infra
    'aws', 'gcloud', 'az', 'terraform', 'ansible', 'vagrant',
    // Package managers (system)
    'apt', 'yum', 'dnf', 'brew', 'pacman', 'apk',
    // Other dev tools
    'jq', 'yq', 'rg', 'fd', 'bat', 'exa', 'eza', 'fzf',
    'tsc', 'eslint', 'prettier', 'vite', 'webpack', 'rollup',
    'rails', 'bundle', 'gem', 'go',
  ]
  // 按长度降序排列，确保 docker-compose 优先于 docker 匹配
  DEV_COMMANDS.sort((a, b) => b.length - a.length)

  // 命令正则：(^|[\s/]) = 左边界（行首或空白）；lookahead = 右边界（空白或 shell 元字符）
  const commandPattern = new RegExp(
    `(^|[\\s/])(${DEV_COMMANDS.join('|')})(?=[\\s&|;>($"\`']|$)`, 'g'
  )
  // flag 正则：-x 或 --xxx（前面必须是空白或行首/左括号）
  const flagPattern = /(?:^|[\s(])(-{1,2}[a-zA-Z][\w-]*)/g
  // URL 正则
  const urlPattern = /[a-z][a-z0-9+.-]*:\/\/[^\s<"'\\]+/g

  const TAG_RE = /(<\/?span[^>]*>)/g
  const parts = result.split(TAG_RE)
  let depth = 0
  result = parts.map(part => {
    if (part.match(/^<span[^>]*>$/)) {
      depth++
      return part
    }
    if (part.match(/^<\/span>$/)) {
      depth--
      return part
    }
    if (depth > 0) {
      // 在 span 内部 — 不做增强
      return part
    }
    // depth=0 — 文本节点，依次增强
    // 先标记 URL（避免 URL 中的 - 被误匹配为 flag）
    part = part.replace(urlPattern, url => `<span class="hljs-link">${url}</span>`)
    // 标记 flag
    part = part.replace(flagPattern, (m, flag) => m.replace(flag, `<span class="hljs-attr">${flag}</span>`))
    // 标记命令（保留前缀空白/斜杠）
    part = part.replace(commandPattern, (_m, prefix, cmd) => `${prefix}<span class="hljs-built_in">${cmd}</span>`)
    return part
  }).join('')

  return result
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
}

// ===== 配置 =====
const ARTICLE_SOURCE = import.meta.env.VITE_ARTICLE_SOURCE || 'auto'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:1337/api').replace(/\/$/, '')

// ===== 日期格式化：ISO → 'Jul 1, 2026' =====
function formatDate(isoString) {
  if (!isoString) return ''
  const d = new Date(isoString)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

// ===== Markdown → HTML（使用 marked，自定义 renderer 匹配 M3 结构） =====

const m3Renderer = new Renderer()

m3Renderer.heading = function(text, level, raw) {
  // 兼容不同 marked 版本的参数格式：
  // - marked v12 CJS: heading(text: string, level: number, raw: string)
  // - marked v13+ (Vite 预构建可能使用更高版本): heading({text, depth, raw})
  let headingText, headingLevel
  if (typeof text === 'object' && text !== null) {
    // 对象参数格式（marked v13+）
    headingText = text.text
    headingLevel = text.depth
  } else {
    // 位置参数格式（marked v12）
    headingText = text
    headingLevel = level
  }

  if (headingLevel === 2) {
    const id = headingText.toLowerCase().replace(/[^\w\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '')
    return `<div class="block" id="${id}"><div class="copy-button-container focusable"><div class="material-symbols-rounded copy-button" role="button" tabindex="0" aria-label="copy link to ${headingText} section">link</div><div class="copy-button-background"></div><div class="tooltip"><span class="deactivated">Copy link</span><span aria-live="polite" class="activated">Link copied</span></div></div><div class="scroll-target"></div><div class="text-chunk"><h2 class="linkable" tabindex="-1">${headingText}</h2></div></div>`
  }
  return `<h${headingLevel}>${headingText}</h${headingLevel}>`
}

m3Renderer.code = function(code, infostring, escaped) {
  // 兼容不同 marked 版本的参数格式：
  // - marked v12 CJS: code(code, infostring, escaped)
  // - marked v13+: code({text, lang, escaped})
  let codeText, lang
  if (typeof code === 'object' && code !== null) {
    codeText = code.text
    lang = code.lang
  } else {
    codeText = code
    lang = infostring
  }

  let highlighted
  const isBashLike = lang === 'bash' || lang === 'shell' || lang === 'sh'

  // ① 优先使用 Lezer 高亮（JS/TS/HTML/CSS/JSON/Python/Java/XML/Markdown）
  if (lang && isLezerSupported(lang)) {
    const lezerResult = highlightWithLezer(codeText, lang)
    if (lezerResult !== null) {
      highlighted = lezerResult
      // 按行拆分并包裹在 <pre class="CodeMirror-line"> 中
      const lines = highlighted.trimEnd().split('\n')
      const preLines = lines.map(line => `<pre class="CodeMirror-line"><span role="presentation" style="padding-right: 0.1px;">${line || ' '}</span></pre>`).join('')
      return `<mio-code-snippet><div class="mio-code-snippet__container"><div class="CodeMirror cm-s-neo CodeMirror-wrap" translate="no"><div class="CodeMirror-scroll"><div class="CodeMirror-sizer"><div class="CodeMirror-lines"><div class="CodeMirror-code">${preLines}</div></div></div></div></div></div></mio-code-snippet>`
    }
    // Lezer 失败 → 回退到 hljs
  }

  // ② bash/shell → hljs + enhanceBashHighlighting + remapHljsToCm
  // ③ 其他 → hljs + remapHljsToCm（后备）
  if (lang && hljs.getLanguage(lang)) {
    try {
      highlighted = hljs.highlight(codeText, { language: lang }).value
      // bash/shell 后处理：增强 JSON 内嵌着色和命令标记
      if (isBashLike) {
        highlighted = enhanceBashHighlighting(highlighted)
      }
    } catch {
      highlighted = codeText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
    }
  } else {
    // 无语言标识或不支持的语言，尝试自动检测
    try {
      highlighted = hljs.highlightAuto(codeText).value
    } catch {
      highlighted = codeText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
    }
  }

  // 将 hljs-* 类名映射为 CodeMirror cm-* 类名
  const remapped = remapHljsToCm(highlighted)
  // 按行拆分并包裹在 <pre class="CodeMirror-line"> 中
  const lines = remapped.trimEnd().split('\n')
  const preLines = lines.map(line => `<pre class="CodeMirror-line"><span role="presentation" style="padding-right: 0.1px;">${line || ' '}</span></pre>`).join('')
  return `<mio-code-snippet><div class="mio-code-snippet__container"><div class="CodeMirror cm-s-neo CodeMirror-wrap" translate="no"><div class="CodeMirror-scroll"><div class="CodeMirror-sizer"><div class="CodeMirror-lines"><div class="CodeMirror-code">${preLines}</div></div></div></div></div></div></mio-code-snippet>`
}

// ===== 表格渲染器 — 对照 M3 博客 mio-table 结构 =====
// M3 官方结构: <div class="mio-table"><div class="mdc-data-table table-wrapper"><table class="mdc-data-table__table">...
// table-wrapper: border 1px solid surface-variant, border-radius 24px, overflow-x auto
// td: padding 16px 24px, border-top 1px solid surface-variant, border-right 1px solid surface-variant
// 首行无 border-top, 末列无 border-right
m3Renderer.table = function(header, body) {
  // 兼容 marked v12 (header, body) 和 marked v13+ ({header, body})
  let headerContent, bodyContent
  if (typeof header === 'object' && header !== null && !Array.isArray(header)) {
    headerContent = header.header || ''
    bodyContent = header.body || ''
  } else {
    headerContent = header || ''
    bodyContent = body || ''
  }
  // marked v12 headerContent 不含 <thead> 包装，需显式添加
  const thead = headerContent ? `<thead>${headerContent}</thead>` : ''
  return `<div class="mio-table"><div class="table-wrapper"><table>${thead}${bodyContent}</table></div></div>`
}

// mio-image-elem：图片 figure 组件
// M3 官方博客结构：mio-image-elem > mio-figure > figure > div.bordered + figcaption > span.caption
// Markdown 语法：![caption](url) 或 ![caption](url "title")
m3Renderer.image = function(href, title, text) {
  // 兼容 marked v12 (href, title, text) 和 marked v13+ ({href, title, text})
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
  return `<div class="mio-image-elem">\n    <figure>\n      <div class="bordered">\n        <img data-src="${src}" alt="${displayCaption}" decoding="async">\n      </div>${figcaption}\n    </figure>\n  </div>`
}

marked.use({ renderer: m3Renderer })

function markdownToHtml(md) {
  if (!md) return ''
  return marked.parse(md)
}

// ===== Local 模式：import.meta.glob 自动发现 =====

let _localArticles = null
let _localSortedSlugs = null
let _localDefaultSlug = null

function getLocalArticles() {
  if (_localArticles) return _localArticles

  const rawModules = import.meta.glob('../articles/*.js', { eager: true })
  const articles = {}

  for (const path in rawModules) {
    if (path === '../articles/index.js') continue
    const mod = rawModules[path]
    if (mod.default && mod.default.slug) {
      const article = { ...mod.default }
      if (typeof article.contentComponent === 'function') {
        article.contentComponent = defineAsyncComponent(article.contentComponent)
      }
      // 本地文章的 content 是 Markdown 字符串，需转为 HTML
      if (article.content && !article.contentFormat && !article.contentComponent) {
        article.content = markdownToHtml(article.content)
        article.contentFormat = 'html'
      }
      articles[article.slug] = article
    }
  }

  _localArticles = articles
  _localSortedSlugs = Object.values(articles)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .map(a => a.slug)
  _localDefaultSlug = _localSortedSlugs[0] || Object.keys(articles)[0]

  return _localArticles
}

// ===== Strapi API 映射 =====

/**
 * 将 Strapi v5 文章对象映射为内部 ArticleMeta/ArticleDetail 格式
 */
function mapStrapiArticle(strapiArticle, includeContent = false) {
  if (!strapiArticle) return null

  const result = {
    slug: strapiArticle.slug || '',
    title: strapiArticle.title || '',
    description: strapiArticle.description || '',
    date: formatDate(strapiArticle.date || strapiArticle.publishedAt || strapiArticle.createdAt),
    icon: 'article',
    tags: strapiArticle.tags || [],
    showUpNext: strapiArticle.showUpNext !== false,
    relatedArticles: [],
    authors: [],
  }

  // 作者映射
  if (strapiArticle.author) {
    result.authors = [{
      name: strapiArticle.author.name || 'Unknown',
      role: strapiArticle.author.role || '',
      avatar: strapiArticle.author.avatar?.url || '',
    }]
  }

  // 关联文章映射（json 字段存储 slug 数组，如 ["slug-1", "slug-2"]）
  if (Array.isArray(strapiArticle.relatedArticles) && strapiArticle.relatedArticles.length > 0) {
    result.relatedArticles = strapiArticle.relatedArticles.map(a => {
      if (typeof a === 'object' && a !== null) {
        // 兼容：万一返回的是对象格式
        return {
          slug: a.slug || '',
          title: a.title || '',
          description: a.description || '',
          date: formatDate(a.date || a.publishedAt || a.createdAt),
        }
      }
      // 标准情况：slug 字符串，从 articleList 补全 title/description/date
      const slug = String(a)
      const found = _apiCache.list?.[slug] || _localArticles[slug]
      return { slug, title: found?.title || '', description: found?.description || '', date: found?.date || '' }
    })
  }

  // 内容映射
  if (includeContent && strapiArticle.content) {
    result.content = markdownToHtml(strapiArticle.content)
    result.contentFormat = 'html'
  }

  return result
}

// ===== API 检测与超时配置 =====

// 首次请求超时：15s（API 热启动 1-3s 足够）
const API_FETCH_TIMEOUT = 15000
// 重试超时：30s（避免多个并发重试长时间占住连接）
const API_RETRY_TIMEOUT = 30000
// 最大重试次数（降低到 3 以减少 429 风险）
const MAX_RETRY_ATTEMPTS = 3
// 指数退避基础延迟（ms）：5s → 10s → 20s（cap）
const RETRY_BASE_DELAY = 5000
const RETRY_MAX_DELAY = 20000

// ===== GraphQL 请求封装 =====

const GRAPHQL_URL = API_BASE_URL.replace(/\/api$/, '') + '/graphql'

/**
 * 发送 GraphQL 请求
 * @param {string} query - GraphQL query 或 mutation
 * @param {object} [variables] - 查询变量
 * @param {number} [timeoutMs] - 超时时间
 * @returns {Promise<object>} - GraphQL response 的 data 字段
 */
async function graphqlRequest(query, variables = {}, timeoutMs = API_FETCH_TIMEOUT) {
  const res = await fetchWithTimeout(GRAPHQL_URL, timeoutMs, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  if (!res.ok) throw new Error(`GraphQL ${res.status}`)
  const json = await res.json()
  if (json.errors?.length) {
    console.error('[GraphQL] errors:', json.errors)
    throw new Error(json.errors[0].message || 'GraphQL error')
  }
  return json.data
}

let _apiAvailable = null  // null=未检测, true=已确认可用。永远不缓存 false
let _apiCache = { list: null, detail: {} }
let _apiListPromise = null

/**
 * 带超时的 fetch 封装
 * @param {string} url
 * @param {number} timeoutMs
 * @param {object} [init] - fetch options（method, headers, body 等）
 */
async function fetchWithTimeout(url, timeoutMs, init) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    clearTimeout(timer)
    return res
  } catch (e) {
    clearTimeout(timer)
    throw e
  }
}

async function fetchArticleList(timeoutMs = API_FETCH_TIMEOUT) {
  if (_apiCache.list) return _apiCache.list

  if (!_apiListPromise) {
    _apiListPromise = graphqlRequest(`
      query {
        articles {
          slug
          title
          description
          date
          publishedAt
          createdAt
          tags
          author { name role avatar { url } }
        }
      }
    `, {}, timeoutMs)
      .then(data => {
        const items = data.articles || []
        _apiCache.list = items.reduce((acc, item) => {
          const mapped = mapStrapiArticle(item, false)
          if (mapped) acc[mapped.slug] = mapped
          return acc
        }, {})
        _apiListPromise = null
        _apiAvailable = true
        return _apiCache.list
      })
      .catch(err => {
        console.error('[ArticleService] fetchArticleList failed:', err)
        _apiListPromise = null
        return null
      })
  }

  return _apiListPromise
}

async function fetchArticleDetail(slug, timeoutMs = API_FETCH_TIMEOUT) {
  if (_apiCache.detail[slug]) return _apiCache.detail[slug]

  try {
    // 如果 list 缓存已有该文章元数据，只请求详情专有字段，减少传输量
    const cached = _apiCache.list?.[slug]
    if (cached) {
      const data = await graphqlRequest(`
        query ArticleDetailBySlug($slug: String!) {
          articles(filters: { slug: { eq: $slug } }) {
            content
            showUpNext
            relatedArticles
          }
        }
      `, { slug }, timeoutMs)

      const items = data.articles || []
      if (items.length === 0) return null

      const raw = items[0]
      const result = { ...cached }

      // 合并详情字段
      if (raw.content) {
        result.content = markdownToHtml(raw.content)
        result.contentFormat = 'html'
      }
      result.showUpNext = raw.showUpNext !== false

      // 关联文章映射（json 字段存储 slug 数组）
      result.relatedArticles = []
      if (Array.isArray(raw.relatedArticles) && raw.relatedArticles.length > 0) {
        result.relatedArticles = raw.relatedArticles.map(a => {
          if (typeof a === 'object' && a !== null) {
            return { slug: a.slug || '', title: a.title || '', description: a.description || '', date: formatDate(a.date || a.publishedAt || a.createdAt) }
          }
          const s = String(a)
          const found = _apiCache.list?.[s] || _localArticles[s]
          return { slug: s, title: found?.title || '', description: found?.description || '', date: found?.date || '' }
        })
      }

      _apiCache.detail[slug] = result
      _apiAvailable = true
      return result
    }

    // 无 list 缓存时，完整请求
    const data = await graphqlRequest(`
      query ArticleBySlug($slug: String!) {
        articles(filters: { slug: { eq: $slug } }) {
          slug
          title
          description
          content
          date
          publishedAt
          createdAt
          tags
          showUpNext
          relatedArticles
          author { name role avatar { url } }
        }
      }
    `, { slug }, timeoutMs)

    const items = data.articles || []
    if (items.length === 0) return null

    const mapped = mapStrapiArticle(items[0], true)
    _apiCache.detail[slug] = mapped
    _apiAvailable = true
    return mapped
  } catch (err) {
    console.error(`[ArticleService] fetchArticleDetail(${slug}) failed:`, err)
    return null
  }
}

function invalidateCache(slug) {
  if (slug) {
    delete _apiCache.detail[slug]
  } else {
    _apiCache = { list: null, detail: {} }
  }
}

// ===== 统一接口 =====

/**
 * 获取文章列表（元数据）
 * auto 模式：先尝试 API（15s 超时），失败则回退本地
 * @returns {Promise<{ articles: Object, sortedSlugs: string[], defaultSlug: string, source: string }>}
 */
export async function getArticleIndex() {
  // local 模式：直接本地
  if (ARTICLE_SOURCE === 'local') {
    getLocalArticles()
    return {
      articles: _localArticles,
      sortedSlugs: _localSortedSlugs,
      defaultSlug: _localDefaultSlug,
      source: 'local',
    }
  }

  // api 或 auto 模式：先尝试 API
  if (ARTICLE_SOURCE === 'api' || ARTICLE_SOURCE === 'auto') {
    const list = await fetchArticleList(API_FETCH_TIMEOUT)
    if (list && Object.keys(list).length > 0) {
      const sortedSlugs = Object.values(list)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .map(a => a.slug)
      const defaultSlug = sortedSlugs[0] || ''
      return { articles: list, sortedSlugs, defaultSlug, source: 'api' }
    }

    // API 失败且 auto 模式 → 回退本地
    if (ARTICLE_SOURCE === 'auto') {
      getLocalArticles()
      return {
        articles: _localArticles,
        sortedSlugs: _localSortedSlugs,
        defaultSlug: _localDefaultSlug,
        source: 'local',
      }
    }

    // api 模式：API 失败，返回空
    return { articles: {}, sortedSlugs: [], defaultSlug: '', source: 'api' }
  }

  // 兜底
  getLocalArticles()
  return {
    articles: _localArticles,
    sortedSlugs: _localSortedSlugs,
    defaultSlug: _localDefaultSlug,
    source: 'local',
  }
}

/**
 * 获取单篇文章详情
 * - 优先级：API 内容 > 本地 contentComponent > 降级
 * - auto 模式：先尝试 API（15s 超时），失败则回退本地
 *
 * @param {string} slug
 * @returns {Promise<Object|null>}
 */
export async function getArticle(slug) {
  getLocalArticles()  // 始终预加载本地数据
  const localArticle = _localArticles[slug]

  // local 模式
  if (ARTICLE_SOURCE === 'local') {
    return localArticle || null
  }

  // api 或 auto 模式：先尝试 API
  const apiArticle = await fetchArticleDetail(slug, API_FETCH_TIMEOUT)

  if (apiArticle) {
    // API 文章 + 本地交互组件：合并
    if (localArticle?.contentComponent) {
      return { ...apiArticle, contentComponent: localArticle.contentComponent }
    }
    return apiArticle
  }

  // API 失败 → auto 模式回退本地
  if (ARTICLE_SOURCE === 'auto') {
    return localArticle || null
  }

  // api 模式且 API 失败
  return localArticle || null
}

/**
 * 后台重试获取文章（用于 Render 冷启动场景）
 * 首次 15s 超时失败后，进行最多 5 轮指数退避重试（3s→6s→12s→24s→30s），每轮 60s 超时
 * @param {string} slug
 * @param {function} onUpdate — 重试成功时回调，参数为文章数据
 * @param {function} [onRetry] — 每轮重试开始时回调，参数为 { attempt: number, maxAttempts: number }
 * @param {function} [onFailed] — 所有重试耗尽时回调
 * @returns {function} 取消函数
 */
export function retryArticleFetch(slug, onUpdate, onRetry, onFailed) {
  if (ARTICLE_SOURCE === 'local') {
    if (onFailed) onFailed()
    return () => {}
  }
  if (_apiAvailable === true) {
    // API 已确认可用，不需要重试；但可能当前文章 fetch 失败了
    // 不直接放弃，尝试一次
  }

  let cancelled = false
  let attempt = 0

  async function runRetry() {
    while (attempt < MAX_RETRY_ATTEMPTS) {
      attempt++
      // 计算退避延迟：3s * 2^(attempt-1)，上限 30s
      const delay = Math.min(RETRY_BASE_DELAY * Math.pow(2, attempt - 1), RETRY_MAX_DELAY)
      // 等待退避延迟
      await new Promise(resolve => setTimeout(resolve, delay))
      if (cancelled) return

      // 通知调用方本次重试
      if (onRetry) onRetry({ attempt, maxAttempts: MAX_RETRY_ATTEMPTS })

      try {
        const apiArticle = await fetchArticleDetail(slug, API_RETRY_TIMEOUT)
        if (cancelled) return
        if (apiArticle) {
          getLocalArticles()
          const localArticle = _localArticles[slug]
          if (localArticle?.contentComponent) {
            onUpdate({ ...apiArticle, contentComponent: localArticle.contentComponent })
          } else {
            onUpdate(apiArticle)
          }
          return  // 成功，退出生存
        }
      } catch {
        // 本轮重试失败，继续下一轮
      }
    }

    // 所有重试耗尽
    if (!cancelled && onFailed) onFailed()
  }

  runRetry()
  return () => { cancelled = true }
}

/**
 * 后台重试获取文章列表（用于 Up Next 等场景）
 * 最多 5 轮指数退避重试
 * @param {function} onUpdate — 重试成功时回调，参数为 index 对象
 * @returns {function} 取消函数
 */
export function retryArticleIndexFetch(onUpdate) {
  if (ARTICLE_SOURCE === 'local') return () => {}
  if (_apiAvailable === true) return () => {}

  let cancelled = false
  let attempt = 0

  async function runRetry() {
    while (attempt < MAX_RETRY_ATTEMPTS) {
      attempt++
      const delay = Math.min(RETRY_BASE_DELAY * Math.pow(2, attempt - 1), RETRY_MAX_DELAY)
      await new Promise(resolve => setTimeout(resolve, delay))
      if (cancelled) return

      try {
        const list = await fetchArticleList(API_RETRY_TIMEOUT)
        if (cancelled) return
        if (list && Object.keys(list).length > 0) {
          const sortedSlugs = Object.values(list)
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .map(a => a.slug)
          const defaultSlug = sortedSlugs[0] || ''
          onUpdate({ articles: list, sortedSlugs, defaultSlug, source: 'api' })
          return  // 成功
        }
      } catch {
        // 本轮失败，继续
      }
    }
    // 所有重试耗尽，静默放弃（列表非关键）
  }

  runRetry()
  return () => { cancelled = true }
}

/**
 * 异步获取实际数据源状态
 */
export async function getResolvedSource() {
  if (ARTICLE_SOURCE !== 'auto') return ARTICLE_SOURCE
  if (_apiAvailable === true) return 'api'
  return 'local'
}

/**
 * 清除缓存（CMS 内容更新时调用）
 * @param {string} [slug] — 指定文章，不传则清除全部
 */
export function clearArticleCache(slug) {
  invalidateCache(slug)
  _homeSectionsCache = null
}

/**
 * 当前配置的数据源模式
 */
export function getArticleSource() {
  return ARTICLE_SOURCE
}

/**
 * 重置 API 可用性检测（用于重新检测）
 */
export function resetApiDetection() {
  _apiAvailable = null
}

// ===== Home Section API =====

let _homeSectionsCache = null

/**
 * 从 Strapi 获取 Home Section 配置（包含关联的文章数据）
 * 响应格式（Strapi v5 扁平结构）：
 *   [{ id, documentId, title, headingLevel, noJumplink, sortOrder, featureArticle, articles }]
 *
 * 前端内部格式：
 *   HomeSection {
 *     id: string
 *     label: string
 *     headingLevel: 'section-header' | 'sub-heading'
 *     noJumplink: boolean
 *     sortOrder: number
 *     feature: Card | null
 *     items: Card[]
 *   }
 */
async function fetchHomeSections(timeoutMs = API_FETCH_TIMEOUT) {
  if (_homeSectionsCache) return _homeSectionsCache

  try {
    const sections = []
    const pageSize = 100
    let page = 1

    // 以短页作为结束条件，避免依赖当前 schema 未查询的 connection 元数据。
    while (true) {
      const data = await graphqlRequest(`
        query HomeSections($page: Int!, $pageSize: Int!) {
          homeSections(sort: "sortOrder:asc", pagination: { page: $page, pageSize: $pageSize }) {
            documentId
            title
            headingLevel
            noJumplink
            sortOrder
            featureArticle {
              documentId slug title description date publishedAt createdAt
            }
            articles(pagination: { pageSize: 100 }) {
              documentId slug title description date publishedAt createdAt
            }
          }
        }
      `, { page, pageSize }, timeoutMs)

      const items = data.homeSections || []
      sections.push(...items)
      if (items.length < pageSize) break
      page++
      if (page > 1000) throw new Error('Home sections pagination overflow')
    }

    _homeSectionsCache = sections.map(section => {
      // featureArticle → feature card（直接从精简字段构建，无需走 mapStrapiArticle）
      let feature = null
      if (section.featureArticle) {
        const a = section.featureArticle
        feature = {
          id: `api-${a.slug}`,
          title: a.title || '',
          excerpt: a.description || '',
          date: formatDate(a.date || a.publishedAt || a.createdAt),
          icon: 'article',
          route: `/article/${a.slug}`,
          image: '',
        }
      }

      // 保留后台配置的关系顺序，并按 documentId 排除重复及置顶项。
      const featureDocumentId = section.featureArticle?.documentId || ''
      const seen = new Set(featureDocumentId ? [featureDocumentId] : [])
      const items = (section.articles || [])
        .filter(a => {
          if (!a?.documentId || seen.has(a.documentId)) return false
          seen.add(a.documentId)
          return true
        })
        .map(a => ({
          id: `api-${a.slug}`,
          title: a.title || '',
          excerpt: a.description || '',
          date: formatDate(a.date || a.publishedAt || a.createdAt),
          icon: 'article',
          route: `/article/${a.slug}`,
          image: '',
        }))

      return {
        id: `s-${section.documentId}`,
        label: section.title,
        headingLevel: (section.headingLevel || '').replace(/_/g, '-'),
        noJumplink: section.noJumplink || false,
        sortOrder: section.sortOrder ?? 0,
        feature,
        items,
      }
    })

    _apiAvailable = true
    return _homeSectionsCache
  } catch (err) {
    console.error('[ArticleService] fetchHomeSections failed:', err)
    return null
  }
}


/**
 * 获取 Home Section 配置
 * null 仅表示请求失败；[] 是有效的空配置。
 * @returns {Promise<Array<HomeSection> | null>}
 */
export async function getHomeSections() {
  if (ARTICLE_SOURCE === 'local') return []
  return fetchHomeSections(API_FETCH_TIMEOUT)
}

/**
 * 后台重试获取 Home Section 配置
 * @param {function} onUpdate — 重试成功时回调
 * @param {function} [onFailed] — 所有重试耗尽时回调
 * @returns {function} 取消函数
 */
export function retryHomeSectionsFetch(onUpdate, onFailed) {
  if (ARTICLE_SOURCE === 'local') {
    onUpdate([])
    return () => {}
  }

  let cancelled = false
  let attempt = 0

  async function runRetry() {
    _homeSectionsCache = null  // 清除缓存，强制重新获取
    while (attempt < MAX_RETRY_ATTEMPTS) {
      attempt++
      const delay = Math.min(RETRY_BASE_DELAY * Math.pow(2, attempt - 1), RETRY_MAX_DELAY)
      await new Promise(resolve => setTimeout(resolve, delay))
      if (cancelled) return

      try {
        const sections = await fetchHomeSections(API_RETRY_TIMEOUT)
        if (cancelled) return
        if (Array.isArray(sections)) {
          onUpdate(sections)
          return
        }
      } catch {
        // 本轮失败，继续
      }
    }

    if (!cancelled) onFailed?.()
  }

  runRetry()
  return () => { cancelled = true }
}

/**
 * 清除首页区块缓存。HomeSection 写入成功后也会自动调用。
 */
export function clearHomeSectionsCache() {
  _homeSectionsCache = null
}

// ===== NavItem API =====

/**
 * 导航菜单数据从 Strapi NavItem 内容类型获取
 *
 * Strapi NavItem 格式（v5 扁平结构）：
 *   { id, documentId, title, icon, route, sortOrder, navId, children: [...], parent: ... }
 *
 * 前端内部格式（与 blogStore navItems 一致）：
 *   { id: string, label: string, icon: string, route: string, children: [{ id, label, route }] }
 */

let _navItemsCache = null

/**
 * 将 Strapi NavItem 映射为 blogStore 导航格式
 *
 * 字段映射：
 *   navId        → id        前端导航标识
 *   title        → label     显示名称
 *   icon         → icon      Material Symbols 图标名
 *   route        → route     前端路由路径
 *   persistent   → persistent 宽度足够时二级菜单是否常驻
 *   linkedPage   → linkedPage 关联页面标识
 *   _documentId  → _documentId Strapi document ID（写操作用）
 *   children     → children  子菜单列表
 */
function mapStrapiNavItem(strapiItem) {
  return {
    id: strapiItem.navId || strapiItem.documentId,
    label: strapiItem.title,
    icon: strapiItem.icon || 'article',
    route: strapiItem.route || '/',
    persistent: strapiItem.persistent ?? false,
    linkedPage: strapiItem.linkedPage || '',
    _documentId: strapiItem.documentId,
    children: (strapiItem.children || [])
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(child => ({
        id: child.navId || child.documentId,
        label: child.title,
        icon: child.icon || 'article',
        route: child.route || '/',
        linkedPage: child.linkedPage || '',
        persistent: child.persistent ?? false,
        _documentId: child.documentId,
      })),
  }
}

/**
 * 从 Strapi 获取导航菜单数据
 * 必须同时 populate[parent] 以区分顶层/子级菜单项
 * @param {number} timeoutMs
 * @returns {Promise<Array|null>}
 */
async function fetchNavItems(timeoutMs = API_FETCH_TIMEOUT) {
  if (_navItemsCache) return _navItemsCache

  try {
    const data = await graphqlRequest(`
      query {
        navItems(sort: "sortOrder:asc") {
          documentId
          navId
          title
          icon
          route
          persistent
          linkedPage
          sortOrder
          parent { documentId }
          children(sort: "sortOrder:asc") {
            documentId
            navId
            title
            icon
            route
            persistent
            linkedPage
            sortOrder
          }
        }
      }
    `, {}, timeoutMs)

    const items = data.navItems || []

    // 过滤出顶层项目（没有 parent 字段或 parent 为 null）并按 sortOrder 排序
    _navItemsCache = items
      .filter(item => !item.parent)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(item => mapStrapiNavItem(item))

    _apiAvailable = true
    return _navItemsCache
  } catch (err) {
    console.error('[ArticleService] fetchNavItems failed:', err)
    return null
  }
}

/**
 * 获取导航菜单数据
 * auto 模式：先尝试 API，失败则返回 null（调用方使用缓存或默认值）
 * @returns {Promise<Array|null>}
 */
export async function getNavItems() {
  if (ARTICLE_SOURCE === 'local') return null

  const items = await fetchNavItems(API_FETCH_TIMEOUT)
  if (Array.isArray(items)) return items

  return null
}

/**
 * 后台重试获取导航菜单数据
 * @param {function} onUpdate — 重试成功时回调，参数为导航数组
 * @returns {function} 取消函数
 */
export function retryNavItemsFetch(onUpdate) {
  if (ARTICLE_SOURCE === 'local') return () => {}
  if (_apiAvailable === true) return () => {}

  let cancelled = false
  let attempt = 0

  async function runRetry() {
    _navItemsCache = null  // 清除缓存，强制重新获取
    while (attempt < MAX_RETRY_ATTEMPTS) {
      attempt++
      const delay = Math.min(RETRY_BASE_DELAY * Math.pow(2, attempt - 1), RETRY_MAX_DELAY)
      await new Promise(resolve => setTimeout(resolve, delay))
      if (cancelled) return

      try {
        const items = await fetchNavItems(API_RETRY_TIMEOUT)
        if (cancelled) return
        if (Array.isArray(items)) {
          onUpdate(items)
          return
        }
      } catch {
        // 本轮失败，继续
      }
    }
  }

  runRetry()
  return () => { cancelled = true }
}

/**
 * 清除导航菜单缓存（写入操作后调用以刷新数据）
 */
export function clearNavItemsCache() {
  _navItemsCache = null
}

// ===== NavItem 写操作（通过 Strapi Admin API） =====

const ADMIN_API_BASE = API_BASE_URL.replace(/\/api$/, '')

function invalidateContentCaches(uid) {
  if (uid === 'api::article.article') {
    invalidateCache()
    _homeSectionsCache = null
  } else if (uid === 'api::home-section.home-section') {
    _homeSectionsCache = null
  }
}

/**
 * 统一 401 拦截：检查响应状态码，若为 401 则派发全局事件并抛特殊错误
 * 所有 Strapi Admin API 调用都应使用此函数检查响应
 */
export class AuthExpiredError extends Error {
  constructor() {
    super('auth:expired')
    this.name = 'AuthExpiredError'
  }
}

function checkAdminResponse(res) {
  if (res.status === 401) {
    // 派发全局事件，AdminView 监听后清 token 跳登录
    window.dispatchEvent(new CustomEvent('auth:expired'))
    throw new AuthExpiredError()
  }
}

/**
 * Strapi 管理员登录
 * @param {string} email
 * @param {string} password
 * @returns {Promise<string>} JWT token
 */
export async function strapiAdminLogin(email, password) {
  const res = await fetchWithTimeout(`${ADMIN_API_BASE}/admin/login`, 15000, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) {
    const text = await res.text()
    const error = new Error(text || `Login failed: ${res.status}`)
    error.status = res.status
    throw error
  }
  const json = await res.json()
  // Strapi v5 返回格式: { data: { token } }
  return json.data?.token || json.token
}

/**
 * 获取当前登录的管理员信息
 * Strapi v5 返回格式: { data: { id, firstname, lastname, username, email, ... } }
 * @param {string} token - Admin JWT
 * @returns {Promise<object>} 用户信息对象
 */
export async function strapiAdminMe(token) {
  const res = await fetchWithTimeout(`${ADMIN_API_BASE}/admin/users/me`, 15000, {
    headers: { 'Authorization': `Bearer ${token}` },
  })
  checkAdminResponse(res)
  if (!res.ok) throw new Error(`Failed to fetch user: ${res.status}`)
  const json = await res.json()
  return json.data || json
}

/**
 * 通过 Strapi content-manager API 创建 NavItem
 * Strapi v5 content-manager 响应格式: { data: { documentId, id, ... }, meta: {} }
 * @param {string} token - Admin JWT
 * @param {object} data - { title, icon, route, navId, sortOrder, persistent, linkedPage?, parent? }
 * @returns {Promise<object>} 解包后的 data 对象，包含 documentId
 */
export async function createNavItem(token, data) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/api::nav-item.nav-item`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Create failed: ${res.status}`)
  }
  const json = await res.json()
  // content-manager 返回 { data: { documentId, ... }, meta: {} }
  return json.data || json
}

/**
 * 通过 Strapi content-manager API 更新 NavItem
 * @param {string} token - Admin JWT
 * @param {string} documentId - Strapi document ID
 * @param {object} data - 更新字段
 * @returns {Promise<object>} 解包后的 data 对象
 */
export async function updateNavItemApi(token, documentId, data) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/api::nav-item.nav-item/${documentId}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Update failed: ${res.status}`)
  }
  const json = await res.json()
  return json.data || json
}

/**
 * 通过 Strapi content-manager API 删除 NavItem
 * @param {string} token - Admin JWT
 * @param {string} documentId
 * @returns {Promise<object>}
 */
export async function deleteNavItemApi(token, documentId) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/api::nav-item.nav-item/${documentId}`,
    {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `Delete failed: ${res.status}`)
  }
  // DELETE 可能返回空 body
  try {
    return await res.json()
  } catch {
    return {}
  }
}

// ===== 通用 Content-Manager CRUD（Article / HomeSection / NavItem 共用） =====

/**
 * 通用 content-manager 列表查询
 * @param {string} token - Admin JWT
 * @param {string} uid - 内容类型 uid，如 'api::article.article'
 * @param {object} [params] - 查询参数 { page, pageSize, sort, populate, filters }
 * @returns {Promise<{results: Array, pagination: object}>}
 */
export async function cmList(token, uid, params = {}) {
  const query = new URLSearchParams()
  if (params.page) query.set('page', params.page)
  if (params.pageSize) query.set('pageSize', params.pageSize)
  if (params.sort) {
    if (Array.isArray(params.sort)) {
      params.sort.forEach(s => query.append('sort', s))
    } else {
      query.set('sort', params.sort)
    }
  }
  if (params.populate) {
    if (typeof params.populate === 'string') {
      query.set('populate', params.populate)
    } else {
      query.set('populate', JSON.stringify(params.populate))
    }
  }
  if (params.filters) {
    query.set('filters', JSON.stringify(params.filters))
  }
  const qs = query.toString()
  const url = `${ADMIN_API_BASE}/content-manager/collection-types/${uid}${qs ? '?' + qs : ''}`

  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${token}` },
  })
  checkAdminResponse(res)
  if (!res.ok) throw new Error(`cmList ${uid} failed: ${res.status}`)
  const json = await res.json()
  return { results: json.results || [], pagination: json.pagination || {} }
}

/**
 * 读取 Content Manager 的全部分页，保留服务端返回顺序。
 * @returns {Promise<{results: Array, pagination: object}>}
 */
export async function cmListAll(token, uid, params = {}) {
  const pageSize = Number(params.pageSize) || 100
  const results = []
  let page = 1
  let pagination = {}

  while (true) {
    const response = await cmList(token, uid, { ...params, page, pageSize })
    results.push(...response.results)
    pagination = response.pagination || {}

    const pageCount = Number(pagination.pageCount)
    const total = Number(pagination.total)
    if (Number.isFinite(pageCount) && pageCount > 0) {
      if (page >= pageCount) break
    } else if (Number.isFinite(total) && total >= 0) {
      if (results.length >= total || response.results.length === 0) break
    } else if (response.results.length < pageSize) {
      break
    }

    page++
    if (page > 1000) throw new Error(`cmListAll ${uid} pagination overflow`)
  }

  return {
    results,
    pagination: {
      ...pagination,
      page: 1,
      pageSize,
      total: Number.isFinite(Number(pagination.total)) ? Number(pagination.total) : results.length,
    },
  }
}

/**
 * 通用 content-manager 单条查询
 * @param {string} token
 * @param {string} uid
 * @param {string} documentId
 * @returns {Promise<object>}
 */
export async function cmGet(token, uid, documentId) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}/${documentId}`,
    { headers: { 'Authorization': `Bearer ${token}` } }
  )
  checkAdminResponse(res)
  if (!res.ok) throw new Error(`cmGet ${uid} failed: ${res.status}`)
  const json = await res.json()
  return json.data || json
}

/**
 * 通用 content-manager 创建
 * @param {string} token
 * @param {string} uid
 * @param {object} data
 * @returns {Promise<object>}
 */
export async function cmCreate(token, uid, data) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(data),
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `cmCreate ${uid} failed: ${res.status}`)
  }
  const json = await res.json()
  invalidateContentCaches(uid)
  return json.data || json
}

/**
 * 通用 content-manager 更新
 * @param {string} token
 * @param {string} uid
 * @param {string} documentId
 * @param {object} data
 * @returns {Promise<object>}
 */
export async function cmUpdate(token, uid, documentId, data) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}/${documentId}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(data),
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `cmUpdate ${uid} failed: ${res.status}`)
  }
  const json = await res.json()
  invalidateContentCaches(uid)
  return json.data || json
}

/**
 * 通用 content-manager 删除
 * @param {string} token
 * @param {string} uid
 * @param {string} documentId
 * @returns {Promise<object>}
 */
export async function cmDelete(token, uid, documentId) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}/${documentId}`,
    {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` },
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `cmDelete ${uid} failed: ${res.status}`)
  }
  let json = {}
  try { json = await res.json() } catch { /* DELETE 可能返回空 body */ }
  invalidateContentCaches(uid)
  return json
}

/**
 * 发布内容（draftAndPublish 专用）
 * @param {string} token
 * @param {string} uid
 * @param {string} documentId
 * @returns {Promise<object>}
 */
export async function cmPublish(token, uid, documentId) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}/${documentId}/actions/publish`,
    {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `cmPublish ${uid} failed: ${res.status}`)
  }
  const json = await res.json()
  invalidateContentCaches(uid)
  return json.data || json
}

/**
 * 取消发布内容（draftAndPublish 专用）
 * @param {string} token
 * @param {string} uid
 * @param {string} documentId
 * @returns {Promise<object>}
 */
export async function cmUnpublish(token, uid, documentId) {
  const res = await fetch(
    `${ADMIN_API_BASE}/content-manager/collection-types/${uid}/${documentId}/actions/unpublish`,
    {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    }
  )
  checkAdminResponse(res)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `cmUnpublish ${uid} failed: ${res.status}`)
  }
  const json = await res.json()
  invalidateContentCaches(uid)
  return json.data || json
}
