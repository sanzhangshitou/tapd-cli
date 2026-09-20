/**
 * HTTP 请求封装
 * 支持 GET / POST(form) / POST(JSON) / POST(multipart)
 */

import { env, requireEnv } from './env.js'
import { logRequest } from './logger.js'
import { readFileSync, existsSync } from 'fs'
import { link, open, rename, rm } from 'fs/promises'
import { basename, resolve } from 'path'

function getAuth(): { endpoint: string; token: string } {
  return {
    endpoint: requireEnv('TAPD_API_ENDPOINT', env.endpoint),
    token: requireEnv('TAPD_TOKEN', env.token),
  }
}

async function handleResponse(resp: Response, t0: number, url: string, method: string): Promise<unknown> {
  const durationMs = Date.now() - t0
  const json = await resp.json() as Record<string, unknown>
  logRequest(method, url, durationMs, resp.status)
  if (!resp.ok || json['status'] !== 1) {
    console.error(`API 错误 ${resp.status}:`, JSON.stringify(json, null, 2))
    process.exit(1)
  }
  return json
}

export async function apiGet(path: string, params: Record<string, string>): Promise<unknown> {
  const { endpoint, token } = getAuth()
  const url = `${endpoint}${path}?${new URLSearchParams(params)}`
  const t0 = Date.now()
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  return handleResponse(resp, t0, url, 'GET')
}

/** 下载文件流到本地。默认拒绝覆盖已有文件，避免误删用户数据。 */
export async function apiDownload(
  path: string,
  params: Record<string, string>,
  outputPath: string,
  overwrite = false,
): Promise<unknown> {
  const { endpoint, token } = getAuth()
  const url = `${endpoint}${path}?${new URLSearchParams(params)}`
  const targetPath = resolve(outputPath)
  if (!overwrite && existsSync(targetPath)) {
    console.error(`错误: 输出文件已存在: ${targetPath}（如需覆盖请传 overwrite=1）`)
    process.exit(1)
  }

  const t0 = Date.now()
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  const contentType = resp.headers.get('content-type')?.toLowerCase() ?? ''
  if (!resp.ok || contentType.includes('application/json')) {
    const text = await resp.text()
    let details = text
    try { details = JSON.stringify(JSON.parse(text), null, 2) } catch { /* 保留原始响应 */ }
    logRequest('GET(download)', url, Date.now() - t0, resp.status)
    console.error(`API 错误 ${resp.status}:`, details)
    process.exit(1)
  }
  const body = resp.body
  if (!body) {
    logRequest('GET(download)', url, Date.now() - t0, resp.status)
    console.error('API 错误: 下载响应不包含文件流')
    process.exit(1)
  }

  const tempPath = `${targetPath}.tapd-download-${process.pid}-${Date.now()}.tmp`
  let size = 0
  try {
    const file = await open(tempPath, 'wx')
    try {
      const reader = body.getReader()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        let offset = 0
        while (offset < value.byteLength) {
          const { bytesWritten } = await file.write(value, offset, value.byteLength - offset)
          if (bytesWritten === 0) throw new Error('无法继续写入下载文件')
          offset += bytesWritten
          size += bytesWritten
        }
      }
    } finally {
      await file.close()
    }

    if (overwrite) {
      try {
        await rename(tempPath, targetPath)
      } catch (error) {
        const code = (error as { code?: string }).code
        if (code !== 'EEXIST' && code !== 'EPERM') throw error
        await rm(targetPath, { force: true })
        await rename(tempPath, targetPath)
      }
    } else {
      await link(tempPath, targetPath)
      await rm(tempPath, { force: true }).catch(() => undefined)
    }
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined)
    console.error(`下载失败: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }

  logRequest('GET(download)', url, Date.now() - t0, resp.status)
  return { status: 1, data: { path: targetPath, size } }
}

/**
 * 安全 GET：出错时返回 null 而非退出进程。
 * 用于校验等「辅助性」查询——即使查询失败也不应中断主流程。
 */
export async function apiGetSafe(path: string, params: Record<string, string>): Promise<unknown | null> {
  try {
    const { endpoint, token } = getAuth()
    const url = `${endpoint}${path}?${new URLSearchParams(params)}`
    const t0 = Date.now()
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    const json = await resp.json() as Record<string, unknown>
    logRequest('GET', url, Date.now() - t0, resp.status)
    if (!resp.ok || json['status'] !== 1) return null
    return json
  } catch {
    return null
  }
}

export async function apiDelete(path: string, params: Record<string, string>): Promise<unknown> {
  const { endpoint, token } = getAuth()
  const url = `${endpoint}${path}?${new URLSearchParams(params)}`
  const t0 = Date.now()
  const resp = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
  return handleResponse(resp, t0, url, 'DELETE')
}

export async function apiPost(path: string, params: Record<string, string>): Promise<unknown> {
  const { endpoint, token } = getAuth()
  const url = `${endpoint}${path}`
  const t0 = Date.now()
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  })
  return handleResponse(resp, t0, url, 'POST')
}

export async function apiPostJson(path: string, body: unknown): Promise<unknown> {
  const { endpoint, token } = getAuth()
  const url = `${endpoint}${path}`
  const t0 = Date.now()
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return handleResponse(resp, t0, url, 'POST(json)')
}

export async function apiPostFile(
  path: string,
  fields: Record<string, string>,
  filePath: string,
  fieldName = 'file',
): Promise<unknown> {
  const { endpoint, token } = getAuth()
  if (!existsSync(filePath)) { console.error(`错误: 文件不存在: ${filePath}`); process.exit(1) }
  const url = `${endpoint}${path}`
  const t0 = Date.now()
  const formData = new FormData()
  for (const [k, v] of Object.entries(fields)) formData.append(k, v)
  formData.append(fieldName, new Blob([readFileSync(filePath)]), basename(filePath))
  const resp = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData })
  return handleResponse(resp, t0, url, 'POST(multipart)')
}
