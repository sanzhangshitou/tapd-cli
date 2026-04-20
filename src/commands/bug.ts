import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'

export function registerBug(program: Command): void {
  const cmd = program.command('bug').description(
    '缺陷管理（AddBug / ListBugs / UpdateBug / CountBugs / GetBugFieldsInfo）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建缺陷（POST /bugs）\n' +
      '必填: workspaceid  title\n' +
      '可选: priority_label(urgent/high/medium/low)\n' +
      '      severity(fatal/serious/normal/prompt/advice)\n' +
      '      current_owner  cc  reporter  participator  te  de  fixer  confirmer\n' +
      '      description(HTML)  deadline(YYYY-MM-DD)  iteration_id  module  feature\n' +
      '      version_report  resolution  label  effort\n' +
      '示例: tapd-cli bug add workspaceid=123 title="登录崩溃" severity=serious current_owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const title = kv['title'] ?? kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!title) { console.error('错误: 缺少 title'); process.exit(1) }
      printJson(await apiPost('/bugs', { workspace_id: workspaceId, title, ...passThrough(kv, ['title', 'name']) }))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询缺陷列表（GET /bugs）\n' +
      '必填: workspaceid\n' +
      '可选: id  title  status  v_status  severity  priority_label  current_owner\n' +
      '      reporter  iteration_id  module  resolution  created  modified  deadline\n' +
      '      label  limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli bug list workspaceid=123 status=new severity=fatal limit=20'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/bugs', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新缺陷（POST /bugs）\n' +
      '必填: workspaceid  id\n' +
      '可选: title  status  v_status  severity  priority_label  current_owner\n' +
      '      resolution(fixed/ignore/duplicated/failed/intentional/...)\n' +
      '      description(HTML)  deadline  current_user  keep_owner(0/1)  label\n' +
      '示例: tapd-cli bug update workspaceid=123 id=456 status=resolved resolution=fixed'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/bugs', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计缺陷数量（GET /bugs/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  severity  priority_label  current_owner  resolution 等\n' +
      '示例: tapd-cli bug count workspaceid=123 status=new severity=serious'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/bugs/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('fields [args...]')
    .description(
      '获取缺陷所有字段及候选值（GET /bugs/get_fields_info）\n' +
      '必填: workspaceid\n' +
      '可选: all_options=1（也返回已关闭的选项）\n' +
      '说明: 返回 status/severity/resolution/iteration_id 等枚举的中英文映射\n' +
      '示例: tapd-cli bug fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const ao = kv['all_options'] ?? kv['all-options']
      if (ao) params['all_options'] = ao
      printJson(await apiGet('/bugs/get_fields_info', params))
    })

  cmd
    .command('link-tcase [args...]')
    .description(
      '获取缺陷关联的测试用例执行结果（GET /tcases/get_bug_link_tcase）\n' +
      '必填: workspaceid  bug-id\n' +
      '示例: tapd-cli bug link-tcase workspaceid=123 bug-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      printJson(await apiGet('/tcases/get_bug_link_tcase', { workspace_id: workspaceId, bug_id: bugId }))
    })
}
