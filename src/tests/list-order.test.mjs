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

async function fixture(t, body = emptyList) {
  const requests = []
  const server = createServer((req, res) => {
    requests.push({ url: new URL(req.url, 'http://localhost'), method: req.method })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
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
      assert.equal(requests.length, 1)
      assert.equal(requests[0].method, 'GET')
      assert.equal(requests[0].url.pathname, path)
      assert.deepEqual(requests[0].url.searchParams.getAll('order'), [params.order ?? 'created desc'])
      assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { workspace_id: '999', order: 'created desc', ...params })
    })
  }

  test(`${entity} list 帮助说明默认排序和覆盖方式`, async t => {
    const { requests, run } = await fixture(t)
    const result = await run(entity, 'list', '--help')
    assert.match(result.stdout, /order\(默认 created desc，可显式覆盖\)/)
    assert.equal(requests.length, 0)
  })
}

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
  [['story', 'count'], '/stories/count'],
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
