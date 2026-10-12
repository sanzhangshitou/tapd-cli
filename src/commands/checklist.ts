import { Command } from 'commander'
import { apiPost, apiGet, apiDelete } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerChecklist(program: Command): void {
  const cmd = program.command('checklist').description(
    '检查清单管理（GetCheckLists / AddCheckList / UpdateCheckList / DeleteCheckList）'
  )

  cmd
    .command('list [args...]')
    .description(
      '查询检查清单列表（GET /check_lists）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/done)  owner  cc  creator  begin  due\n' +
      '      created  modified  completed  relate-entity-type  relate-entity-id\n' +
      '      custom-field-two  custom_field_*  limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli checklist list workspaceid=123 status=open\n' +
      '      tapd-cli checklist list workspaceid=123 relate-entity-type=bug relate-entity-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/check_lists', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })

  cmd
    .command('add [args...]')
    .description(
      '新建检查清单（POST /check_lists）\n' +
      '必填: workspaceid  name  relate-entity-type(story/bug)  relate-entity-id\n' +
      '可选: owner  cc  creator(默认 $TAPD_NPC_ROLE)  begin  due\n' +
      '      custom-field-two  cus_{自定义字段别名}  custom_field_*\n' +
      '注意: 检查清单必须绑定到需求或缺陷，单个父对象最多 200 条\n' +
      '示例: tapd-cli checklist add workspaceid=123 name="上线检查" \\\n' +
      '              relate-entity-type=story relate-entity-id=456 owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      const relateEntityType = kv['relate-entity-type'] ?? kv['relate_entity_type'] ?? kv['relateentitytype'] ?? ''
      const relateEntityId = kv['relate-entity-id'] ?? kv['relate_entity_id'] ?? kv['relateentityid'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor

      // ─── 参数校验 + 友好提示 ────────────────────────────────────────────
      const errors: string[] = []
      if (!workspaceId) errors.push('  ✗ workspaceid        — 项目 ID（或设置 TAPD_WORKSPACE_IDS 环境变量）')
      if (!name) errors.push('  ✗ name               — 标题')
      if (!relateEntityType) errors.push('  ✗ relate-entity-type — 关联对象类型: story / bug')
      if (!relateEntityId) errors.push('  ✗ relate-entity-id   — 关联对象 ID（需求/缺陷的 ID）')

      if (errors.length > 0) {
        console.error('错误: 缺少必填参数：\n' + errors.join('\n'))
        console.error('\n完整示例:')
        console.error('  tapd-cli checklist add workspaceid=12345678 name="上线检查" \\')
        console.error('          relate-entity-type=story relate-entity-id=1131372104001000001')
        process.exit(1)
      }

      // 校验关联对象类型（仅支持 story / bug）
      if (!['story', 'bug'].includes(relateEntityType.toLowerCase())) {
        console.error(`错误: relate-entity-type "${relateEntityType}" 不合法，仅支持 story / bug`)
        process.exit(1)
      }

      const skip = new Set([
        'workspaceid', 'workspace_id', 'name',
        'relate-entity-type', 'relate_entity_type', 'relateentitytype',
        'relate-entity-id', 'relate_entity_id', 'relateentityid',
        'creator',
      ])
      const params: Record<string, string> = {
        workspace_id: workspaceId,
        name,
        relate_entity_type: relateEntityType,
        relate_entity_id: relateEntityId,
      }
      if (creator) params['creator'] = creator
      for (const [k, v] of Object.entries(kv)) {
        if (!skip.has(k)) params[k] = v
      }
      printJson(await apiPost('/check_lists', params))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新检查清单（POST /check_lists）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  status(open/done，done 会写入完成时间，open 会清空)  owner\n' +
      '      current-user(变更人)  cc  begin  due  custom-field-two  cus_{...}  custom_field_*\n' +
      '注意: 完成/重新开启检查清单通过更新 status 完成，无需单独调用工作流接口\n' +
      '示例: tapd-cli checklist update workspaceid=123 id=456 status=done\n' +
      '      tapd-cli checklist update workspaceid=123 id=456 name="新标题"'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（检查清单 ID）'); process.exit(1) }
      printJson(await apiPost('/check_lists', { workspace_id: workspaceId, id, ...passThrough(kv, ['id'], []) }))
    })

  cmd
    .command('delete [args...]')
    .description(
      '删除检查清单（DELETE /check_lists）\n' +
      '必填: workspaceid  id  current-user(当前操作人，非创建人需为项目管理员)\n' +
      '示例: tapd-cli checklist delete workspaceid=123 id=456 current-user=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      const currentUser = kv['current-user'] ?? kv['current_user'] ?? env.defaultUserName ?? env.defaultAuthor

      const errors: string[] = []
      if (!workspaceId) errors.push('  ✗ workspaceid  — 项目 ID（或设置 TAPD_WORKSPACE_IDS 环境变量）')
      if (!id) errors.push('  ✗ id           — 检查清单 ID')
      if (!currentUser) errors.push('  ✗ current-user — 当前操作人（或设置 TAPD_USER_NAME / TAPD_NPC_ROLE 环境变量）')

      if (errors.length > 0) {
        console.error('错误: 缺少必填参数：\n' + errors.join('\n'))
        console.error('\n完整示例:')
        console.error('  tapd-cli checklist delete workspaceid=12345678 id=1010104801122100052 current-user=user1')
        process.exit(1)
      }

      printJson(await apiDelete('/check_lists', { workspace_id: workspaceId, id, current_user: currentUser }))
    })
}
