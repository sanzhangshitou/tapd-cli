import { Command } from 'commander'
import { apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'

export function registerIteration(program: Command): void {
  const cmd = program.command('iteration').description('迭代管理（ListIterations）')

  cmd
    .command('list [args...]')
    .description(
      '查询迭代列表（GET /iterations）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/done，或中文自定义状态)  creator\n' +
      '      startdate  enddate  created  modified  workitem_type_id\n' +
      '      limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli iteration list workspaceid=123 status=open'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/iterations', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })
}
