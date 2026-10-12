import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../../skills/tapd-cli/scripts/tapd-cli.cjs', import.meta.url))
const projects = { status: 1, data: [{ Workspace: { id: '123', name: '测试项目' } }], info: 'success' }

async function fixture(t, body = projects, statusCode = 200) {
  const requests = []
  const server = createServer((req, res) => {
    requests.push({ url: new URL(req.url, 'http://localhost'), method: req.method, auth: req.headers.authorization })
    res.writeHead(statusCode, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())))

  const run = (...args) => new Promise((resolve, reject) => {
    execFile(process.execPath, [cli, 'user', ...args], {
      timeout: 10000,
      env: {
        ...process.env,
        TAPD_API_ENDPOINT: `http://127.0.0.1:${server.address().port}`,
        TAPD_TOKEN: 'test-token',
        TAPD_WORKSPACE_IDS: '999',
        TAPD_CLI_LOG: 'silent',
      },
    }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') { reject(error); return }
      resolve({ code: error?.code ?? 0, stdout, stderr })
    })
  })
  return { requests, run }
}

for (const [name, args] of [
  ['key=value 参数', ['participant-projects', 'nick=测试用户 & A=B', 'company_id=123456']],
  ['company-id 别名', ['participant-projects', 'nick=测试用户 & A=B', 'company-id=123456']],
  ['GNU 参数及动作标志', ['--participant-projects', '--nick=测试用户 & A=B', '--company-id=123456']],
]) {
  test(`participant-projects 支持${name}`, async t => {
    const { requests, run } = await fixture(t)
    const result = await run(...args)
    assert.equal(result.code, 0, result.stderr)
    assert.deepEqual(JSON.parse(result.stdout), projects)
    assert.equal(requests.length, 1)
    assert.equal(requests[0].method, 'GET')
    assert.equal(requests[0].auth, 'Bearer test-token')
    assert.equal(requests[0].url.pathname, '/workspaces/user_participant_projects')
    assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { nick: '测试用户 & A=B', company_id: '123456' })
  })
}

for (const [name, args, missing] of [
  ['无参数', [], 'nick'],
  ['缺少昵称', ['company_id=123456'], 'nick'],
  ['空昵称', ['nick=   ', 'company_id=123456'], 'nick'],
  ['缺少公司 ID', ['nick=test-user'], 'company_id'],
  ['空公司 ID', ['nick=test-user', 'company_id=   '], 'company_id'],
]) {
  test(`participant-projects 拒绝${name}且不发起请求`, async t => {
    const { requests, run } = await fixture(t)
    const result = await run('participant-projects', ...args)
    assert.equal(result.code, 1)
    assert.match(result.stderr, new RegExp(`错误: 缺少 ${missing}`))
    assert.equal(result.stdout, '')
    assert.equal(requests.length, 0)
  })
}

test('participant-projects 保留空项目列表', async t => {
  const body = { status: 1, data: [], info: 'success' }
  const { run } = await fixture(t, body)
  const result = await run('participant-projects', 'nick=test-user', 'company_id=123456')
  assert.equal(result.code, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), body)
})

for (const statusCode of [200, 403]) {
  test(`participant-projects 传递 API 错误（HTTP ${statusCode}）`, async t => {
    const { run } = await fixture(t, { status: 0, info: 'permission denied' }, statusCode)
    const result = await run('participant-projects', 'nick=test-user', 'company_id=123456')
    assert.equal(result.code, 1)
    assert.match(result.stderr, /permission denied/)
    assert.equal(result.stdout, '')
  })
}

test('workspaces 保留原接口且无需参数', async t => {
  const { requests, run } = await fixture(t)
  const result = await run('workspaces')
  assert.equal(result.code, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), projects)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url.pathname, '/open_user_app/workspace_list')
  assert.equal(requests[0].url.search, '')
})

test('帮助信息列出新命令及必填参数', async t => {
  const { requests, run } = await fixture(t)
  const overview = await run('--help')
  assert.equal(overview.code, 0, overview.stderr)
  assert.match(overview.stdout, /participant-projects/)
  const help = await run('participant-projects', '--help')
  assert.equal(help.code, 0, help.stderr)
  assert.match(help.stdout, /\/workspaces\/user_participant_projects/)
  assert.match(help.stdout, /必填: nick.*company_id/)
  assert.equal(requests.length, 0)
})
