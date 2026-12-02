/**
 * Admin 模块共享：冷启动指数退避重试参数与工具
 * 单一事实来源 —— useAdminLoader（数据加载）与 AdminView（登录）共用，避免重复常量与退避循环。
 */
export const RETRY_BASE_DELAY = 5000
export const RETRY_MAX_DELAY = 20000
export const MAX_RETRY_ATTEMPTS = 3

/**
 * 计算第 attempt 次重试的退避延迟（毫秒）
 * attempt 从 1 开始：5s → 10s → 20s（封顶）
 */
export function backoffDelay(attempt) {
  return Math.min(RETRY_BASE_DELAY * Math.pow(2, attempt - 1), RETRY_MAX_DELAY)
}
