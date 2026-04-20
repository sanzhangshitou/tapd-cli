import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, ensureHtml, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerWiki(program: Command): void {
  const cmd = program.command('wiki').description(
    'Wiki 管理（AddWiki / ListWikis / UpdateWiki / CountWikis）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建 Wiki（POST /tapd_wikis）\n' +
      '必填: workspaceid  name  creator\n' +
      '可选: description(HTML富文本)  markdown_description(Markdown，与 description 二选一)\n' +
      '      note  parent_wiki_id(不传或传0表示顶级)\n' +
      '示例: tapd-cli wiki add workspaceid=123 name="API设计文档" creator=user1 \\\n' +
      '              markdown_description="# 标题"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      if (!creator) { console.error('错误: 缺少 creator（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, name, creator }
      for (const [k, v] of Object.entries(kv)) {
        if (['workspaceid', 'workspace_id', 'name', 'creator'].includes(k)) continue
        params[k] = (k === 'description') ? ensureHtml(v) : v
      }
      printJson(await apiPost('/tapd_wikis', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询 Wiki 列表（GET /tapd_wikis）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  creator  modifier  note  created  modified  limit  page\n' +
      '示例: tapd-cli wiki list workspaceid=123 creator=user1 limit=20'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tapd_wikis', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新 Wiki（POST /tapd_wikis）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  description(HTML)  markdown_description(Markdown)  note  parent_wiki_id\n' +
      '示例: tapd-cli wiki update workspaceid=123 id=456 name="新标题"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, id }
      for (const [k, v] of Object.entries(kv)) {
        if (['workspaceid', 'workspace_id', 'id'].includes(k)) continue
        params[k] = (k === 'description') ? ensureHtml(v) : v
      }
      printJson(await apiPost('/tapd_wikis', params))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计 Wiki 数量（GET /tapd_wikis/count）\n' +
      '必填: workspaceid\n' +
      '可选: name  creator  modifier  created  modified\n' +
      '示例: tapd-cli wiki count workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tapd_wikis/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
