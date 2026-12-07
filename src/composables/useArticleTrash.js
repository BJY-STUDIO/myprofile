/**
 * 文章回收站状态（模块级单例）
 * 列表视图与编辑器共享同一份 trashedIds，避免状态分裂。
 */
import { ref } from 'vue'

const TRASH_STORAGE_KEY = 'admin-trashed-articles'

function readTrashedIds() {
  try {
    const value = JSON.parse(localStorage.getItem(TRASH_STORAGE_KEY) || '[]')
    return Array.isArray(value) ? value.filter(id => typeof id === 'string' && id) : []
  } catch {
    return []
  }
}

const trashedIds = ref(readTrashedIds())

function persistTrashedIds() {
  localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(trashedIds.value))
}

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

/**
 * 计算当前 article 列表中处于回收站的文章子集
 * @param {Array} articles
 */
function trashedArticlesOf(articles) {
  return articles.filter(a => trashedIds.value.includes(a.documentId))
}

export function useArticleTrash() {
  return {
    trashedIds,
    moveToTrash,
    restoreFromTrash,
    removeFromTrash,
    trashedArticlesOf,
  }
}
