import { Command } from 'commander'
import { apiPost, apiPostJson, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson, validateCustomFields } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerStory(program: Command): void {
  const cmd = program.command('story').description(
    '需求管理（AddStory / ListStories / UpdateStory / CountStories / GetFields / ' +
    'Changes / CustomFields / Categories / Copy / LinkBug / GetStoryTcase / AddStoryTcase / ' +
    'TemplateList / TemplateFields）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建需求（POST /stories）\n' +
      '必填: workspaceid  name\n' +
      '可选: priority_label(High/Middle/Low)  owner  cc  developer  creator\n' +
      '      description(HTML)  begin(YYYY-MM-DD)  due(YYYY-MM-DD)  iteration_id\n' +
      '      category_id  workitem_type_id  release_id  label  parent_id\n' +
      '      business_value  size  effort  source  type  feature  tech_risk\n' +
      '示例: tapd-cli story add workspaceid=123 name="新需求" priority_label=High owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      await validateCustomFields(kv, workspaceId, '/stories/custom_fields_settings')
      const params: Record<string, string> = { workspace_id: workspaceId, name }
      if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
      Object.assign(params, passThrough(kv, ['name']))
      printJson(await apiPost('/stories', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询需求列表（GET /stories）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status  v_status  with_v_status=1  priority_label  owner\n' +
      '      iteration_id  include_sub_iteration=1  category_id  include_sub_category=1\n' +
      '      creator  developer  begin  due  created  modified  parent_id  ancestor_id\n' +
      '      label  release_id  limit(默认30,最大200)  page  order  fields\n' +
      '提示: 推荐用 v_status=规划中 而非 status（中文更直观，不依赖项目配置的英文Key）\n' +
      '示例: tapd-cli story list workspaceid=123 v_status=规划中 with_v_status=1 limit=10'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/stories', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新需求（POST /stories）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  status  v_status  priority_label  owner  description(HTML)\n' +
      '      iteration_id  category_id  begin  due  effort  effort_completed\n' +
      '      remain  exceed  label  is_auto_close_task(0/1)  current_user\n' +
      '示例: tapd-cli story update workspaceid=123 id=456 status=developing'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      await validateCustomFields(kv, workspaceId, '/stories/custom_fields_settings')
      printJson(await apiPost('/stories', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计需求数量（GET /stories/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  v_status  priority_label  owner  iteration_id  category_id 等\n' +
      '示例: tapd-cli story count workspaceid=123 status=planning'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/stories/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('fields [args...]')
    .description(
      '获取需求所有字段及候选值（GET /stories/get_fields_info）\n' +
      '必填: workspaceid\n' +
      '说明: 返回 status/iteration_id/category_id 等动态枚举值的中英文映射\n' +
      '示例: tapd-cli story fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/stories/get_fields_info', { workspace_id: workspaceId }))
    })

  cmd
    .command('related-bugs [args...]')
    .description(
      '获取需求关联的缺陷（GET /stories/get_related_bugs）\n' +
      '必填: workspaceid  story-id\n' +
      '示例: tapd-cli story related-bugs workspaceid=123 story-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      printJson(await apiGet('/stories/get_related_bugs', { workspace_id: workspaceId, story_id: storyId }))
    })

  cmd
    .command('link [args...]')
    .description(
      '创建需求间关联关系（POST /stories/add_story_link_relations）\n' +
      '必填: workspaceid  src-story-id  target-story-id\n' +
      '示例: tapd-cli story link workspaceid=123 src-story-id=456 target-story-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const srcId = kv['src-story-id'] ?? kv['src_story_id'] ?? ''
      const targetId = kv['target-story-id'] ?? kv['target_story_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!srcId) { console.error('错误: 缺少 src-story-id'); process.exit(1) }
      if (!targetId) { console.error('错误: 缺少 target-story-id'); process.exit(1) }
      printJson(await apiPost('/stories/add_story_link_relations', {
        workspace_id: workspaceId, src_story_id: srcId, target_story_id: targetId,
      }))
    })

  cmd
    .command('get-tcase [args...]')
    .description(
      '获取需求关联的测试用例（GET /stories/get_story_tcase）\n' +
      '必填: workspaceid  story-id\n' +
      '可选: include-test-plan(1/0，默认1，是否包含测试计划信息)\n' +
      '返回: TestPlanStoryTcaseRelation 数组（含 tcase_id, test_plan_id, story_id, creator, created）\n' +
      '示例: tapd-cli story get-tcase workspaceid=123 story-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, story_id: storyId }
      const includeTestPlan = kv['include-test-plan'] ?? kv['include_test_plan']
      if (includeTestPlan) params['include_test_plan'] = includeTestPlan
      printJson(await apiGet('/stories/get_story_tcase', params))
    })

  cmd
    .command('add-tcase [args...]')
    .description(
      '关联测试用例到需求（POST /stories/add_story_tcase）\n' +
      '必填: workspaceid  story-id  tcase-id(逗号分隔，最多20条)\n' +
      '可选: test-plan-id\n' +
      '示例: tapd-cli story add-tcase workspaceid=123 story-id=456 tcase-id=789,790'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      if (!tcaseId) { console.error('错误: 缺少 tcase-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, story_id: storyId, tcase_id: tcaseId }
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id']
      if (testPlanId) params['test_plan_id'] = testPlanId
      printJson(await apiPost('/stories/add_story_tcase', params))
    })

  cmd
    .command('changes [args...]')
    .description(
      '获取需求变更历史（GET /story_changes）\n' +
      '必填: workspaceid  (story-id 或 created 二选一)\n' +
      '可选: story-id  created(YYYY-MM-DD)  creator  change-type  change-field\n' +
      '      limit(默认30,最大100)  page  order  fields\n' +
      '示例: tapd-cli story changes workspaceid=123 story-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const storyId = kv['story-id'] ?? kv['story_id']
      if (storyId) params['story_id'] = storyId
      Object.assign(params, passThrough(kv, ['story-id', 'story_id']))
      printJson(await apiGet('/story_changes', params))
    })

  cmd
    .command('changes-count [args...]')
    .description(
      '获取需求变更次数（GET /story_changes/count）\n' +
      '必填: workspaceid  (story-id 或 created 二选一)\n' +
      '可选: story-id  created(YYYY-MM-DD)  creator  change-type\n' +
      '示例: tapd-cli story changes-count workspaceid=123 story-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const storyId = kv['story-id'] ?? kv['story_id']
      if (storyId) params['story_id'] = storyId
      Object.assign(params, passThrough(kv, ['story-id', 'story_id']))
      printJson(await apiGet('/story_changes/count', params))
    })

  cmd
    .command('custom-fields [args...]')
    .description(
      '获取需求自定义字段配置（GET /stories/custom_fields_settings）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli story custom-fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/stories/custom_fields_settings', { workspace_id: workspaceId }))
    })

  cmd
    .command('categories [args...]')
    .description(
      '获取需求分类列表（GET /story_categories）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  parent_id  created  modified  limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli story categories workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/story_categories', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('category-count [args...]')
    .description(
      '获取需求分类数量（GET /story_categories/count）\n' +
      '必填: workspaceid\n' +
      '可选: name  parent_id\n' +
      '示例: tapd-cli story category-count workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/story_categories/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('copy [args...]')
    .description(
      '复制需求到目标项目（POST /stories/copy_story）\n' +
      '必填: workspaceid  src-story-id  dst-workspace-id\n' +
      '可选: sync-fields(all 或 逗号分隔的字段名)  new-creator\n' +
      '示例: tapd-cli story copy workspaceid=123 src-story-id=456 dst-workspace-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const srcStoryId = kv['src-story-id'] ?? kv['src_story_id'] ?? kv['id'] ?? ''
      const dstWorkspaceId = kv['dst-workspace-id'] ?? kv['dst_workspace_id'] ?? workspaceId
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!srcStoryId) { console.error('错误: 缺少 src-story-id'); process.exit(1) }
      if (!dstWorkspaceId) { console.error('错误: 缺少 dst-workspace-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, src_story_id: srcStoryId, dst_workspace_id: dstWorkspaceId }
      if (kv['sync-fields'] ?? kv['sync_fields']) params['sync_fields'] = kv['sync-fields'] ?? kv['sync_fields']
      if (kv['new-creator'] ?? kv['new_creator']) params['new_creator'] = kv['new-creator'] ?? kv['new_creator']
      printJson(await apiPost('/stories/copy_story', params))
    })

  cmd
    .command('link-bug [args...]')
    .description(
      '创建需求与缺陷关联关系（POST /relations）\n' +
      '必填: workspaceid  story-id  bug-id\n' +
      '示例: tapd-cli story link-bug workspaceid=123 story-id=456 bug-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      printJson(await apiPost('/relations', {
        workspace_id: workspaceId, source_type: 'story', source_id: storyId, target_type: 'bug', target_id: bugId,
      }))
    })

  cmd
    .command('unlink-bug [args...]')
    .description(
      '解除需求与缺陷关联关系（POST /stories/remove_story_bug_raletions）\n' +
      '必填: workspaceid  story-id  bug-id\n' +
      '示例: tapd-cli story unlink-bug workspaceid=123 story-id=456 bug-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      const bugId = kv['bug-id'] ?? kv['bug_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      if (!bugId) { console.error('错误: 缺少 bug-id'); process.exit(1) }
      printJson(await apiPost('/stories/remove_story_bug_raletions', {
        workspace_id: workspaceId, story_id: storyId, bug_id: bugId,
      }))
    })

  cmd
    .command('all-links [args...]')
    .description(
      '获取需求与其它需求的所有关联关系（GET /stories/get_link_stories）\n' +
      '必填: workspaceid  story-id\n' +
      '示例: tapd-cli story all-links workspaceid=123 story-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      printJson(await apiGet('/stories/get_link_stories', { workspace_id: workspaceId, story_id: storyId }))
    })

  cmd
    .command('batch-update [args...]')
    .description(
      '批量更新需求（POST /stories/batch_update_story）\n' +
      '必填: workspaceid  workitems(JSON数组)\n' +
      '示例: tapd-cli story batch-update workspaceid=123 workitems=\'[{"id":"456","status":"developing"}]\''
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const workitems = kv['workitems'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!workitems) { console.error('错误: 缺少 workitems（JSON数组）'); process.exit(1) }
      const items = JSON.parse(workitems)
      printJson(await apiPostJson('/stories/batch_update_story', { workspace_id: workspaceId, workitems: items }))
    })

  cmd
    .command('template-list [args...]')
    .description(
      '获取需求模板列表（GET /stories/template_list）\n' +
      '必填: workspaceid\n' +
      '可选: workitem-type-id(需求类别ID，用于过滤指定类别下的模板)\n' +
      '说明: 返回项目下所有需求模板，含模板ID、名称、是否默认、创建人等\n' +
      '示例: tapd-cli story template-list workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const workitemTypeId = kv['workitem-type-id'] ?? kv['workitem_type_id']
      if (workitemTypeId) params['workitem_type_id'] = workitemTypeId
      printJson(await apiGet('/stories/template_list', params))
    })

  cmd
    .command('template-fields [args...]')
    .description(
      '获取需求模板字段详情（GET /stories/get_default_story_template）\n' +
      '必填: workspaceid  template-id\n' +
      '可选: use-priority-label(0/1，是否用 priority_label 替换 priority 字段，默认0)\n' +
      '说明: 返回指定模板下所有字段的默认值、必填状态及联动规则\n' +
      '示例: tapd-cli story template-fields workspaceid=123 template-id=1010104801000002561'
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
      printJson(await apiGet('/stories/get_default_story_template', params))
    })
}
