import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerStory(program: Command): void {
  const cmd = program.command('story').description(
    '需求管理（AddStory / ListStories / UpdateStory / CountStories / ' +
    'GetStoryFieldsInfo / GetRelatedBugs / GetStoryTcase / AddStoryLinkRelations）'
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
}
