import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const cli = fileURLToPath(new URL('../../skills/tapd-cli/scripts/tapd-cli.cjs', import.meta.url))
const emptyList = { status: 1, data: [], info: 'success' }
const lists = [
  ['bug', '/bugs'],
  ['story', '/stories'],
  ['task', '/tasks'],
  ['iteration', '/iterations'],
  ['release', '/new_releases'],
  ['timesheet', '/timesheets'],
  ['testplan', '/test_plans'],
  ['tcase', '/tcases'],
  ['comment', '/comments'],
  ['checklist', '/check_lists'],
]

const taskTypes = { status: 1, data: [{ WorkitemType: { id: '1012345678901234567', english_name: 'TASK' } }] }

async function fixture(t, body = emptyList, types = taskTypes) {
  const requests = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    requests.push({ url, method: req.method })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(url.pathname === '/workitem_types' ? types : body))
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())))
  const run = (...args) => execFileAsync(process.execPath, [cli, ...args], {
    timeout: 10000,
    env: {
      ...process.env,
      TAPD_API_ENDPOINT: `http://127.0.0.1:${server.address().port}`,
      TAPD_TOKEN: 'test-token',
      TAPD_WORKSPACE_IDS: '999,888',
      TAPD_CLI_LOG: 'silent',
    },
  })
  return { requests, run }
}

for (const [entity, path] of lists) {
  for (const [name, args, params] of [
    ['默认排序', [], {}],
    ['显式升序覆盖', ['order=created asc'], { order: 'created asc' }],
    ['保留过滤及分页参数', ['workspace_id=123', 'limit=200', 'page=2', 'fields=id,created', 'id=456'], { workspace_id: '123', limit: '200', page: '2', fields: 'id,created', id: '456' }],
  ]) {
    test(`${entity} list ${name}`, async t => {
      const { requests, run } = await fixture(t)
      const result = await run(entity, 'list', ...args)
      assert.deepEqual(JSON.parse(result.stdout), emptyList)
      assert.equal(result.stderr, '')
      const expected = { workspace_id: '999', order: 'created desc', ...params }
      if (entity === 'story') {
        const lookup = requests.shift()
        assert.equal(lookup.method, 'GET')
        assert.equal(lookup.url.pathname, '/workitem_types')
        assert.equal(lookup.url.searchParams.get('workspace_id'), expected.workspace_id)
        assert.equal(lookup.url.searchParams.get('english_name'), 'task')
        assert.equal(lookup.url.searchParams.get('status'), '3')
        expected.workitem_type_id = `NOT_EQ<${taskTypes.data[0].WorkitemType.id}>`
      }
      assert.equal(requests.length, 1)
      assert.equal(requests[0].method, 'GET')
      assert.equal(requests[0].url.pathname, path)
      assert.deepEqual(requests[0].url.searchParams.getAll('order'), [expected.order])
      assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), expected)
    })
  }

  test(`${entity} list 帮助说明默认排序和覆盖方式`, async t => {
    const { requests, run } = await fixture(t)
    const result = await run(entity, 'list', '--help')
    assert.match(result.stdout, /order\(默认 created desc，可显式覆盖\)/)
    assert.equal(requests.length, 0)
  })
}

for (const [action, path] of [['list', '/stories'], ['count', '/stories/count']]) {
  test(`story ${action} 显式类别 ID 不触发默认类别查询`, async t => {
    const { requests, run } = await fixture(t)
    await run('story', action, 'workitem_type_id=456')
    assert.deepEqual(requests.map(r => r.url.pathname), [path])
    assert.equal(requests[0].url.searchParams.get('workitem_type_id'), '456')
  })

  test(`story ${action} 项目未启用任务类别时不限制类别`, async t => {
    const { requests, run } = await fixture(t, emptyList, emptyList)
    await run('story', action)
    assert.deepEqual(requests.map(r => r.url.pathname), ['/workitem_types', path])
    assert.equal(requests[1].url.searchParams.has('workitem_type_id'), false)
  })

  test(`story ${action} 类别探测响应异常时优雅降级（不崩溃且不限制类别）`, async t => {
    const { requests, run } = await fixture(t, emptyList, { status: 1, data: {} })
    await run('story', action)
    assert.deepEqual(requests.map(r => r.url.pathname), ['/workitem_types', path])
    assert.equal(requests[1].url.searchParams.has('workitem_type_id'), false)
  })
}

test('story count 排除任务并保留原有条件，不添加默认排序', async t => {
  const body = { status: 1, data: { count: 7 } }
  const { requests, run } = await fixture(t, body)
  const result = await run('story', 'count', 'workspaceid=123', 'status=planning')
  assert.deepEqual(JSON.parse(result.stdout), body)
  assert.deepEqual(requests.map(r => r.url.pathname), ['/workitem_types', '/stories/count'])
  assert.equal(requests[0].url.searchParams.get('workspace_id'), '123')
  assert.deepEqual(Object.fromEntries(requests[1].url.searchParams), {
    workspace_id: '123', status: 'planning', workitem_type_id: `NOT_EQ<${taskTypes.data[0].WorkitemType.id}>`,
  })
})

for (const [name, args, params] of [
  ['GNU 动作与参数', ['--list', '--workspaceid=123', '--order=modified desc'], { workspace_id: '123', order: 'modified desc' }],
  ['游标排序覆盖', ['list', 'cursor=456', 'order=id desc'], { cursor: '456', order: 'id desc' }],
  ['显式空排序透传', ['list', 'order='], { order: '' }],
]) {
  test(`bug list 支持${name}`, async t => {
    const { requests, run } = await fixture(t)
    await run('bug', ...args)
    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0].url.searchParams.getAll('order'), [params.order])
    assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { workspace_id: '999', ...params })
  })
}

for (const [args, path] of [
  [['bug', 'count'], '/bugs/count'],
  [['bug', 'fields'], '/bugs/get_fields_info'],
  [['story', 'categories'], '/story_categories'],
  [['tcase', 'categories'], '/tcase_categories'],
  [['attachment', 'list'], '/attachments'],
  [['attachment', 'by-entity', 'entry-id=456'], '/attachments'],
  [['document', 'list'], '/documents/get_workspace_documents'],
  [['wiki', 'list'], '/tapd_wikis'],
  [['launch', 'list'], '/launch_forms'],
  [['user', 'members'], '/workspaces/users'],
  [['user', 'workspaces'], '/open_user_app/workspace_list'],
  [['user', 'participant-projects', 'nick=test-user', 'company_id=123'], '/workspaces/user_participant_projects'],
]) {
  test(`${args.join(' ')} 不新增排序参数`, async t => {
    const { requests, run } = await fixture(t)
    await run(...args)
    assert.equal(requests.length, 1)
    assert.equal(requests[0].url.pathname, path)
    assert.equal(requests[0].url.searchParams.has('order'), false)
  })
}

test('返回满页时不修改响应、不额外翻页或请求计数', async t => {
  const body = {
    status: 1,
    data: [
      { Bug: { id: '1', created: '2026-10-01 00:00:00' } },
      { Bug: { id: '2', created: '2026-10-02 00:00:00' } },
    ],
    info: 'success',
  }
  const { requests, run } = await fixture(t, body)
  const result = await run('bug', 'list', 'limit=2')
  assert.deepEqual(JSON.parse(result.stdout), body)
  assert.equal(result.stderr, '')
  assert.equal(requests.length, 1)
  assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { workspace_id: '999', order: 'created desc', limit: '2' })
})
