/**
 * 公共工具函数
 */

import { env } from './env.js'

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

/** description 如不含 HTML 标签，自动包裹 <p> */
export function ensureHtml(text: string): string {
  if (/<[a-zA-Z]/.test(text)) return text
  const paras = text.split(/\n{2,}/)
  if (paras.length > 1) return paras.map(p => `<p>${p.trim()}</p>`).join('')
  return `<p>${text}</p>`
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
  const skip = new Set(['workspaceid', 'workspace_id', ...exclude])
  const result: Record<string, string> = {}
  for (const [k, v] of Object.entries(kv)) {
    if (skip.has(k)) continue
    result[k] = htmlFields.includes(k) ? ensureHtml(v) : v
  }
  return result
}

/** 打印 JSON 到 stdout */
export function printJson(data: unknown): void {
  console.log(JSON.stringify(data, null, 2))
}
