import { Command } from 'commander'
import { apiPost, apiPostJson, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson, validateCustomFields } from '../lib/utils.js'

export function registerBug(program: Command): void {
  const cmd = program.command('bug').description(
    '缺陷管理（AddBug / ListBugs / UpdateBug / CountBugs / GetFields / ' +
    'Changes / CustomFields / Copy / LinkBug / RelatedStories / LinkTcase / ' +
    'TemplateList / TemplateFields）'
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
      '      version_report  version_fix  version_test  version_close\n' +
      '      resolution  label  effort  source  origin_bug_id\n' +
      '      custom_field_*（随项目配置）\n' +
      '示例: tapd-cli bug add workspaceid=123 title="登录崩溃" severity=serious current_owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const title = kv['title'] ?? kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!title) { console.error('错误: 缺少 title'); process.exit(1) }
      await validateCustomFields(kv, workspaceId, '/bugs/custom_fields_settings')
      printJson(await apiPost('/bugs', { workspace_id: workspaceId, title, ...passThrough(kv, ['title', 'name']) }))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询缺陷列表（GET /bugs）\n' +
      '必填: workspaceid\n' +
      '可选: id  title  status  v_status  severity  priority_label  current_owner\n' +
      '      reporter  iteration_id  module  resolution  created  modified  deadline\n' +
      '      label  limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli bug list workspaceid=123 status=new severity=fatal limit=20'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/bugs', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新缺陷（POST /bugs）\n' +
      '必填: workspaceid  id\n' +
      '可选: title  status  v_status  severity  priority_label  current_owner\n' +
      '      resolution(fixed/ignore/duplicated/failed/intentional/...)\n' +
      '      description(HTML)  deadline  current_user  keep_owner(0/1)  label\n' +
      '      iteration_id  module  feature  version_report  version_fix\n' +
      '      version_test  version_close  fixer  te  de  cc  participator\n' +
      '      reporter  effort  remark  origin_bug_id  source\n' +
      '      custom_field_*（随项目配置）\n' +
      '说明: 除 id 外所有 key=value 参数原样透传给原生 API，上面仅为常用字段；\n' +
      '      官方文档未列 iteration_id，但实测原生 API 支持，可用于补挂/调整迭代\n' +
      '示例: tapd-cli bug update workspaceid=123 id=456 status=resolved resolution=fixed\n' +
      '      tapd-cli bug update workspaceid=123 id=456 iteration_id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      await validateCustomFields(kv, workspaceId, '/bugs/custom_fields_settings')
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

  cmd
    .command('changes [args...]')
    .description(
      '获取缺陷变更历史（GET /bug_changes）\n' +
      '必填: workspaceid  (bug-id 或 created 二选一)\n' +
      '可选: bug-id  created(YYYY-MM-DD)  author  field  limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli bug changes workspaceid=123 bug-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const bugId = kv['bug-id'] ?? kv['bug_id']
      if (bugId) params['bug_id'] = bugId
      Object.assign(params, passThrough(kv, ['bug-id', 'bug_id']))
      printJson(await apiGet('/bug_changes', params))
    })

  cmd
    .command('changes-count [args...]')
    .description(
      '获取缺陷变更次数（GET /bug_changes/count）\n' +
      '必填: workspaceid  (bug-id 或 created 二选一)\n' +
      '可选: bug-id  created(YYYY-MM-DD)  author  field\n' +
      '示例: tapd-cli bug changes-count workspaceid=123 bug-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const bugId = kv['bug-id'] ?? kv['bug_id']
      if (bugId) params['bug_id'] = bugId
      Object.assign(params, passThrough(kv, ['bug-id', 'bug_id']))
      printJson(await apiGet('/bug_changes/count', params))
    })

  cmd
    .command('custom-fields [args...]')
    .description(
      '获取缺陷自定义字段配置（GET /bugs/custom_fields_settings）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli bug custom-fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/bugs/custom_fields_settings', { workspace_id: workspaceId }))
    })

  cmd
    .command('related-stories [args...]')
    .description(
      '获取缺陷关联的需求ID（GET /bugs/get_related_stories）\n' +
      '必填: workspaceid  bug-id\n' +
      '示例: tapd-cli bug related-stories workspaceid=123 bug-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      printJson(await apiGet('/bugs/get_related_stories', { workspace_id: workspaceId, bug_id: bugId }))
    })

  cmd
    .command('copy [args...]')
    .description(
      '复制缺陷到目标项目（POST /bugs/copy_bug）\n' +
      '必填: workspaceid  src-bug-id  dst-workspace-id\n' +
      '可选: sync-fields(all 或 逗号分隔的字段名)  new-creator\n' +
      '示例: tapd-cli bug copy workspaceid=123 src-bug-id=456 dst-workspace-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const srcBugId = kv['src-bug-id'] ?? kv['src_bug_id'] ?? kv['id'] ?? ''
      const dstWorkspaceId = kv['dst-workspace-id'] ?? kv['dst_workspace_id'] ?? workspaceId
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!srcBugId) { console.error('错误: 缺少 src-bug-id'); process.exit(1) }
      if (!dstWorkspaceId) { console.error('错误: 缺少 dst-workspace-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, src_bug_id: srcBugId, dst_workspace_id: dstWorkspaceId }
      if (kv['sync-fields'] ?? kv['sync_fields']) params['sync_fields'] = kv['sync-fields'] ?? kv['sync_fields']
      if (kv['new-creator'] ?? kv['new_creator']) params['new_creator'] = kv['new-creator'] ?? kv['new_creator']
      printJson(await apiPost('/bugs/copy_bug', params))
    })

  cmd
    .command('link-bug [args...]')
    .description(
      '关联缺陷（POST /bugs/link_bugs）\n' +
      '必填: workspaceid  bug-id  relate-bugs(逗号分隔的关联缺陷ID)\n' +
      '示例: tapd-cli bug link-bug workspaceid=123 bug-id=456 relate-bugs=789,790'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      const relateBugs = kv['relate-bugs'] ?? kv['relate_bugs'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      if (!relateBugs) { console.error('错误: 缺少 relate-bugs'); process.exit(1) }
      printJson(await apiPost('/bugs/link_bugs', {
        workspace_id: workspaceId, bug_id: bugId, relate_bugs: relateBugs,
      }))
    })

  cmd
    .command('unlink-bug [args...]')
    .description(
      '取消关联缺陷（POST /bugs/delete_link_bugs）\n' +
      '必填: workspaceid  bug-id  link-ids(逗号分隔的关联ID)\n' +
      '示例: tapd-cli bug unlink-bug workspaceid=123 bug-id=456 link-ids=789,790'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      const linkIds = kv['link-ids'] ?? kv['link_ids'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      if (!linkIds) { console.error('错误: 缺少 link-ids'); process.exit(1) }
      printJson(await apiPost('/bugs/delete_link_bugs', {
        workspace_id: workspaceId, bug_id: bugId, link_ids: linkIds,
      }))
    })

  cmd
    .command('all-links [args...]')
    .description(
      '获取缺陷与其它缺陷的所有关联关系（GET /bugs/get_link_bugs）\n' +
      '必填: workspaceid  bug-id\n' +
      '示例: tapd-cli bug all-links workspaceid=123 bug-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      printJson(await apiGet('/bugs/get_link_bugs', { workspace_id: workspaceId, bug_id: bugId }))
    })

  cmd
    .command('batch-update [args...]')
    .description(
      '批量更新缺陷（POST /bugs/batch_update_bug）\n' +
      '必填: workspaceid  workitems(JSON数组)\n' +
      '示例: tapd-cli bug batch-update workspaceid=123 workitems=\'[{"id":"456","status":"resolved"}]\''
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const workitems = kv['workitems'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!workitems) { console.error('错误: 缺少 workitems（JSON数组）'); process.exit(1) }
      const items = JSON.parse(workitems)
      printJson(await apiPostJson('/bugs/batch_update_bug', { project_id: workspaceId, workitems: items }))
    })

  cmd
    .command('template-list [args...]')
    .description(
      '获取缺陷模板列表（GET /bugs/template_list）\n' +
      '必填: workspaceid\n' +
      '说明: 返回项目下所有缺陷模板，含模板ID、名称、是否默认、创建人等\n' +
      '示例: tapd-cli bug template-list workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/bugs/template_list', { workspace_id: workspaceId }))
    })

  cmd
    .command('template-fields [args...]')
    .description(
      '获取缺陷模板字段详情（GET /bugs/get_default_bug_template）\n' +
      '必填: workspaceid  template-id\n' +
      '可选: use-priority-label(0/1，是否用 priority_label 替换 priority 字段，默认0)\n' +
      '说明: 返回指定模板下所有字段的默认值与必填状态\n' +
      '示例: tapd-cli bug template-fields workspaceid=123 template-id=1010104801000068639'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const templateId = kv['template-id'] ?? kv['template_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!templateId) { console.error('错误: 缺少 template-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, template_id: templateId }
      const upl = kv['use-priority-label'] ?? kv['use_priority_label']
      if (upl) params['use_priority_label'] = upl
      printJson(await apiGet('/bugs/get_default_bug_template', params))
    })
}
