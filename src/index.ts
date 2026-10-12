#!/usr/bin/env node
/**
 * tapd-cli 入口
 *
 * 环境变量：
 *   TAPD_API_ENDPOINT   API 端点（必须）
 *   TAPD_TOKEN          个人令牌（必须）
 *   TAPD_WORKSPACE_IDS  默认项目 ID（逗号分隔，取第一个）
 *   TAPD_NPC_ROLE       默认 author/creator
 *   TAPD_CLI_LOG        日志模式：1/text（文本）| json（JSON）| silent/0（关闭，默认）
 */

import { Command } from 'commander'
import { startLog, endLog } from './lib/logger.js'
import { registerComment }    from './commands/comment.js'
import { registerStory }      from './commands/story.js'
import { registerBug }        from './commands/bug.js'
import { registerTask }       from './commands/task.js'
import { registerIteration }  from './commands/iteration.js'
import { registerUser }       from './commands/user.js'
import { registerWiki }       from './commands/wiki.js'
import { registerTimesheet }  from './commands/timesheet.js'
import { registerAttachment, registerDocument } from './commands/attachment.js'
import { registerTcase }      from './commands/tcase.js'
import { registerTestplan }   from './commands/testplan.js'
import { registerRelease }    from './commands/release.js'
import { registerLaunch }     from './commands/launch.js'
import { registerSelf, backgroundCheck } from './commands/self.js'
import { registerChecklist } from './commands/checklist.js'

const program = new Command()
program
  .name('tapd-cli')
  .description(
    'TAPD OpenAPI CLI 工具\n\n' +
    '实体：comment | story | bug | task | iteration | user |\n' +
    '       wiki | timesheet | attachment | document | tcase | testplan |\n' +
    '       release | launch | checklist\n\n' +
    '参数格式：key=value（如 workspaceid=57724115 name="标题"）\n\n' +
    '环境变量：\n' +
    '  TAPD_API_ENDPOINT   API 端点（必须）\n' +
    '  TAPD_TOKEN          个人令牌（必须）\n' +
    '  TAPD_WORKSPACE_IDS  默认项目 ID\n' +
    '  TAPD_NPC_ROLE       默认 author/creator\n' +
    '  TAPD_CLI_LOG        日志：1=text | json | silent（默认）\n\n' +
    '快速示例 — 添加评论（description 自动识别 HTML/Markdown/纯文本）：\n\n' +
    '  # 1. 纯文本评论（自动包裹 <p>）\n' +
    '  tapd-cli comment add entry-type=stories entry-id=123456 \\\n' +
    '          description="已完成代码审查"\n\n' +
    '  # 2. Markdown 评论（自动转 HTML，支持标题/列表/表格/代码块/加粗等）\n' +
    '  tapd-cli comment add entry-type=bug entry-id=789012 \\\n' +
    '          description="## 分析结果\n' +
    '  - 问题1: **空指针**\n' +
    '  - 问题2: 内存泄漏\n' +
    '  > 结论: 需要修复"\n\n' +
    '  # 3. HTML 评论（直接使用）\n' +
    '  tapd-cli comment add entry-type=stories entry-id=123456 \\\n' +
    '          description="<p>这是 <b>HTML</b> 评论</p>"\n\n' +
    '  # 4. entry-type 支持自动适配（story→stories, bugs→bug, task→tasks）\n' +
    '  tapd-cli comment add entry-type=story entry-id=123456 description="自动适配"\n\n' +
    '更多子命令用法：tapd-cli <实体> <子命令> --help'
  )
  .version(__TAPD_CLI_VERSION__)

registerComment(program)
registerStory(program)
registerBug(program)
registerTask(program)
registerIteration(program)
registerUser(program)
registerWiki(program)
registerTimesheet(program)
registerAttachment(program)
registerDocument(program)
registerTcase(program)
registerTestplan(program)
registerRelease(program)
registerLaunch(program)
registerSelf(program)
registerChecklist(program)

// ─── 兼容 `<entity> --add/--list/...` 语法 ────────────────────────────────────
const ACTION_FLAGS = new Set([
  '--add', '--list', '--update', '--count', '--info', '--fields', '--workspaces', '--participant-projects',
  '--link', '--related-bugs', '--by-entity', '--download', '--upload',
  '--upload-image', '--upload-image-base64', '--get-image', '--batch-add',
  '--categories', '--add-category', '--story-by-tcase',
  '--details', '--progress', '--tcases', '--bugs', '--stories',
  '--link-story', '--unlink-story', '--link-plan', '--by-iteration',
  '--execute', '--assign', '--result', '--remove-from-plan',
  '--count-by-category', '--category-count', '--custom-fields', '--link-tcase',
  '--delete', '--relate',
])

// 保留的 commander 元选项（不参与 --key=value → key=value 转换）
const RESERVED_FLAGS = new Set(['--help', '-h', '--version', '-V'])

/**
 * 参数预处理，兼容两种风格：
 *  1. 原生风格:      key=value
 *  2. GNU 长选项:    --key=value    → 自动去掉前导 --，转成 key=value
 *
 * 不支持分离式 --key value（避免与 commander 的 option 语义冲突）。
 * 特殊透传：--help/-h/--version/-V/--no-* 以及 ACTION_FLAGS 保持原语义。
 */
function preprocessArgv(argv: string[]): string[] {
  const head = argv.slice(0, 2)          // node, script
  const tail = argv.slice(2)
  const out: string[] = []
  for (const cur of tail) {
    // 1) --add / --list 等动作标志：脱去 --，作为子命令名
    if (ACTION_FLAGS.has(cur)) { out.push(cur.slice(2)); continue }
    // 2) commander 自身元选项：原样透传
    if (RESERVED_FLAGS.has(cur) || cur.startsWith('--no-')) { out.push(cur); continue }
    // 3) --key=value → key=value
    if (cur.startsWith('--') && cur.includes('=')) { out.push(cur.slice(2)); continue }
    out.push(cur)
  }
  return [...head, ...out]
}

const rawArgv = preprocessArgv(process.argv)

// ─── 中间件：每次命令执行前后打印固定日志 ─────────────────────────────────────
program.hook('preAction', (_thisCommand, actionCommand) => {
  const fullName = actionCommand.parent?.name() !== 'tapd-cli'
    ? `${actionCommand.parent?.name()} ${actionCommand.name()}`
    : actionCommand.name()
  const args = actionCommand.args ?? []
  const opts = actionCommand.optsWithGlobals() as Record<string, unknown>
  const optsStr = Object.entries(opts)
    .map(([k, v]) => v === true ? `--${k}` : v === false ? `--no-${k}` : `--${k}=${v}`)
    .join(' ')
  const parts = [fullName, ...args, optsStr].filter(Boolean).join(' ')
  // process.stderr.write(`[tapd-cli] ▶ ${parts}\n`)
  ;(actionCommand as any).__startMs = Date.now()
})

program.hook('postAction', (_thisCommand, actionCommand) => {
  const fullName = actionCommand.parent?.name() !== 'tapd-cli'
    ? `${actionCommand.parent?.name()} ${actionCommand.name()}`
    : actionCommand.name()
  const dur = Date.now() - ((actionCommand as any).__startMs ?? Date.now())
  // process.stderr.write(`[tapd-cli] ✅ ${fullName} 完成（${dur}ms）\n`)
})

// ─── 拦截 --version：先输出版本号，再异步检查更新提示 ─────────────────────────
if (process.argv.includes('-V') || process.argv.includes('--version')) {
  console.log(__TAPD_CLI_VERSION__)
  // 异步检查（最多等 1.5s），有新版才提示
  backgroundCheck().then((latest) => {
    if (latest) {
      console.error(`\n⚠️  有新版本 ${latest}，运行 \`tapd-cli self update\` 升级`)
    }
    process.exit(0)
  }).catch(() => process.exit(0))
  // 设置兜底超时，确保不会 hang
  setTimeout(() => process.exit(0), 1800)
} else {

// ─── 日志：记录命令 ───────────────────────────────────────────────────────────
const cmdArgs = rawArgv.slice(2)
startLog(cmdArgs.filter(a => !a.includes('=')).join(' '), cmdArgs.filter(a => a.includes('=')))

let exitCode = 0
process.on('exit', (code) => endLog(code))
process.on('uncaughtException', (err) => {
  exitCode = 1
  endLog(1, err.message)
  process.exit(1)
})

program.parseAsync(rawArgv).catch((err) => {
  endLog(1, err.message)
  process.exit(1)
})

}  // end of `else` for --version interception
