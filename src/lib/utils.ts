/**
 * 公共工具函数
 */

import { env } from './env.js'
import { apiGetSafe } from './http.js'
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
 * 过滤实体中值为空字符串或 null 的 custom_field_* 字段
 */
function filterEmptyCustomFields(obj: Record<string, unknown>): { filtered: Record<string, unknown>; removedCount: number } {
  let removedCount = 0
  const filtered = Object.fromEntries(
    Object.entries(obj).filter(([key, val]) => {
      if (!key.startsWith('custom_field')) return true
      if (val === '' || val === null) {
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
    (result as Record<string, unknown>)['_omitted_custom_fields'] = `${totalRemoved} 个空/null custom_field_* 已省略，加 all-fields=1 查看完整数据`
  }
  console.log(JSON.stringify(result, null, 2))
}

// ============================================================
// 自定义字段候选值校验（防止下拉/枚举字段传入非法值被 TAPD 静默存储）
// ============================================================

/** 单个自定义字段配置（仅关注校验所需信息） */
interface CustomFieldConf {
  name: string
  options: string[]
}

/** 把 TAPD custom_fields_settings 的 options 字段解析为候选值数组，兼容多种格式 */
function parseOptionList(raw: unknown): string[] {
  if (raw == null) return []
  if (Array.isArray(raw)) {
    return raw
      .map(x => (x && typeof x === 'object'
        ? String((x as Record<string, unknown>).value ?? (x as Record<string, unknown>).label ?? (x as Record<string, unknown>).name ?? '')
        : String(x)))
      .map(s => s.trim())
      .filter(Boolean)
  }
  if (typeof raw === 'object') {
    // 形如 { "1": "S", "2": "A" }，取值作为候选项
    return Object.values(raw as Record<string, unknown>).map(v => String(v).trim()).filter(Boolean)
  }
  if (typeof raw === 'string') {
    const s = raw.trim()
    if (!s) return []
    if (s.startsWith('[') || s.startsWith('{')) {
      try { return parseOptionList(JSON.parse(s)) } catch { /* 非 JSON，继续按分隔符解析 */ }
    }
    // TAPD 约定为换行分隔；同时兼容 | 分隔
    return s.split(/\r?\n|\|/).map(x => x.trim()).filter(Boolean)
  }
  return []
}

/** 从 custom_fields_settings 响应解析出 custom_field -> 候选值配置（仅保留有候选项的枚举字段） */
export function parseCustomFieldOptions(settings: unknown): Record<string, CustomFieldConf> {
  const map: Record<string, CustomFieldConf> = {}
  const data = (settings as Record<string, unknown> | null)?.['data']
  const list = Array.isArray(data) ? data : (data ? [data] : [])
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as Record<string, unknown>
    // 兼容包裹层 { CustomFieldConfig: {...} } 与扁平结构
    const cfg = (item['CustomFieldConfig'] ?? item) as Record<string, unknown>
    const field = cfg['custom_field']
    if (typeof field !== 'string' || !field) continue
    const options = parseOptionList(cfg['options'])
    if (options.length === 0) continue   // 非枚举 / 无候选项 → 不校验
    map[field] = { name: String(cfg['name'] ?? field), options }
  }
  return map
}

/**
 * 校验 kv 中所有 custom_field_* 的值是否落在候选项内。
 * 设计为 fail-open：拉取配置失败、字段无候选项、字段未找到时一律跳过，绝不误伤合法操作。
 * 命中非法值时打印明确错误并退出（exit 1），把「静默存脏值」变成「显式报错」。
 *
 * @param kv           已解析的 key=value 参数
 * @param workspaceId  项目 ID
 * @param settingsPath custom_fields_settings 端点，如 /stories/custom_fields_settings
 */
export async function validateCustomFields(
  kv: Record<string, string>,
  workspaceId: string,
  settingsPath: string,
): Promise<void> {
  // 允许显式跳过校验（应对候选项解析异常等极端情况）
  if (kv['skip-cf-check'] || kv['skip_cf_check'] || process.env['TAPD_SKIP_CF_CHECK'] === '1') return

  const cfKeys = Object.keys(kv).filter(k => /^custom_(field|plan_field)/.test(k) && kv[k] !== '')
  if (cfKeys.length === 0) return

  const settings = await apiGetSafe(settingsPath, { workspace_id: workspaceId })
  if (!settings) return   // 拉取失败 → fail-open

  const confMap = parseCustomFieldOptions(settings)
  const errors: string[] = []
  for (const key of cfKeys) {
    const conf = confMap[key]
    if (!conf) continue   // 未找到配置（可能是文本字段等）→ 跳过
    const value = kv[key]
    // 整值命中直接放行（避免因分隔符误判含逗号的合法选项）
    if (conf.options.includes(value)) continue
    // 多选字段：按 | 或 , 拆分后逐项校验
    const parts = value.split(/\||,/).map(s => s.trim()).filter(Boolean)
    const bad = parts.filter(p => !conf.options.includes(p))
    if (bad.length > 0) {
      errors.push(
        `  ✗ ${key}（${conf.name}）: 传入值 "${value}" 不在候选项内\n` +
        `    合法候选值: ${conf.options.join(' / ')}`
      )
    }
  }

  if (errors.length > 0) {
    console.error(
      '错误: 自定义字段值与候选项不匹配（区分大小写），已阻止提交以避免写入脏值：\n' +
      errors.join('\n') + '\n' +
      '请传入上述候选值之一；如确需跳过校验可加 skip-cf-check=1。'
    )
    process.exit(1)
  }
}
