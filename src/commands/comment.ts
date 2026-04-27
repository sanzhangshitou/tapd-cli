import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, ensureHtml, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

// ─── entry-type 自动适配映射 ─────────────────────────────────────────────────
// 用户可能输入各种写法，统一归一化为 API 接受的值
const ENTRY_TYPE_ALIASES: Record<string, string> = {
  // 需求
  stories: 'stories', story: 'stories', 需求: 'stories',
  // 缺陷
  bug: 'bug', bugs: 'bug', 缺陷: 'bug',
  // 缺陷备注
  bug_remark: 'bug_remark', bugremark: 'bug_remark', 'bug-remark': 'bug_remark', 缺陷备注: 'bug_remark',
  // 任务
  tasks: 'tasks', task: 'tasks', 任务: 'tasks',
}
const VALID_ENTRY_TYPES = ['stories', 'bug', 'bug_remark', 'tasks'] as const

/**
 * 校验并自动适配 entry-type
 * - 支持别名（story→stories, bugs→bug, task→tasks 等）
 * - 大小写不敏感
 * - 错误时给出友好提示及建议
 */
function normalizeEntryType(raw: string): string {
  const lower = raw.trim().toLowerCase()
  const mapped = ENTRY_TYPE_ALIASES[lower]
  if (mapped) {
    if (lower !== mapped) {
      console.error(`💡 entry-type 自动适配: "${raw}" → "${mapped}"`)
    }
    return mapped
  }
  // 未匹配到，尝试模糊匹配给建议
  const candidates = Object.keys(ENTRY_TYPE_ALIASES).filter(k => k.includes(lower) || lower.includes(k))
  console.error(`错误: entry-type "${raw}" 不合法`)
  console.error(`合法值: ${VALID_ENTRY_TYPES.join(' / ')}`)
  if (candidates.length > 0) {
    console.error(`你是不是想输入: ${candidates.slice(0, 3).join(' 或 ')} ？`)
  }
  console.error(`\n示例: tapd-cli comment add entry-type=stories entry-id=123456 description="评论内容"`)
  process.exit(1)
}

/**
 * 去除 HTML 标签，返回纯文本；null/undefined 原样返回
 */
function stripHtml(html: string | null | undefined): string | null | undefined {
  if (html == null) return html
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim()
}

/**
 * 处理评论列表响应，默认将 description 替换为纯文本；full=true 时保留原始 HTML
 */
function processCommentList(data: unknown, full: boolean): unknown {
  if (full || !Array.isArray((data as any)?.data)) return data
  const result = JSON.parse(JSON.stringify(data)) as { data: Array<{ Comment?: { description?: string | null } }> }
  for (const item of result.data) {
    if (item.Comment && item.Comment.description != null) {
      item.Comment.description = stripHtml(item.Comment.description) ?? null
    }
  }
  return result
}

export function registerComment(program: Command): void {
  const cmd = program.command('comment').description('评论管理（AddComment / ListComments / CountComments）')

  cmd
    .command('add [args...]')
    .description(
      '添加评论（POST /comments）\n\n' +
      '必填: workspaceid  entry-type  entry-id  description\n' +
      '可选: author(默认 $TAPD_NPC_ROLE)  root-id  reply-id\n\n' +
      'entry-type 合法值（支持自动适配，大小写不敏感）：\n' +
      '  stories    需求评论（别名: story, 需求）\n' +
      '  bug        缺陷评论（别名: bugs, 缺陷）\n' +
      '  bug_remark 缺陷备注（别名: bug-remark, bugremark）\n' +
      '  tasks      任务评论（别名: task, 任务）\n\n' +
      'description 支持三种格式（自动检测，无需手动指定）：\n' +
      '  • HTML      — 直接使用，如 "<p>内容</p>"\n' +
      '  • Markdown  — 自动转为 HTML（支持标题/列表/表格/代码块/加粗等）\n' +
      '  • 纯文本    — 自动包裹 <p> 标签\n\n' +
      '回复评论: root-id + reply-id 需同时提供\n' +
      '  • 回复根评论: root-id = reply-id = 被回复评论 ID\n' +
      '  • 回复子评论: root-id = 线程根评论 ID, reply-id = 被回复评论 ID\n\n' +
      '示例:\n' +
      '  # 1. 添加简单评论\n' +
      '  tapd-cli comment add workspaceid=123 entry-type=stories entry-id=456 \\\n' +
      '          description="<p>这是一条评论</p>"\n\n' +
      '  # 2. 使用 Markdown（自动转 HTML）\n' +
      '  tapd-cli comment add workspaceid=123 entry-type=bug entry-id=789 \\\n' +
      '          description="## 分析结果\n' +
      '  - 问题1: 空指针\n' +
      '  - 问题2: 内存泄漏\n' +
      '  > **结论**: 需要修复"\n\n' +
      '  # 3. 回复评论\n' +
      '  tapd-cli comment add workspaceid=123 entry-type=stories entry-id=456 \\\n' +
      '          root-id=100040 reply-id=100040 description="<p>同意</p>"\n\n' +
      '  # 4. 纯文本（自动包裹 <p>）\n' +
      '  tapd-cli comment add entry-type=task entry-id=789 description="已完成修复"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const rawEntryType = kv['entry-type'] ?? kv['entry_type'] ?? kv['entrytype'] ?? env.defaultEntryType
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? kv['entryid'] ?? env.defaultEntryId
      const description = kv['description'] ?? kv['desc'] ?? ''
      const author = kv['author'] ?? env.defaultAuthor
      const rootId = kv['root-id'] ?? kv['root_id'] ?? env.defaultRootId
      const replyId = kv['reply-id'] ?? kv['reply_id'] ?? env.defaultReplyId

      // ─── 参数校验 + 友好提示 ────────────────────────────────────────────
      const errors: string[] = []
      if (!workspaceId) errors.push('  ✗ workspaceid — 项目 ID（或设置 TAPD_WORKSPACE_IDS 环境变量）')
      if (!rawEntryType) errors.push('  ✗ entry-type  — 评论类型: stories / bug / bug_remark / tasks')
      if (!entryId) errors.push('  ✗ entry-id    — 业务对象 ID（需求/缺陷/任务的 ID）')
      if (!description) errors.push('  ✗ description — 评论内容（支持 HTML / Markdown / 纯文本）')
      if (!author) errors.push('  ✗ author      — 评论人（或设置 TAPD_NPC_ROLE 环境变量）')

      if (errors.length > 0) {
        console.error('错误: 缺少必填参数：\n' + errors.join('\n'))
        console.error('\n完整示例:')
        console.error('  tapd-cli comment add workspaceid=12345678 entry-type=stories \\')
        console.error('          entry-id=1131372104001000001 author=npc_user \\')
        console.error('          description="## 分析结果\\n- 问题1\\n- 问题2\\n> **结论**: 需要修复"')
        process.exit(1)
      }

      // 自动适配 entry-type
      const entryType = normalizeEntryType(rawEntryType)

      // 回复评论校验：root-id 和 reply-id 必须同时提供
      if ((rootId && !replyId) || (!rootId && replyId)) {
        console.error('错误: root-id 和 reply-id 需同时提供')
        console.error('  回复根评论: root-id=评论ID reply-id=评论ID')
        console.error('  回复子评论: root-id=线程根评论ID reply-id=被回复评论ID')
        process.exit(1)
      }

      // 构建请求参数（description 自动检测 Markdown/HTML/纯文本）
      const params: Record<string, string> = {
        workspace_id: workspaceId, entry_type: entryType, entry_id: entryId,
        author, description: ensureHtml(description),
      }
      if (rootId) params['root_id'] = rootId
      if (replyId) params['reply_id'] = replyId
      const res = await apiPost('/comments', params) as { data?: { Comment?: { id?: string } } }
      const commentId = res?.data?.Comment?.id ?? null
      if (commentId) {
        console.log("[COMMENT_CONTENT_START]")
        console.log(`${description}`)
        console.log("[COMMENT_CONTENT_END]")
      }
    })

  cmd
    .command('list [args...]')
    .description(
      '查询评论列表（GET /comments）\n' +
      '必填: workspaceid\n' +
      '可选: id  entry-type  entry-id  author  root-id  reply-id\n' +
      '      created  modified  limit(默认30,最大200)  page  order  fields\n' +
      '      --full  输出完整 HTML（默认只输出纯文本）\n' +
      '示例: tapd-cli comment list workspaceid=123 entry-type=stories entry-id=456\n' +
      '      tapd-cli comment list workspaceid=123 entry-type=stories entry-id=456 --full'
    )
    .option('--full', '输出完整 HTML description（默认只输出纯文本）', false)
    .action(async (rawArgs: string[], opts: { full?: boolean }) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const res = await apiGet('/comments', { workspace_id: workspaceId, ...passThrough(kv) })
      printJson(processCommentList(res, !!opts.full))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计评论数量（GET /comments/count）\n' +
      '必填: workspaceid\n' +
      '可选: entry-type  entry-id  author  created  modified\n' +
      '示例: tapd-cli comment count workspaceid=123 entry-type=bug entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/comments/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
