import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerTimesheet(program: Command): void {
  const cmd = program.command('timesheet').description(
    '工时管理（AddTimesheet / ListTimesheets / UpdateTimesheet / CountTimesheets）'
  )

  cmd
    .command('add [args...]')
    .description(
      '新建花费工时（POST /timesheets）\n' +
      '必填: workspaceid  entity_type(story/task/bug)  entity_id  timespent  owner\n' +
      '可选: timeremain  spentdate(YYYY-MM-DD)  memo\n' +
      '注意: 同一 entity_type+entity_id+spentdate+owner 只能有一条记录\n' +
      '示例: tapd-cli timesheet add workspaceid=123 entity_type=story entity_id=456 \\\n' +
      '              timespent=8 owner=user1 spentdate=2026-04-17 memo="开发"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const entityType = kv['entity_type'] ?? kv['entity-type'] ?? ''
      const entityId = kv['entity_id'] ?? kv['entity-id'] ?? ''
      const timespent = kv['timespent'] ?? ''
      const owner = kv['owner'] ?? env.defaultAuthor
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!entityType) { console.error('错误: 缺少 entity_type（story/task/bug）'); process.exit(1) }
      if (!entityId) { console.error('错误: 缺少 entity_id'); process.exit(1) }
      if (!timespent) { console.error('错误: 缺少 timespent（小时）'); process.exit(1) }
      if (!owner) { console.error('错误: 缺少 owner（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      const skip = new Set(['workspaceid', 'workspace_id', 'entity_type', 'entity-type', 'entity_id', 'entity-id', 'timespent', 'owner'])
      const params: Record<string, string> = { workspace_id: workspaceId, entity_type: entityType, entity_id: entityId, timespent, owner }
      for (const [k, v] of Object.entries(kv)) {
        if (!skip.has(k)) params[k] = v
      }
      printJson(await apiPost('/timesheets', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询花费工时列表（GET /timesheets）\n' +
      '必填: workspaceid\n' +
      '可选: id  entity_type  entity_id  owner  spentdate  created  modified\n' +
      '      is_delete(0/1)  include_parent_story_timesheet(0/1)  memo\n' +
      '      limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli timesheet list workspaceid=123 entity_type=story entity_id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/timesheets', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新花费工时（POST /timesheets）\n' +
      '必填: workspaceid  id\n' +
      '可选: timespent  timeremain  memo\n' +
      '示例: tapd-cli timesheet update workspaceid=123 id=456 timespent=4 memo="下午完成"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/timesheets', { workspace_id: workspaceId, id, ...passThrough(kv, ['id'], []) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计花费工时数量（GET /timesheets/count）\n' +
      '必填: workspaceid\n' +
      '可选: entity_type  entity_id  owner  spentdate  is_delete\n' +
      '示例: tapd-cli timesheet count workspaceid=123 owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/timesheets/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
