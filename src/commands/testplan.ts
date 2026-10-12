import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerTestplan(program: Command): void {
  const cmd = program.command('testplan').description(
    '测试计划管理（AddTestPlan / ListTestPlans / UpdateTestPlan / CountTestPlans / ' +
    'GetTestPlanDetails / GetTestPlanProgress / GetTestPlanTcases / GetTestPlanBugs / ' +
    'GetTestPlanRelativeStories / CreateStoryRelation）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建测试计划（POST /test_plans）\n' +
      '必填: workspaceid  name\n' +
      '可选: description(HTML)  owner  status(open/close)  type\n' +
      '      start_date(YYYY-MM-DD)  end_date(YYYY-MM-DD)  iteration_id  version  creator\n' +
      '示例: tapd-cli testplan add workspaceid=123 name="Sprint-12测试计划" owner=user1 \\\n' +
      '              start_date=2026-04-17 end_date=2026-04-30'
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
      printJson(await apiPost('/test_plans', params))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询测试计划列表（GET /test_plans）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/close)  owner  iteration_id  version\n' +
      '      start_date  end_date  creator  modifier  created  modified\n' +
      '      limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli testplan list workspaceid=123 status=open'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/test_plans', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新测试计划（POST /test_plans）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  description(HTML)  owner  status(open/close)  type\n' +
      '      start_date  end_date  version  modifier\n' +
      '示例: tapd-cli testplan update workspaceid=123 id=456 status=close'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/test_plans', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计测试计划数量（GET /test_plans/count）\n' +
      '必填: workspaceid\n' +
      '可选: name  status  owner  iteration_id  version  creator\n' +
      '示例: tapd-cli testplan count workspaceid=123 status=open'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/test_plans/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('details [args...]')
    .description(
      '获取测试计划测试结果（GET /test_plans/details）\n' +
      '必填: workspaceid  id\n' +
      '可选: last_executor  include_repeat=1（获取所有数据含重复执行）\n' +
      '示例: tapd-cli testplan details workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/details', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('progress [args...]')
    .description(
      '获取测试计划执行进度（GET /test_plans/progress）\n' +
      '必填: workspaceid  id\n' +
      '示例: tapd-cli testplan progress workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/progress', { workspace_id: workspaceId, id }))
    })

  cmd
    .command('tcases [args...]')
    .description(
      '获取测试计划下的测试用例（GET /test_plans/get_test_plan_tcase）\n' +
      '必填: workspaceid  id\n' +
      '可选: limit  page\n' +
      '示例: tapd-cli testplan tcases workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/get_test_plan_tcase', { workspace_id: workspaceId, test_plan_id: id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('bugs [args...]')
    .description(
      '获取测试计划关联的缺陷（GET /test_plans/result_relation_bugs）\n' +
      '必填: workspaceid  id\n' +
      '示例: tapd-cli testplan bugs workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/result_relation_bugs', { workspace_id: workspaceId, id }))
    })

  cmd
    .command('stories [args...]')
    .description(
      '获取测试计划关联的需求（GET /test_plans/get_relative_stories）\n' +
      '必填: workspaceid  id\n' +
      '示例: tapd-cli testplan stories workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/get_relative_stories', { workspace_id: workspaceId, test_plan_id: id }))
    })

  cmd
    .command('link-story [args...]')
    .description(
      '创建测试计划与需求的关联关系（POST /test_plans/create_story_relation）\n' +
      '必填: workspaceid  id(测试计划ID)  story-id(逗号分隔，支持多个)  creator\n' +
      '示例: tapd-cli testplan link-story workspaceid=123 id=456 story-id=789,790 creator=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      if (!creator) { console.error('错误: 缺少 creator（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      printJson(await apiPost('/test_plans/create_story_relation', {
        workspace_id: workspaceId, plan_id: id, story_ids: storyId, creator,
      }))
    })

  cmd
    .command('unlink-story [args...]')
    .description(
      '解除测试计划与需求的关联关系（POST /test_plans/delete_story_relation）\n' +
      '必填: workspaceid  plan-id  story-ids(逗号分隔，最多10条)  creator\n' +
      '示例: tapd-cli testplan unlink-story workspaceid=123 plan-id=456 story-ids=789,790 creator=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const planId = kv['plan-id'] ?? kv['plan_id'] ?? ''
      const storyIds = kv['story-ids'] ?? kv['story_ids'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!planId) { console.error('错误: 缺少 plan-id'); process.exit(1) }
      if (!storyIds) { console.error('错误: 缺少 story-ids（逗号分隔，最多10条）'); process.exit(1) }
      if (!creator) { console.error('错误: 缺少 creator（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      printJson(await apiPost('/test_plans/delete_story_relation', {
        workspace_id: workspaceId, plan_id: planId, story_ids: storyIds, creator,
      }))
    })

  cmd
    .command('by-iteration [args...]')
    .description(
      '获取迭代下的测试计划（GET /test_plans/get_by_iteration_id）\n' +
      '必填: workspaceid  iteration-id\n' +
      '可选: limit  page  order\n' +
      '示例: tapd-cli testplan by-iteration workspaceid=123 iteration-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const iterationId = kv['iteration-id'] ?? kv['iteration_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!iterationId) { console.error('错误: 缺少 iteration-id'); process.exit(1) }
      printJson(await apiGet('/test_plans/get_by_iteration_id', {
        workspace_id: workspaceId, iteration_id: iterationId, ...passThrough(kv, ['iteration-id', 'iteration_id']),
      }))
    })

  cmd
    .command('fields [args...]')
    .description(
      '获取测试计划所有字段及候选值（GET /test_plans/get_fields_info）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli testplan fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/test_plans/get_fields_info', { workspace_id: workspaceId }))
    })

  cmd
    .command('tcase-relation [args...]')
    .description(
      '获取测试计划与测试用例关联关系（GET /test_plans/get_tcase_relation）\n' +
      '必填: workspaceid  id(测试计划ID)\n' +
      '可选: limit  page\n' +
      '示例: tapd-cli testplan tcase-relation workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（测试计划ID）'); process.exit(1) }
      printJson(await apiGet('/test_plans/get_tcase_relation', { workspace_id: workspaceId, test_plan_id: id, ...passThrough(kv, ['id']) }))
    })
}
