import { Command } from 'commander'
import { apiPost, apiGet, apiPostJson } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerTcase(program: Command): void {
  const cmd = program.command('tcase').description(
    '测试用例管理（AddTcase / BatchAddTcases / ListTcases / UpdateTcase / CountTcases / ' +
    'GetTcaseFieldsInfo / ListTcaseCategories / AddTcaseCategory / GetStoryByTcaseId）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建测试用例（POST /tcases）\n' +
      '必填: workspaceid  name\n' +
      '可选: category_id  status(normal/updating/abandon)\n' +
      '      priority(高/中/低)  type(功能测试/性能测试/安全性测试/其他)\n' +
      '      steps  precondition  expectation  creator\n' +
      '示例: tapd-cli tcase add workspaceid=123 name="登录功能测试" priority=高 creator=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, name }
      if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
      Object.assign(params, passThrough(kv, ['name'], []))
      printJson(await apiPost('/tcases', params))
    })

  cmd
    .command('batch-add [args...]')
    .description(
      '批量创建测试用例（POST /tcases/batch_save，JSON 数组）\n' +
      '必填: workspaceid  names(逗号分隔的用例名称列表)\n' +
      '可选: category_id  status  priority  type  creator（对所有用例生效）\n' +
      '说明: 每次最多 200 条\n' +
      '示例: tapd-cli tcase batch-add workspaceid=123 \\\n' +
      '              names="用例1,用例2,用例3" category_id=456 priority=高'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const names = kv['names'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!names) { console.error('错误: 缺少 names（逗号分隔）'); process.exit(1) }
      const common: Record<string, string> = {}
      if (!kv['creator'] && env.defaultAuthor) common['creator'] = env.defaultAuthor
      for (const [k, v] of Object.entries(kv)) {
        if (!['workspaceid', 'workspace_id', 'names'].includes(k)) common[k] = v
      }
      const tcases = names.split(',').map(n => ({ workspace_id: workspaceId, name: n.trim(), ...common }))
      printJson(await apiPostJson('/tcases/batch_save', tcases))
    })

  cmd
    .command('list [args...]')
    .description(
      '查询测试用例列表（GET /tcases）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status  priority  type  category_id  creator\n' +
      '      created  modified  limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli tcase list workspaceid=123 priority=高 limit=20'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcases', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新测试用例（POST /tcases）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  status  priority  type  steps  precondition  expectation  category_id\n' +
      '示例: tapd-cli tcase update workspaceid=123 id=456 status=abandon'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/tcases', { workspace_id: workspaceId, id, ...passThrough(kv, ['id'], []) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计测试用例数量（GET /tcases/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  priority  type  category_id  creator\n' +
      '示例: tapd-cli tcase count workspaceid=123 status=normal'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcases/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('fields [args...]')
    .description(
      '获取测试用例所有字段及候选值（GET /tcases/get_fields_info）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli tcase fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcases/get_fields_info', { workspace_id: workspaceId }))
    })

  cmd
    .command('categories [args...]')
    .description(
      '查询测试用例目录列表（GET /tcase_categories）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  parent_id  creator  created  modified  limit  page\n' +
      '示例: tapd-cli tcase categories workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcase_categories', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('add-category [args...]')
    .description(
      '创建测试用例目录（POST /tcase_categories）\n' +
      '必填: workspaceid  name\n' +
      '可选: description  parent_id(不传或传0为顶级)  creator\n' +
      '示例: tapd-cli tcase add-category workspaceid=123 name="登录模块" creator=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, name }
      if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
      Object.assign(params, passThrough(kv, ['name'], []))
      printJson(await apiPost('/tcase_categories', params))
    })

  cmd
    .command('story-by-tcase [args...]')
    .description(
      '根据测试用例 ID 查询关联的需求（GET /tcases/get_story_by_tcase_id）\n' +
      '必填: workspaceid  tcase-ids(逗号分隔)\n' +
      '示例: tapd-cli tcase story-by-tcase workspaceid=123 tcase-ids=456,789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const tcaseIds = kv['tcase-ids'] ?? kv['tcase_ids'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!tcaseIds) { console.error('错误: 缺少 tcase-ids'); process.exit(1) }
      printJson(await apiGet('/tcases/get_story_by_tcase_id', { workspace_id: workspaceId, tcase_ids: tcaseIds }))
    })

  cmd
    .command('execute [args...]')
    .description(
      '执行测试用例（POST /tcase_instance/execute）\n' +
      '必填: workspaceid  test-plan-id  tcase-id(逗号分隔，最多10条)  result-status(pass/no_pass/block)  last-executor\n' +
      '可选: result-remark\n' +
      '示例: tapd-cli tcase execute workspaceid=123 test-plan-id=456 tcase-id=789 result-status=pass last-executor=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      const resultStatus = kv['result-status'] ?? kv['result_status'] ?? ''
      const lastExecutor = kv['last-executor'] ?? kv['last_executor'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseId) { console.error('错误: 缺少 tcase-id'); process.exit(1) }
      if (!resultStatus) { console.error('错误: 缺少 result-status（pass/no_pass/block）'); process.exit(1) }
      if (!lastExecutor) { console.error('错误: 缺少 last-executor'); process.exit(1) }
      const params: Record<string, string> = {
        workspace_id: workspaceId, test_plan_id: testPlanId,
        tcase_id: tcaseId, result_status: resultStatus, last_executor: lastExecutor,
      }
      if (kv['result-remark'] ?? kv['result_remark']) params['result_remark'] = kv['result-remark'] ?? kv['result_remark']
      printJson(await apiPost('/tcase_instance/execute', params))
    })

  cmd
    .command('assign [args...]')
    .description(
      '分配测试用例执行人/负责人（POST /tcase_instance/assign）\n' +
      '必填: workspaceid  test-plan-id  (tcase-id 或 category-id 二选一)\n' +
      '可选: executor  assignee\n' +
      '示例: tapd-cli tcase assign workspaceid=123 test-plan-id=456 tcase-id=789 executor=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      const categoryId = kv['category-id'] ?? kv['category_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseId && !categoryId) { console.error('错误: tcase-id 和 category-id 至少传一个'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, test_plan_id: testPlanId }
      if (tcaseId) params['tcase_id'] = tcaseId
      if (categoryId) params['category_id'] = categoryId
      if (kv['executor']) params['executor'] = kv['executor']
      if (kv['assignee']) params['assignee'] = kv['assignee']
      printJson(await apiPost('/tcase_instance/assign', params))
    })

  cmd
    .command('result [args...]')
    .description(
      '获取测试用例执行结果（GET /tcase_instance/result）\n' +
      '必填: workspaceid  test-plan-id  tcase-id\n' +
      '示例: tapd-cli tcase result workspaceid=123 test-plan-id=456 tcase-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseId) { console.error('错误: 缺少 tcase-id'); process.exit(1) }
      printJson(await apiGet('/tcase_instance/result', { workspace_id: workspaceId, test_plan_id: testPlanId, tcase_id: tcaseId }))
    })

  cmd
    .command('link-plan [args...]')
    .description(
      '将测试用例关联到测试计划（POST /test_plans/create_tcase_relation）\n' +
      '必填: workspaceid  test-plan-id  tcase-ids(逗号分隔，最多10条)  creator\n' +
      '示例: tapd-cli tcase link-plan workspaceid=123 test-plan-id=456 tcase-ids=789,790 creator=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseIds = kv['tcase-ids'] ?? kv['tcase_ids'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseIds) { console.error('错误: 缺少 tcase-ids（逗号分隔，最多10条）'); process.exit(1) }
      if (!creator) { console.error('错误: 缺少 creator（或设置 TAPD_NPC_ROLE）'); process.exit(1) }
      printJson(await apiPost('/test_plans/create_tcase_relation', {
        workspace_id: workspaceId, test_plan_id: testPlanId, tcase_ids: tcaseIds, creator,
      }))
    })

  cmd
    .command('remove-from-plan [args...]')
    .description(
      '将测试用例移出测试计划（POST /tcase_instance/remove_tcase）\n' +
      '必填: workspaceid  test-plan-id  tcase-id(逗号分隔)\n' +
      '可选: story-id（用例关联了需求时需传，否则无法移出）\n' +
      '示例: tapd-cli tcase remove-from-plan workspaceid=123 test-plan-id=456 tcase-id=789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseId) { console.error('错误: 缺少 tcase-id'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, test_plan_id: testPlanId, tcase_id: tcaseId }
      if (kv['story-id'] ?? kv['story_id']) params['story_id'] = kv['story-id'] ?? kv['story_id']
      printJson(await apiPost('/tcase_instance/remove_tcase', params))
    })

  cmd
    .command('unlink-story [args...]')
    .description(
      '解除测试用例与需求及测试计划的三方关联（POST /tcase_instance/delete_tcase_story_relation）\n' +
      '必填: workspaceid  test-plan-id  tcase-id  story-id\n' +
      '示例: tapd-cli tcase unlink-story workspaceid=123 test-plan-id=456 tcase-id=789 story-id=101'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const testPlanId = kv['test-plan-id'] ?? kv['test_plan_id'] ?? ''
      const tcaseId = kv['tcase-id'] ?? kv['tcase_id'] ?? ''
      const storyId = kv['story-id'] ?? kv['story_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!testPlanId) { console.error('错误: 缺少 test-plan-id'); process.exit(1) }
      if (!tcaseId) { console.error('错误: 缺少 tcase-id'); process.exit(1) }
      if (!storyId) { console.error('错误: 缺少 story-id'); process.exit(1) }
      printJson(await apiPost('/tcase_instance/delete_tcase_story_relation', {
        workspace_id: workspaceId, test_plan_id: testPlanId, tcase_id: tcaseId, story_id: storyId,
      }))
    })

  cmd
    .command('count-by-category [args...]')
    .description(
      '按目录统计测试用例数量（GET /tcases/count_by_categories）\n' +
      '必填: workspaceid\n' +
      '可选: category-id(逗号分隔多个目录ID，含子目录累加)\n' +
      '示例: tapd-cli tcase count-by-category workspaceid=123 category-id=456,789'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId }
      const catId = kv['category-id'] ?? kv['category_id']
      if (catId) params['category_id'] = catId
      printJson(await apiGet('/tcases/count_by_categories', params))
    })

  cmd
    .command('category-count [args...]')
    .description(
      '统计测试用例目录数量（GET /tcase_categories/count）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  parent-id  creator  created  modified\n' +
      '示例: tapd-cli tcase category-count workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcase_categories/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('custom-fields [args...]')
    .description(
      '获取测试用例自定义字段配置（GET /tcases/custom_fields_settings）\n' +
      '必填: workspaceid\n' +
      '示例: tapd-cli tcase custom-fields workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcases/custom_fields_settings', { workspace_id: workspaceId }))
    })
}
