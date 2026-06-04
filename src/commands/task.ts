import { Command } from 'commander'
import { apiPost, apiGet } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

/**
 * 查询项目是否开通了新任务。
 * 通过 GET /workitem_types?english_name=task 查询，
 * 返回已启用的 task 类型的 workitem_type_id（无则返回 null）。
 */
async function getNewTaskWorkitemTypeId(workspaceId: string): Promise<string | null> {
  try {
    const res = await apiGet('/workitem_types', {
      workspace_id: workspaceId,
      english_name: 'task',
      status: '3',  // 3=已启用
      limit: '10',
    }) as any
    const list: any[] = res?.data ?? []
    const found = list.find((item: any) => {
      const wt = item?.WorkitemType ?? item
      const eng: string = wt?.english_name ?? ''
      return eng.toLowerCase() === 'task'
    })
    if (!found) return null
    const wt = found?.WorkitemType ?? found
    return wt?.id ?? null
  } catch {
    return null
  }
}

export function registerTask(program: Command): void {
  const cmd = program.command('task').description(
    '任务管理（AddTask / ListTasks / UpdateTask / CountTasks）'
  )

  cmd
    .command('add [args...]')
    .description(
      '创建任务（自动判断新旧任务）\n' +
      '- 新任务项目：POST /stories + workitem_type_id（自动探测 task 类别）\n' +
      '- 旧任务项目：POST /tasks\n' +
      '必填: workspaceid  name\n' +
      '可选: owner  cc  creator  priority_label(High/Middle/Low/Nice To Have)\n' +
      '      story_id  iteration_id  begin(YYYY-MM-DD)  due(YYYY-MM-DD)\n' +
      '      effort  label  description(HTML)\n' +
      '      parent_id  父需求ID，创建子任务时传当前需求ID\n' +
      '示例: tapd-cli task add workspaceid=123 name="修复登录Bug" owner=user1 story_id=456\n' +
      '      tapd-cli task add workspaceid=123 name="子任务" parent_id=需求ID'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const name = kv['name'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!name) { console.error('错误: 缺少 name'); process.exit(1) }

      const newTaskWorkitemTypeId = await getNewTaskWorkitemTypeId(workspaceId)
      console.error(`[task add] 探测新任务 workitem_type_id: ${newTaskWorkitemTypeId ?? '未找到，使用旧任务接口'}`)

      if (newTaskWorkitemTypeId) {
        // 新任务项目：通过需求接口创建任务类别需求
        console.error(`[task add] 走新任务分支: POST /stories workitem_type_id=${newTaskWorkitemTypeId}`)
        const params: Record<string, string> = { workspace_id: workspaceId, name, workitem_type_id: newTaskWorkitemTypeId }
        if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
        Object.assign(params, passThrough(kv, ['name']))
        const res = await apiPost('/stories', params) as any
        const id = res?.data?.Story?.id
        if (id && env.siteUrl) console.error(`[task add] 访问地址: ${env.siteUrl}/tapd_fe/${workspaceId}/story/detail/${id}`)
        printJson(res)
      } else {
        // 旧任务项目：POST /tasks
        console.error(`[task add] 走旧任务分支: POST /tasks`)
        const params: Record<string, string> = { workspace_id: workspaceId, name }
        if (!kv['creator'] && env.defaultAuthor) params['creator'] = env.defaultAuthor
        Object.assign(params, passThrough(kv, ['name']))
        const res = await apiPost('/tasks', params) as any
        const id = res?.data?.Task?.id
        if (id && env.siteUrl) console.error(`[task add] 访问地址: ${env.siteUrl}/${workspaceId}/prong/tasks/view/${id}`)
        printJson(res)
      }
    })

  cmd
    .command('list [args...]')
    .description(
      '查询任务列表（GET /tasks）\n' +
      '必填: workspaceid\n' +
      '可选: id  name  status(open/progressing/done)  owner  story_id  iteration_id\n' +
      '      creator  begin  due  created  modified  label  priority_label\n' +
      '      limit(默认30,最大200)  page  order  fields\n' +
      '示例: tapd-cli task list workspaceid=123 status=progressing owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tasks', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('update [args...]')
    .description(
      '更新任务（POST /tasks）\n' +
      '必填: workspaceid  id\n' +
      '可选: name  status(open/progressing/done)  owner  priority_label\n' +
      '      begin  due  story_id  iteration_id  effort  description(HTML)\n' +
      '      auto_complete_effort=1（状态流转到 done 时自动补齐工时）\n' +
      '      current_user  label\n' +
      '示例: tapd-cli task update workspaceid=123 id=456 status=done'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id'); process.exit(1) }
      printJson(await apiPost('/tasks', { workspace_id: workspaceId, id, ...passThrough(kv, ['id']) }))
    })

  cmd
    .command('count [args...]')
    .description(
      '统计任务数量（GET /tasks/count）\n' +
      '必填: workspaceid\n' +
      '可选: status  owner  story_id  iteration_id  creator 等\n' +
      '示例: tapd-cli task count workspaceid=123 status=open owner=user1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tasks/count', { workspace_id: workspaceId, ...passThrough(kv) }))
    })
}
