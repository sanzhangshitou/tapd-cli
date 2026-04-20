#!/usr/bin/env node
/**
 * tapd-cli 入口
 *
 * 环境变量：
 *   TAPD_API_ENDPOINT   API 端点（必须）
 *   TAPD_TOKEN          Bearer Token（必须）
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

const program = new Command()
program
  .name('tapd-cli')
  .description(
    'TAPD OpenAPI CLI 工具\n\n' +
    '实体：comment | story | bug | task | iteration | user |\n' +
    '       wiki | timesheet | attachment | document | tcase | testplan\n\n' +
    '参数格式：key=value（如 workspaceid=57724115 name="标题"）\n\n' +
    '环境变量：\n' +
    '  TAPD_API_ENDPOINT   API 端点（必须）\n' +
    '  TAPD_TOKEN          Bearer Token（必须）\n' +
    '  TAPD_WORKSPACE_IDS  默认项目 ID\n' +
    '  TAPD_NPC_ROLE       默认 author/creator\n' +
    '  TAPD_CLI_LOG        日志：1=text | json | silent（默认）'
  )
  .version('2.1.0')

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

// ─── 兼容 `<entity> --add/--list/...` 语法 ────────────────────────────────────
const ACTION_FLAGS = new Set([
  '--add', '--list', '--update', '--count', '--info', '--fields', '--workspaces',
  '--link', '--related-bugs', '--by-entity', '--download', '--upload',
  '--upload-image', '--upload-image-base64', '--get-image', '--batch-add',
  '--categories', '--add-category', '--story-by-tcase',
  '--details', '--progress', '--tcases', '--bugs', '--stories',
  '--link-story', '--unlink-story', '--link-plan', '--by-iteration',
  '--execute', '--assign', '--result', '--remove-from-plan',
  '--count-by-category', '--category-count', '--custom-fields', '--link-tcase',
])

const rawArgv = process.argv.map((arg, i) => (i >= 2 && ACTION_FLAGS.has(arg)) ? arg.slice(2) : arg)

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
