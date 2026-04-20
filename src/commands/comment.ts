import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, ensureHtml, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerComment(program: Command): void {
  const cmd = program.command('comment').description('评论管理（AddComment / ListComments / CountComments）')

  cmd
    .command('add [args...]')
    .description(
      '添加评论（POST /comments）\n' +
      '必填: workspaceid  entry-type(stories/bug/bug_remark/tasks)  entry-id  description\n' +
      '可选: author(默认 $TAPD_NPC_ROLE)  root-id  reply-id\n' +
      '说明: description 支持 HTML，也可传纯文本（自动包裹 <p>）\n' +
      '      回复评论时需同时传 root-id 和 reply-id（root=线程根，reply=被回复评论）\n' +
      '示例: tapd-cli comment add workspaceid=123 entry-type=stories entry-id=456 \\\n' +
      '              description="<p>内容</p>"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const entryType = kv['entry-type'] ?? kv['entry_type'] ?? ''
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? ''
      const description = kv['description'] ?? ''
      const author = kv['author'] ?? env.defaultAuthor
      const rootId = kv['root-id'] ?? kv['root_id'] ?? ''
      const replyId = kv['reply-id'] ?? kv['reply_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!entryType) { console.error('错误: 缺少 entry-type（stories/bug/bug_remark/tasks）'); process.exit(1) }
      if (!entryId) { console.error('错误: 缺少 entry-id'); process.exit(1) }
      if (!description) { console.error('错误: 缺少 description'); process.exit(1) }
      if (!author) { console.error('错误: 缺少 author（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      const params: Record<string, string> = {
        workspace_id: workspaceId, entry_type: entryType, entry_id: entryId,
        author, description: ensureHtml(description),
      }
      if (rootId) params['root_id'] = rootId
      if (replyId) params['reply_id'] = replyId
      printJson(await apiPost('/comments', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询评论列表（GET /comments）\n' +
      '必填: workspaceid\n' +
      '可选: id  entry-type  entry-id  author  root-id  reply-id\n' +
      '      created  modified  limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli comment list workspaceid=123 entry-type=stories entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/comments', { workspace_id: workspaceId, ...passThrough(kv) }))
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
