import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerLaunch(program: Command): void {
  const cmd = program.command('launch').description(
    '发布评审管理（AddLaunch / ListLaunches / UpdateLaunch / CountLaunches / ' +
    'Templates / CustomFields / Logs / AddAccessory / GetAccessories）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建发布评审（POST /launch_forms）\n' +
      '必填: workspaceid  creator  template-id\n' +
      '可选: title  iteration-id  release-id\n' +
      '      version-type(Alpha版本/Beta版本/正式版本/Preview版本)\n' +
      '      baseline  release-model(Client/Web/Server)\n' +
      '      roadmap-version  release-type(全发布/正常发布/紧急发布/灰度发布/简便发布)\n' +
      '      signed-by  archived-by  cc  custom-field-*\n' +
      '示例: tapd-cli launch add workspaceid=123 creator=user1 template-id=456 title="v1.0发布评审" iteration-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const creator = kv['creator'] ?? env.defaultAuthor ?? ''
      const templateId = kv['template-id'] ?? kv['template_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!creator) { console.error('错误: 缺少 creator'); process.exit(1) }
      if (!templateId) { console.error('错误: 缺少 template-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, creator, template_id: templateId }
      // 处理连字符风格参数
      const aliases: Record<string, string> = {
        'version-type': 'version_type',
        'release-model': 'release_model',
        'roadmap-version': 'roadmap_version',
        'release-type': 'release_type',
        'signed-by': 'signed_by',
        'archived-by': 'archived_by',
        'change-type': 'change_type',
        'change-notifier': 'change_notifier',
        'iteration-id': 'iteration_id',
        'release-id': 'release_id',
      }
      for (const [dash, under] of Object.entries(aliases)) {
        const v = kv[dash] ?? kv[under]
        if (v) params[under] = v
      }
      Object.assign(params, passThrough(kv, ['creator', 'template-id', 'template_id', ...Object.keys(aliases), ...Object.values(aliases)]))
      printJson(await apiPost('/launch_forms', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询发布评审列表（GET /launch_forms）\n' +
      '必填: workspaceid\n' +
      '可选: id  title  status(initial/auditing/signing/sign_completed/finished)\n' +
      '      creator  created  version-type  release-type  change-type\n' +
      '      signed-by  archived-by  cc  change-notifier\n' +
      '      limit(默认30,最大200)  page  fields\n' +
      '示例: tapd-cli launch list workspaceid=123 status=auditing limit=10'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/launch_forms', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新发布评审（POST /launch_forms）\n' +
      '必填: workspaceid  id\n' +
      '可选: title  status(initial/auditing/signing/sign_completed/finished)\n' +
      '      version-type  release-type  change-type  release-model\n' +
      '      signed-by  archived-by  cc  change-notifier  signer-comment  remark\n' +
      '      release-result(release_success/release_fail)  release-comment\n' +
      '说明: status=finished 时 release-result 必填；\n' +
      '      release-result=release_fail 时 release-comment 必填\n' +
      '示例: tapd-cli launch update workspaceid=123 id=456 status=finished release-result=release_success'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, id }
      const aliases: Record<string, string> = {
        'version-type': 'version_type',
        'release-model': 'release_model',
        'roadmap-version': 'roadmap_version',
        'release-type': 'release_type',
        'change-type': 'change_type',
        'signed-by': 'signed_by',
        'archived-by': 'archived_by',
        'change-notifier': 'change_notifier',
        'signer-comment': 'signer_comment',
        'release-result': 'release_result',
        'release-comment': 'release_comment',
      }
      for (const [dash, under] of Object.entries(aliases)) {
        const v = kv[dash] ?? kv[under]
        if (v) params[under] = v
      }
      Object.assign(params, passThrough(kv, ['id', ...Object.keys(aliases), ...Object.values(aliases)]))
      printJson(await apiPost('/launch_forms', params))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计发布评审数量（GET /launch_forms/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  creator  created  version-type  release-type 等\n' +
      '示例: tapd-cli launch count workspaceid=123 status=auditing'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/launch_forms/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('templates [args...]')
    .description(
      '获取发布评审模板列表（GET /launch_forms/templates）\n' +
      '必填: workspaceid\n' +
      '说明: 返回 template.id 和 template.name，id 用于创建评审时传 template-id\n' +
      '示例: tapd-cli launch templates workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/launch_forms/templates', { workspace_id: workspaceId }))
    })

  cmd
    .command('custom-fields [args...]')
    .description(
      '获取发布评审自定义字段配置（GET /launch_forms/custom_fields_settings）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli launch custom-fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/launch_forms/custom_fields_settings', { workspace_id: workspaceId }))
    })

  cmd
    .command('logs [args...]')
    .description(
      '获取发布评审日志（GET /launch_forms/get_activity_logs）\n' +
      '必填: workspaceid  form-id\n' +
      '说明: 返回评审过程中各步骤的操作记录（评审/签发/初始化等）\n' +
      '示例: tapd-cli launch logs workspaceid=123 form-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const formId = kv['form-id'] ?? kv['form_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!formId) { console.error('错误: 缺少 form-id'); process.exit(1) }
      printJson(await apiGet('/launch_forms/get_activity_logs', { workspace_id: workspaceId, form_id: formId }))
    })

  cmd
    .command('add-accessory [args...]')
    .description(
      '创建发布评审依据（POST /launch_accessories）\n' +
      '必填: workspaceid  form-id  type  content\n' +
      '说明: type 目前仅支持 launch_url，content 为 URL 地址\n' +
      '示例: tapd-cli launch add-accessory workspaceid=123 form-id=456 type=launch_url content=https://example.com'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const formId = kv['form-id'] ?? kv['form_id'] ?? ''
      const type = kv['type'] ?? ''
      const content = kv['content'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!formId) { console.error('错误: 缺少 form-id'); process.exit(1) }
      if (!type) { console.error('错误: 缺少 type（目前仅支持 launch_url）'); process.exit(1) }
      if (!content) { console.error('错误: 缺少 content（URL 地址）'); process.exit(1) }
      printJson(await apiPost('/launch_accessories', { workspace_id: workspaceId, form_id: formId, type, content }))
    })

  cmd
    .command('get-accessories [args...]')
    .description(
      '获取发布评审依据列表（GET /launch_accessories）\n' +
      '必填: workspaceid  form-id\n' +
      '可选: id  created-by  created\n' +
      '示例: tapd-cli launch get-accessories workspaceid=123 form-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const formId = kv['form-id'] ?? kv['form_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!formId) { console.error('错误: 缺少 form-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, form_id: formId }
      const createdBy = kv['created-by'] ?? kv['created_by']
      if (createdBy) params['created_by'] = createdBy
      Object.assign(params, passThrough(kv, ['form-id', 'form_id', 'created-by', 'created_by']))
      printJson(await apiGet('/launch_accessories', params))
    })
}
