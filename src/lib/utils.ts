/**
 * 公共工具函数
 */

import { env } from './env.js'
import { marked } from 'marked'

// 配置 marked：同步模式，禁用 GFM 换行（与原行为一致）
marked.setOptions({ async: false, gfm: true, breaks: false })

/** 把 key=value 数组转成 Record */
export function parseKV(args: string[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const arg of args) {
    const eq = arg.indexOf('=')
    if (eq === -1) { console.error(`警告: 忽略无效参数 "${arg}"（格式应为 key=value）`); continue }
    result[arg.slice(0, eq).trim()] = arg.slice(eq + 1).trim()
  }
  return result
}

/** 规范化 workspace_id：兼容 workspaceid / workspace_id，并回退到环境变量 */
export function wsId(kv: Record<string, string>): string {
  return kv['workspaceid'] ?? kv['workspace_id'] ?? env.defaultWorkspace
}

// ============================================================
// Markdown 检测 & 转 HTML（使用 marked 库）
// ============================================================

/** 检测是否已经是 HTML */
const HTML_TAG_RE = /&lt;|<(?:p|div|span|b|i|u|s|a|ul|ol|li|table|tr|td|th|pre|code|blockquote|br|hr|h[1-6]|img|strong|em)[\s>/]/i

function isHtml(text: string): boolean {
  return HTML_TAG_RE.test(text)
}

/** Markdown 特征正则 */
const MD_PATTERNS = [
  /^#{1,6}\s/m, /^[-*+]\s/m, /^\d+\.\s/m, /^>\s/m, /```/m,
  /^\|.+\|/m, /\[.+?\]\(.+?\)/, /\*\*.+?\*\*/, /~~.+?~~/, /`.+?`/,
]

function isMarkdown(text: string): boolean {
  const matches = MD_PATTERNS.reduce((n, p) => n + (p.test(text) ? 1 : 0), 0)
  return matches >= 2 || (matches >= 1 && text.trim().split('\n').length <= 3)
}

/**
 * 智能检测输入格式并确保输出 HTML：
 * - 已经是 HTML → 直接返回
 * - 是 Markdown → 使用 marked 转成 HTML
 * - 纯文本 → 包裹 <p> 标签
 */
export function ensureHtml(text: string): string {
  const stripped = text.trim()
  if (!stripped) return ''

  // 已经是 HTML
  if (isHtml(stripped)) return stripped

  // Markdown → HTML（marked 同步模式）
  if (isMarkdown(stripped)) return (marked.parse(stripped) as string).trim()

  // 纯文本 → <p>
  const paras = stripped.split(/\n{2,}/)
  if (paras.length > 1) return paras.map(p => `<p>${p.trim()}</p>`).join('')
  return `<p>${stripped}</p>`
}

/**
 * 透传除 workspaceid/workspace_id/指定排除键 之外的所有参数
 * @param htmlFields 这些字段的值自动 ensureHtml，默认 ['description']
 */
export function passThrough(
  kv: Record<string, string>,
  exclude: string[] = [],
  htmlFields: string[] = ['description'],
): Record<string, string> {
  const skip = new Set(['workspaceid', 'workspace_id', 'all-fields', ...exclude])
  const result: Record<string, string> = {}
  for (const [k, v] of Object.entries(kv)) {
    if (skip.has(k)) continue
    result[k] = htmlFields.includes(k) ? ensureHtml(v) : v
  }
  return result
}

/**
 * 过滤实体中值为空字符串的 custom_field_* 字段
 */
function filterEmptyCustomFields(obj: Record<string, unknown>): { filtered: Record<string, unknown>; removedCount: number } {
  let removedCount = 0
  const filtered = Object.fromEntries(
    Object.entries(obj).filter(([key, val]) => {
      if (!key.startsWith('custom_field')) return true
      if (val === '') {
        removedCount++
        return false
      }
      return true
    })
  )
  return { filtered, removedCount }
}

/**
 * 递归处理 data 中的实体对象，过滤空 custom_field_*
 * 支持结构：{ data: [ { Story: {...} } ] } 或 { data: { Story: {...} } }
 */
function processData(data: unknown): { result: unknown; totalRemoved: number } {
  let totalRemoved = 0

  function processObj(obj: unknown): unknown {
    if (Array.isArray(obj)) return obj.map(processObj)
    if (obj && typeof obj === 'object') {
      const record = obj as Record<string, unknown>
      // 直接是实体对象（含 custom_field_* 键）
      if (Object.keys(record).some(k => k.startsWith('custom_field'))) {
        const { filtered, removedCount } = filterEmptyCustomFields(record)
        totalRemoved += removedCount
        return filtered
      }
      // 包裹层（如 { Story: {...} }）
      return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, processObj(v)]))
    }
    return obj
  }

  const result = processObj(data)
  return { result, totalRemoved }
}

/** 打印 JSON 到 stdout，自动过滤空字符串 custom_field_*，裁剪数量追加到顶层
 *  传入 all-fields=1 参数时跳过过滤，输出完整数据
 */
export function printJson(data: unknown): void {
  const allFields = process.argv.some(a => a === 'all-fields=1')
  if (allFields) {
    console.log(JSON.stringify(data, null, 2))
    return
  }
  const { result, totalRemoved } = processData(data)
  if (totalRemoved > 0 && result && typeof result === 'object' && !Array.isArray(result)) {
    (result as Record<string, unknown>)['_omitted_custom_fields'] = `${totalRemoved} 个空字符串 custom_field_* 已省略，加 all-fields=1 查看完整数据`
  }
  console.log(JSON.stringify(result, null, 2))
}
