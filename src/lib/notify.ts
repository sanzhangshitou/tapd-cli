/**
 * 通知发送（企业微信机器人 webhook）
 *
 * 抽出来独立成模块：notify 命令、后续其它命令都可能复用。
 */

const DEFAULT_WEBHOOK_ENV = 'TAPD_WECOM_WEBHOOK'

export function resolveWebhook(explicit?: string): { url: string; envName: string } {
  const envName = process.env.TAPD_WECOM_WEBHOOK_ENV || DEFAULT_WEBHOOK_ENV
  const url = explicit?.trim() || process.env[envName]?.trim() || ''
  return { url, envName }
}

/** 解析 webhook 地址，缺失时打印指引并退出 */
export function requireWebhook(explicit?: string): string {
  const { url, envName } = resolveWebhook(explicit)
  if (!url) {
    console.error(`错误: 缺少企业微信机器人 webhook`)
    console.error(`  • 命令行传入: webhook=https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx`)
    console.error(`  • 或设置环境变量 ${envName}`)
    console.error(`  • 自定义环境变量名: TAPD_WECOM_WEBHOOK_ENV=MY_HOOK`)
    process.exit(1)
  }
  if (!/^https:\/\//.test(url)) {
    console.error(`错误: webhook 必须是 https 地址（企业微信机器人仅支持 https）`)
    process.exit(1)
  }
  return url
}

/** 从错误信息中抹掉 webhook 的 key，避免密钥进日志 */
export function maskWebhook(url: string): string {
  return url.replace(/(key=)[^&]+/i, '$1***')
}

export interface SendResult {
  ok: boolean
  errcode?: number
  errmsg?: string
  detail?: string
}

/**
 * 发送消息体到 webhook。网络层失败（DNS / 超时 / 证书）与 HTTP、业务错误
 * 统一收敛成 { ok: false }，避免上层只看到一句无上下文的 "fetch failed"。
 */
export async function sendWebhook(url: string, payload: unknown): Promise<SendResult> {
  let resp: Response
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause
    const reason = cause?.message ?? (error as Error).message
    return { ok: false, errcode: -1, errmsg: `无法连接 webhook：${reason}` }
  }

  const text = await resp.text()
  let json: { errcode?: number; errmsg?: string } | null = null
  try { json = JSON.parse(text) } catch { /* 非 JSON 响应，下面按原文报错 */ }

  if (!resp.ok) {
    return { ok: false, errcode: resp.status, errmsg: `HTTP ${resp.status}`, detail: text }
  }
  // 企微成功时返回 { errcode: 0, errmsg: "ok" }
  if (json && json.errcode === 0) return { ok: true, errcode: 0, errmsg: json.errmsg }
  return { ok: false, errcode: json?.errcode, errmsg: json?.errmsg, detail: json ? undefined : text }
}

/** 业务失败的常见原因，给出可操作的提示 */
export function explainError(result: SendResult): string {
  if (result.errcode === -1) return result.errmsg ?? '网络错误'
  const { errcode, errmsg = '', detail } = result
  const known: Record<number, string> = {
    93000: 'webhook key 无效或机器人已被移除',
    45009: '接口调用超过限制',
    40001: 'access_token 无效（webhook key 可能写错）',
  }
  const hint = errcode != null ? known[errcode] : undefined
  const raw = detail ? `${errmsg} ${detail}` : errmsg
  return hint ? `${raw}（${hint}）` : raw
}
