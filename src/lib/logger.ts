/**
 * 执行日志与性能收集
 *
 * 环境变量控制：
 *   TAPD_CLI_LOG=1       开启执行日志（输出到 stderr）
 *   TAPD_CLI_LOG=json    JSON 格式日志（机器可读）
 *   TAPD_CLI_LOG=silent  关闭所有日志
 */

export type LogMode = 'text' | 'json' | 'silent'

function getMode(): LogMode {
  const v = (process.env['TAPD_CLI_LOG'] ?? '').toLowerCase()
  if (v === 'json') return 'json'
  if (v === 'silent' || v === '0') return 'silent'
  if (v === '1' || v === 'true' || v === 'text') return 'text'
  return 'silent'   // 默认关闭，不打扰正常使用
}

const mode = getMode()

export interface PerfRecord {
  command: string
  args: string[]
  startMs: number
  endMs?: number
  durationMs?: number
  statusCode?: number
  error?: string
}

let _record: PerfRecord | null = null

/** 记录命令开始 */
export function startLog(command: string, args: string[]): void {
  if (mode === 'silent') return
  _record = { command, args, startMs: Date.now() }
  if (mode === 'text') {
    process.stderr.write(`[tapd-cli] ▶ ${command} ${args.join(' ')}\n`)
  }
}

/** 记录命令结束 */
export function endLog(statusCode: number, error?: string): void {
  if (mode === 'silent' || !_record) return
  _record.endMs = Date.now()
  _record.durationMs = _record.endMs - _record.startMs
  _record.statusCode = statusCode
  if (error) _record.error = error

  if (mode === 'text') {
    const status = statusCode === 0 ? '✅' : '❌'
    process.stderr.write(`[tapd-cli] ${status} ${_record.command} 完成（${_record.durationMs}ms）\n`)
  } else if (mode === 'json') {
    process.stderr.write(JSON.stringify({ type: 'tapd_cli_log', ..._record }) + '\n')
  }
}

/** 记录 API 请求 */
export function logRequest(method: string, url: string, durationMs: number, httpStatus: number): void {
  if (mode === 'silent') return
  if (mode === 'text') {
    process.stderr.write(`[tapd-cli] ${method} ${url} → ${httpStatus} (${durationMs}ms)\n`)
  } else if (mode === 'json') {
    process.stderr.write(JSON.stringify({ type: 'tapd_cli_request', method, url: url.replace(/\?.*/, ''), durationMs, httpStatus }) + '\n')
  }
}
