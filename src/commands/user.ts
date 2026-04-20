import { Command } from 'commander'
import { apiGet } from '../lib/http.js'
import { printJson } from '../lib/utils.js'

export function registerUser(program: Command): void {
  const cmd = program.command('user').description('用户管理（GetUserInfo / ListWorkspaces）')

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
      '获取当前用户有权限的所有项目（GET /open_user_app/workspace_list）\n' +
      '无需额外参数\n' +
      '示例: tapd-cli user workspaces'
    )
    .action(async () => {
      printJson(await apiGet('/open_user_app/workspace_list', {}))
    })
}
