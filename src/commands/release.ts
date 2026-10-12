import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'

export function registerRelease(program: Command): void {
  const cmd = program.command('release').description(
    '发布计划管理（AddRelease / ListReleases / UpdateRelease / CountReleases）\n' +
    '注：旧版接口路径 /releases，新版接口路径 /new_releases，参数完全相同'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建发布计划（POST /new_releases）\n' +
      '必填: workspaceid  name  startdate  enddate\n' +
      '可选: description  creator\n' +
      '示例: tapd-cli release add workspaceid=123 name="v1.0发布" startdate=2024-01-01 enddate=2024-01-31'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      const startdate = kv['startdate'] ?? kv['start-date'] ?? ''
      const enddate = kv['enddate'] ?? kv['end-date'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      if (!startdate) { console.error('错误: 缺少 startdate (YYYY-MM-DD)'); process.exit(1) }
      if (!enddate) { console.error('错误: 缺少 enddate (YYYY-MM-DD)'); process.exit(1) }
      printJson(await apiPost('/new_releases', {
        workspace_id: workspaceId, name, startdate, enddate,
        ...passThrough(kv, ['name', 'startdate', 'start-date', 'enddate', 'end-date']),
      }))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询发布计划列表（GET /new_releases）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/done)  startdate  enddate  creator  created  modified\n' +
      '      limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli release list workspaceid=123 status=open limit=10'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/new_releases', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新发布计划（POST /new_releases）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  description  startdate  enddate  status(open/done)\n' +
      '示例: tapd-cli release update workspaceid=123 id=456 status=done'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/new_releases', {
        workspace_id: workspaceId, id, ...passThrough(kv, ['id']),
      }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计发布计划数量（GET /new_releases/count）\n' +
      '必填: workspaceid\n' +
      '可选: name  status(open/done)  startdate  enddate  creator  created  modified\n' +
      '示例: tapd-cli release count workspaceid=123 status=open'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/new_releases/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
