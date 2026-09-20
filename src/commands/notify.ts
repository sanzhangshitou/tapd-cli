import { Command } from 'commander'
import { readFileSync, existsSync } from 'fs'
import { resolveWebhook, requireWebhook, sendWebhook, explainError, maskWebhook, type SendResult } from '../lib/notify.js'
import { parseKV, printJson } from '../lib/utils.js'

/**
 * 拆分 variadic 参数：`key=value` 归入 kv，其余按出现顺序作为正文。
 *
 * 用 `[content...]` + allowUnknownOption 接收，是因为正文里难免出现
 * `耗时=30s`、`- 改动点` 这类内容，交给 commander 解析会被当成未知选项。
 * 所有参数都原样落到 content 里，由本函数自己分流。
 *
 * 只把「首个 `=` 前是合法标识符」的参数当 key，`a=b=c` 里的后两个 `=` 不受影响；
 * 正文含 key=value 形态文本时请改用 content= 或 file=。
 */
function splitArgs(args: string[]): { kv: Record<string, string>; positionals: string[] } {
  const kv: Record<string, string> = {}
  const positionals: string[] = []
  for (const arg of args) {
    const eq = arg.indexOf('=')
    if (eq > 0 && /^[A-Za-z_][\w-]*$/.test(arg.slice(0, eq))) {
      kv[arg.slice(0, eq)] = arg.slice(eq + 1)
    } else {
      positionals.push(arg)
    }
  }
  return { kv, positionals }
}

/** 正文来源：content=/description= > file= > 位置参数 > stdin('-' 或管道) */
function readContent(kv: Record<string, string>, positionals: string[]): string {
  const inline = kv['content'] ?? kv['description']
  if (inline) return inline

  const file = kv['file'] ?? kv['path']
  if (file) {
    if (!existsSync(file)) { console.error(`错误: 文件不存在: ${file}`); process.exit(1) }
    return readFileSync(file, 'utf-8')
  }

  if (positionals.length === 0 || positionals[0] === '-') {
    if (process.stdin.isTTY) return ''
    try { return readFileSync(0, 'utf-8') } catch { return '' }
  }
  return positionals.join(' ')
}

/**
 * 把 CLI 的连字符参数还原成企微 JSON 字段（mentioned-mobile-list → mentioned_mobile_list）
 * 数组类字段按逗号拆分。
 */
const ARRAY_FIELDS = new Set(['mentioned_list', 'mentioned_mobile_list'])
function toWecomFields(kv: Record<string, string>): Record<string, unknown> {
  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(kv)) {
    if (value === '') continue
    const field = key.replace(/-/g, '_')
    fields[field] = ARRAY_FIELDS.has(field)
      ? value.split(',').map(s => s.trim()).filter(Boolean)
      : value
  }
  return fields
}

export function registerNotify(program: Command): void {
  const cmd = program.command('notify').description('发送通知（企业微信机器人 webhook）')

  cmd
    .command('wecom [content...]')
    .description(
      '发送企业微信机器人消息（POST webhook）\n\n' +
      '必填: 消息内容 — 位置参数 / content= / file=<路径>，位置参数传 - 或直接管道读 stdin\n' +
      '必填: webhook — 命令行传入，或环境变量 $TAPD_WECOM_WEBHOOK\n' +
      '可选: msgtype      消息类型，默认 markdown（text/markdown/image/news/file/voice/template_card）\n' +
      '      mentioned-list         提醒成员的用户 ID，逗号分隔，传 @all 提醒所有人\n' +
      '      mentioned-mobile-list  提醒成员的手机号，逗号分隔\n' +
      '      other=<JSON>           直接透传整个消息体，忽略其它参数\n\n' +
      '示例:\n' +
      '  tapd-cli notify wecom "构建成功" webhook=$HOOK\n' +
      '  tapd-cli notify wecom "## 需求已创建\n> ID: 123" webhook=$HOOK\n' +
      '  tapd-cli notify wecom file=/tmp/msg.md webhook=$HOOK\n' +
      '  echo "纯文本" | tapd-cli notify wecom - msgtype=text webhook=$HOOK\n' +
      '  tapd-cli notify wecom "有人提单" msgtype=text mentioned-list=@all webhook=$HOOK'
    )
    .allowUnknownOption(true)
    .action(async (args: string[]) => {
      const { kv, positionals } = splitArgs(args)
      const webhook = requireWebhook(kv['webhook'])
      const content = readContent(kv, positionals).trim()
      if (!content) {
        console.error('错误: 缺少消息内容')
        console.error('  位置参数: tapd-cli notify wecom "内容" webhook=xxx')
        console.error('  文件:     tapd-cli notify wecom file=/tmp/msg.md webhook=xxx')
        console.error('  stdin:    echo "内容" | tapd-cli notify wecom - webhook=xxx')
        process.exit(1)
      }

      let payload: unknown
      if (kv['other']) {
        try {
          payload = JSON.parse(kv['other'])
        } catch (error) {
          console.error(`错误: other 不是合法 JSON — ${(error as Error).message}`)
          process.exit(1)
        }
      } else {
        const msgtype = kv['msgtype'] ?? kv['msg-type'] ?? 'markdown'
        const reserved = ['webhook', 'content', 'description', 'file', 'path', 'msgtype', 'msg-type', 'other']
        const fields = toWecomFields(
          Object.fromEntries(Object.entries(kv).filter(([k]) => !reserved.includes(k)))
        )
        // 企微 markdown 消息体只接受 content，带上 mentioned_* 会被整条拒绝
        if (msgtype !== 'text' && (fields['mentioned_list'] || fields['mentioned_mobile_list'])) {
          console.error(`⚠  msgtype=${msgtype} 不支持 mentioned-list / mentioned-mobile-list，已忽略（如需 @ 请用 msgtype=text）`)
        }
        payload = { msgtype, [msgtype]: msgtype === 'text' ? { content, ...fields } : { content } }
      }

      let result: SendResult
      try {
        result = await sendWebhook(webhook, payload)
      } catch (error) {
        console.error(`错误: 通知发送失败 — ${(error as Error).message}`)
        process.exit(1)
      }
      if (!result.ok) {
        console.error(`错误: 通知发送失败 — ${explainError(result)}`)
        console.error(`  目标: ${maskWebhook(webhook)}`)
        process.exit(1)
      }
      printJson({ ok: true, msgtype: (payload as Record<string, unknown>)['msgtype'] ?? null, webhook: maskWebhook(webhook), contentLength: content.length })
    })

  cmd
    .command('check [args...]')
    .description(
      '检查 webhook 配置是否就绪（只校验，不发送消息）\n' +
      '必填: webhook，或环境变量 $TAPD_WECOM_WEBHOOK\n' +
      '示例: tapd-cli notify check webhook=https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs ?? [])
      const webhook = requireWebhook(kv['webhook'])
      const { envName } = resolveWebhook(kv['webhook'])
      printJson({
        ok: true,
        webhook: maskWebhook(webhook),
        source: kv['webhook'] ? '参数 webhook' : `环境变量 ${envName}`,
      })
    })
}
