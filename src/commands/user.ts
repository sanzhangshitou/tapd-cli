import { Command } from 'commander'
import { apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'

export function registerUser(program: Command): void {
  const cmd = program.command('user').description('用户管理（GetUserInfo / ListWorkspaces / Members）')

  cmd
    .command('info')
    .description(
      '获取当前 Token 对应的用户信息（GET /users/info）\n' +
      '无需额外参数\n' +
      '示例: tapd-cli user info'
    )
    .action(async () => {
      printJson(await apiGet('/users/info', {}))
    })

  cmd
    .command('workspaces')
    .description(
      '获取当前用户担任管理员的项目列表（GET /open_user_app/workspace_list）\n' +
      '注意: 仅返回当前用户是管理员的项目，非全部有权限的项目\n' +
      '无需额外参数\n' +
      '示例: tapd-cli user workspaces'
    )
    .action(async () => {
      printJson(await apiGet('/open_user_app/workspace_list', {}))
    })

  cmd
    .command('members [args...]')
    .description(
      '获取项目成员列表（GET /workspaces/users）\n' +
      '必填: workspaceid\n' +
      '可选: user(昵称，多个用逗号分隔)  fields(user,user_id,role_id,name,email,real_join_time)\n' +
      '示例: tapd-cli user members workspaceid=58316812\n' +
      '示例: tapd-cli user members workspaceid=58316812 fields=user,name,email'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/workspaces/users', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
