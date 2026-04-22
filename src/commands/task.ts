import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerTask(program: Command): void {
  const cmd = program.command('task').description(
    '任务管理（AddTask / ListTasks / UpdateTask / CountTasks）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建任务（POST /tasks）\n' +
      '必填: workspaceid  name\n' +
      '可选: owner  cc  creator  priority_label(High/Middle/Low/Nice To Have)\n' +
      '      story_id  iteration_id  begin(YYYY-MM-DD)  due(YYYY-MM-DD)\n' +
      '      effort  label  description(HTML)\n' +
      '示例: tapd-cli task add workspaceid=123 name="修复登录Bug" owner=user1 story_id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, name }
      if (!kv['owner'] && env.defaultAuthor) params['owner'] = env.defaultAuthor
      if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
      Object.assign(params, passThrough(kv, ['name']))
      printJson(await apiPost('/tasks', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询任务列表（GET /tasks）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/progressing/done)  owner  story_id  iteration_id\n' +
      '      creator  begin  due  created  modified  label  priority_label\n' +
      '      limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli task list workspaceid=123 status=progressing owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tasks', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新任务（POST /tasks）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  status(open/progressing/done)  owner  priority_label\n' +
      '      begin  due  story_id  iteration_id  effort  description(HTML)\n' +
      '      auto_complete_effort=1（状态流转到 done 时自动补齐工时）\n' +
      '      current_user  label\n' +
      '示例: tapd-cli task update workspaceid=123 id=456 status=done'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/tasks', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计任务数量（GET /tasks/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  owner  story_id  iteration_id  creator 等\n' +
      '示例: tapd-cli task count workspaceid=123 status=open owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tasks/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
