import { Command } from 'commander'
import { apiPost, apiGet, apiPostJson } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson, validateCustomFields } from '../lib/utils.js'
import { env } from '../lib/env.js'
import { readFileSync, existsSync } from 'fs'

// ─── XMind 解析工具 ────────────────────────────────────────────────────────────

interface XmindTopic {
  title: string
  children?: { attached?: XmindTopic[] }
}

interface ParsedTcase {
  name: string | null
  catalogs: Array<{ name: string; id?: string }>
  steps: string
  precondition: string
  expectation: string
  priority: string | null
  type_: string | null
  status: string | null
  isEmptyCatalog: boolean
}

const TC_RE = /^tc[:：]/i
const TC_FIELD_RE = /^tc-/i
const PC_RE = /^pc[:：]/i
const COLON_RE = /[:：]/

function getStepResult(attached: XmindTopic[]): string {
  return attached.map(n => n.title || '').join('，')
}

function getSteps(attached: XmindTopic[]): { steps: string; precondition: string; expectation: string } {
  let steps = '', precondition = '', expectation = ''
  for (const node of (attached || [])) {
    const title = node.title || ''
    if (PC_RE.test(title)) {
      const content = title.split(COLON_RE)[1] ?? ''
      precondition += `<div>${content}</div>`
    } else {
      steps += `<div>${title}</div>`
      const sub = node.children?.attached || []
      if (sub.length) expectation += `<div>${getStepResult(sub)}</div>`
    }
  }
  return { steps, precondition, expectation }
}

function collectTcases(sheets: Array<{ rootTopic: XmindTopic }>): {
  tcases: ParsedTcase[]
  categoryPaths: Array<{ path: string; catalogs: Array<{ name: string; id?: string }> }>
} {
  const tcases: ParsedTcase[] = []
  const seenPaths = new Set<string>()
  const categoryPaths: Array<{ path: string; catalogs: Array<{ name: string; id?: string }> }> = []

  function recordPath(catalogs: Array<{ name: string; id?: string }>) {
    const path = catalogs.map(c => c.name).join('-')
    if (path && !seenPaths.has(path)) {
      seenPaths.add(path)
      categoryPaths.push({ path, catalogs: catalogs.map(c => ({ ...c })) })
    }
  }

  function findTcase(attached: XmindTopic[], catalogs: Array<{ name: string; id?: string }>) {
    recordPath(catalogs)
    for (const node of attached) {
      const title = node.title || ''
      const children = node.children?.attached || []
      if (TC_RE.test(title)) {
        const name = title.split(COLON_RE)[1] ?? null
        const { steps, precondition, expectation } = getSteps(children)
        tcases.push({ name, catalogs: catalogs.map(c => ({ ...c })), steps, precondition, expectation, priority: null, type_: null, status: null, isEmptyCatalog: false })
      } else if (TC_FIELD_RE.test(title)) {
        const colonIdx = title.search(COLON_RE)
        const other = colonIdx >= 0 ? title.slice(0, colonIdx) : title
        const name = colonIdx >= 0 ? title.slice(colonIdx + 1) : null
        const rawFields = other.replace(/^tc-/i, '').split('-').filter(Boolean)
        const { steps, precondition, expectation } = getSteps(children)
        tcases.push({
          name, catalogs: catalogs.map(c => ({ ...c })),
          steps, precondition, expectation,
          priority: rawFields[0] ?? null,
          type_: rawFields[1] ?? null,
          status: rawFields[2] ?? null,
          isEmptyCatalog: false,
        })
      } else {
        if (children.length) {
          getCatalog(children, [...catalogs, { name: title }])
        } else {
          const newCatalogs = [...catalogs, { name: title }]
          recordPath(newCatalogs)
          tcases.push({ name: null, catalogs: newCatalogs.map(c => ({ ...c })), steps: '', precondition: '', expectation: '', priority: null, type_: null, status: null, isEmptyCatalog: true })
        }
      }
    }
  }

  function getCatalog(attached: XmindTopic[], catalogs: Array<{ name: string; id?: string }>) {
    for (const node of attached) {
      const title = node.title || ''
      const children = node.children?.attached || []
      if (TC_RE.test(title) || TC_FIELD_RE.test(title)) {
        findTcase([node], catalogs)
      } else if (children.length) {
        getCatalog(children, [...catalogs, { name: title }])
      } else {
        findTcase([node], catalogs)
      }
    }
  }

  for (const sheet of sheets) {
    const top = sheet.rootTopic?.children?.attached || []
    if (top.length) findTcase(top, [])
  }

  return { tcases, categoryPaths }
}

async function loadXmind(filePath: string): Promise<Array<{ title?: string; rootTopic: XmindTopic }>> {
  // 使用 Node.js 内置能力解析 zip（xmind 文件是 zip 格式）
  // 利用 zlib + 手动解析 ZIP local file headers（不需要 unzip 命令或第三方库）
  const buf = readFileSync(filePath)

  function readZipEntries(buffer: Buffer): Map<string, Buffer> {
    const entries = new Map<string, Buffer>()
    let offset = 0
    while (offset < buffer.length - 4) {
      // Local file header signature: 0x04034b50
      if (buffer.readUInt32LE(offset) !== 0x04034b50) { offset++; continue }
      const flags = buffer.readUInt16LE(offset + 6)
      const method = buffer.readUInt16LE(offset + 8)
      const compressedSize = buffer.readUInt32LE(offset + 18)
      const fileNameLen = buffer.readUInt16LE(offset + 26)
      const extraLen = buffer.readUInt16LE(offset + 28)
      const fileName = buffer.slice(offset + 30, offset + 30 + fileNameLen).toString('utf8')
      const dataOffset = offset + 30 + fileNameLen + extraLen
      const compressedData = buffer.slice(dataOffset, dataOffset + compressedSize)

      try {
        let data: Buffer
        if (method === 0) {
          data = compressedData
        } else if (method === 8) {
          const zlib = require('zlib')
          data = zlib.inflateRawSync(compressedData)
        } else {
          offset = dataOffset + compressedSize; continue
        }
        entries.set(fileName, data)
      } catch { /* skip corrupt entries */ }

      offset = dataOffset + compressedSize
    }
    return entries
  }

  const entries = readZipEntries(buf)

  if (entries.has('content.json')) {
    return JSON.parse(entries.get('content.json')!.toString('utf8'))
  } else if (entries.has('content.xml')) {
    return parseXmlContent(entries.get('content.xml')!.toString('utf8'))
  } else {
    console.error('错误: 无法解析 xmind 文件，未找到 content.json 或 content.xml')
    console.error('文件内容:', Array.from(entries.keys()))
    process.exit(1)
  }
}

/**
 * 旧版 content.xml 简易解析（不依赖 xmldom，使用正则提取结构）
 * XMind 8 XML 结构较规整，此简易解析足以处理大多数场景
 */
function parseXmlContent(xml: string): Array<{ title: string; rootTopic: XmindTopic }> {
  // 将 XML 解析为简单 token 树
  interface XmlNode { tag: string; attrs: Record<string, string>; children: XmlNode[]; text: string }

  function parseNode(src: string, pos: number): { node: XmlNode | null; end: number } {
    // 跳过空白
    while (pos < src.length && /\s/.test(src[pos])) pos++
    if (pos >= src.length || src[pos] !== '<') return { node: null, end: pos }
    if (src.startsWith('<?', pos) || src.startsWith('<!--', pos) || src.startsWith('</', pos)) return { node: null, end: pos }

    // 解析开始标签
    const tagEnd = src.indexOf('>', pos)
    if (tagEnd === -1) return { node: null, end: pos }
    const tagStr = src.slice(pos + 1, tagEnd)
    const selfClose = tagStr.endsWith('/')
    const tagContent = selfClose ? tagStr.slice(0, -1) : tagStr
    const parts = tagContent.trim().split(/\s+/)
    const rawTag = parts[0] || ''
    const localTag = rawTag.split(':').pop() || rawTag
    const attrs: Record<string, string> = {}
    for (let i = 1; i < parts.length; i++) {
      const m = parts[i].match(/^([\w:]+)="([^"]*)"/)
      if (m) attrs[m[1].split(':').pop() || m[1]] = m[2]
    }
    const node: XmlNode = { tag: localTag, attrs, children: [], text: '' }
    if (selfClose) return { node, end: tagEnd + 1 }

    // 解析子节点直到闭合标签
    let cur = tagEnd + 1
    while (cur < src.length) {
      while (cur < src.length && /\s/.test(src[cur])) cur++
      if (src.startsWith(`</${rawTag}`, cur) || src.startsWith(`</${localTag}`, cur)) {
        cur = src.indexOf('>', cur) + 1
        break
      }
      if (src.startsWith('<!--', cur)) { cur = src.indexOf('-->', cur) + 3; continue }
      if (src.startsWith('<?', cur)) { cur = src.indexOf('?>', cur) + 2; continue }
      if (src[cur] !== '<') {
        const next = src.indexOf('<', cur)
        node.text += src.slice(cur, next === -1 ? src.length : next)
        cur = next === -1 ? src.length : next
        continue
      }
      const { node: child, end } = parseNode(src, cur)
      if (child) { node.children.push(child); cur = end }
      else { cur++; break }
    }
    return { node, end: cur }
  }

  function findChildren(node: XmlNode, tag: string): XmlNode[] {
    return node.children.filter(c => c.tag === tag)
  }
  function findChild(node: XmlNode, tag: string): XmlNode | undefined {
    return node.children.find(c => c.tag === tag)
  }
  function getTitle(node: XmlNode): string {
    return (findChild(node, 'title')?.text || '').trim()
  }

  function xmlNodeToTopic(node: XmlNode): XmindTopic {
    const title = getTitle(node)
    const topic: XmindTopic = { title }
    const childrenEl = findChild(node, 'children')
    if (childrenEl) {
      const topicsEl = childrenEl.children.find(c => c.tag === 'topics' && c.attrs['type'] === 'attached')
      if (topicsEl) {
        const attached = findChildren(topicsEl, 'topic').map(xmlNodeToTopic)
        if (attached.length) topic.children = { attached }
      }
    }
    return topic
  }

  // 找到根节点
  const { node: root } = parseNode(xml.trim(), xml.trim().indexOf('<'))
  if (!root) return []
  // 找所有 sheet
  const sheetNodes = root.children.filter(c => c.tag === 'sheet').length
    ? root.children.filter(c => c.tag === 'sheet')
    : root.children.flatMap(c => c.children.filter(cc => cc.tag === 'sheet'))
  return sheetNodes.map(sheet => {
    const title = getTitle(sheet)
    const topicEl = findChild(sheet, 'topic')
    return { title, rootTopic: topicEl ? xmlNodeToTopic(topicEl) : { title: '' } }
  })
}

// ─── 目录创建辅助 ──────────────────────────────────────────────────────────────

function findCategory(
  categories: Array<{ TcaseCategory: Record<string, string> }>,
  name: string, parentId: string
): string | null {
  const normalParent = parentId || '0'
  for (const item of categories) {
    const c = item.TcaseCategory
    const cp = c.parent_id || '0'
    if (c.name === name && cp === normalParent) return c.id
  }
  return null
}

async function ensureCategoryPath(
  workspaceId: string,
  catalogs: Array<{ name: string; id?: string }>,
  categories: Array<{ TcaseCategory: Record<string, string> }>,
  creator: string,
  dryRun: boolean,
): Promise<string> {
  for (let i = 0; i < catalogs.length; i++) {
    const parentId = i === 0 ? '0' : (catalogs[i - 1].id || '0')
    const existingId = findCategory(categories, catalogs[i].name, parentId)
    if (existingId) {
      catalogs[i].id = existingId
    } else {
      if (dryRun) {
        catalogs[i].id = `dry-${catalogs[i].name}`
        console.error(`  [dry-run] 将创建目录: ${catalogs[i].name} (parent=${parentId})`)
      } else {
        const params: Record<string, string> = { workspace_id: workspaceId, name: catalogs[i].name }
        if (creator) params.creator = creator
        if (parentId !== '0') params.parent_id = parentId
        const res = await apiPost('/tcase_categories', params) as any
        const newCat = res?.data
        if (newCat?.TcaseCategory?.id) {
          categories.push(newCat)
          catalogs[i].id = newCat.TcaseCategory.id
          console.error(`  ✓ 创建目录: ${catalogs[i].name} → ${catalogs[i].id}`)
        } else {
          console.error(`  ✗ 目录创建失败: ${catalogs[i].name}`, JSON.stringify(res))
          process.exit(1)
        }
      }
    }
  }
  return catalogs[catalogs.length - 1]?.id || '-1'
}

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
      await validateCustomFields(kv, workspaceId, '/tcases/custom_fields_settings')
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
      '      created  modified  limit(默认30,最大200)  page  order(默认 created desc，可显式覆盖)  fields\n' +
      '示例: tapd-cli tcase list workspaceid=123 priority=高 limit=20'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/tcases', { workspace_id: workspaceId, order: 'created desc', ...passThrough(kv) }))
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
      await validateCustomFields(kv, workspaceId, '/tcases/custom_fields_settings')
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

  cmd
    .command('import-xmind [args...]')
    .description(
      '从 .xmind 文件导入测试用例（自动创建目录、批量导入用例）\n' +
      '必填: workspaceid  file=<xmind路径>\n' +
      '可选: creator  update=1（同名同目录用例覆盖更新，默认新增）  dry-run=1（仅解析不导入）\n' +
      '节点规则:\n' +
      '  普通节点     → 目录（支持多级）\n' +
      '  tc: 用例名   → 测试用例\n' +
      '  tc-P0-正常: 用例名 → 带字段的用例（优先级-类型-状态）\n' +
      '  pc: 前置条件 → 前置条件（父节点须为用例）\n' +
      '  用例子节点   → 步骤；步骤子节点 → 预期结果\n' +
      '示例: tapd-cli tcase import-xmind workspaceid=123 file=./test.xmind creator=user1\n' +
      '      tapd-cli tcase import-xmind workspaceid=123 file=./test.xmind dry-run=1'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const filePath = kv['file'] ?? ''
      const creator = kv['creator'] ?? env.defaultAuthor ?? ''
      const dryRun = kv['dry-run'] === '1' || kv['dry_run'] === '1'
      const updateMode = kv['update'] === '1'

      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!filePath) { console.error('错误: 缺少 file=<xmind路径>'); process.exit(1) }
      if (!existsSync(filePath)) { console.error(`错误: 文件不存在: ${filePath}`); process.exit(1) }

      console.error(`📂 解析 xmind: ${filePath}`)
      const sheets = await loadXmind(filePath)
      const { tcases, categoryPaths } = collectTcases(sheets)
      const realTcases = tcases.filter(t => !t.isEmptyCatalog && t.name)

      console.error(`✅ 解析完成: ${realTcases.length} 条用例，${categoryPaths.length} 个目录路径`)

      if (realTcases.length > 500) {
        console.error(`错误: 用例数量超过 500 条限制（当前 ${realTcases.length} 条），请拆分导入`)
        process.exit(1)
      }

      if (dryRun) {
        console.error('\n─── dry-run 模式（仅展示，不实际导入）───')
        for (const [i, t] of realTcases.slice(0, 20).entries()) {
          const path = t.catalogs.map(c => c.name).join(' > ')
          console.error(`  ${i + 1}. [${path}] ${t.name} | P=${t.priority ?? '-'} T=${t.type_ ?? '-'} S=${t.status ?? '-'}`)
        }
        if (realTcases.length > 20) console.error(`  ... 共 ${realTcases.length} 条`)
        printJson({ status: 1, data: { dry_run: true, total: realTcases.length, category_paths: categoryPaths.length } })
        return
      }

      // 获取已有目录
      console.error('📁 获取已有目录...')
      let categories: Array<{ TcaseCategory: Record<string, string> }> = []
      let page = 1
      while (true) {
        const res = await apiGet('/tcase_categories', { workspace_id: workspaceId, page: String(page), limit: '200' }) as any
        const items = res?.data ?? []
        categories = categories.concat(items)
        if (items.length < 200) break
        page++
      }
      console.error(`  已有 ${categories.length} 个目录`)

      // 逐条确保目录存在并收集导入数据
      console.error('🔧 处理目录...')
      const importData: Record<string, string>[] = []

      // update=1 时，预先查询项目中所有用例，用于同名同目录去重
      let existingTcases: Array<{ Tcase: Record<string, string> }> = []
      if (updateMode) {
        console.error('🔍 查询已有用例（update 模式）...')
        let tcasePage = 1
        while (true) {
          const res = await apiGet('/tcases', { workspace_id: workspaceId, page: String(tcasePage), limit: '200' }) as any
          const items = res?.data ?? []
          existingTcases = existingTcases.concat(items)
          if (items.length < 200) break
          tcasePage++
        }
        console.error(`  已有 ${existingTcases.length} 条用例`)
      }

      for (const tcase of realTcases) {
        const catId = tcase.catalogs.length
          ? await ensureCategoryPath(workspaceId, tcase.catalogs, categories, creator, dryRun)
          : '-1'
        const item: Record<string, string> = {
          workspace_id: workspaceId,
          name: tcase.name!,
          category_id: catId,
          steps: tcase.steps,
          precondition: tcase.precondition,
          expectation: tcase.expectation,
        }
        if (creator) item.creator = creator
        if (tcase.priority) item.priority = tcase.priority
        if (tcase.type_) item.type = tcase.type_
        if (tcase.status) item.status = tcase.status

        // update=1：查找同名同目录的已有用例，有则附带 id（走更新）
        if (updateMode) {
          const existing = existingTcases.find(e => {
            const t = e.Tcase
            return t.name === tcase.name && t.category_id === catId
          })
          if (existing) item.id = existing.Tcase.id
        }

        importData.push(item)
      }

      const addData = importData.filter(t => !t.id)
      const updateData = importData.filter(t => !!t.id)
      if (updateMode) console.error(`  新增: ${addData.length} 条，更新: ${updateData.length} 条`)

      // 批量新增（每批 100 条）
      const results = []
      const batchSize = 100
      if (addData.length > 0) {
        console.error(`🚀 批量导入 ${addData.length} 条新用例...`)
        for (let i = 0; i < addData.length; i += batchSize) {
          const batch = addData.slice(i, i + batchSize)
          const res = await apiPostJson('/tcases/batch_save', batch)
          results.push(res)
          console.error(`  第 ${Math.floor(i / batchSize) + 1} 批（${batch.length} 条）完成`)
        }
      }
      // 逐条更新（update 模式，有 id 的走 POST /tcases 更新接口）
      if (updateData.length > 0) {
        console.error(`✏️  更新 ${updateData.length} 条已有用例...`)
        for (const item of updateData) {
          await apiPost('/tcases', item)
        }
        console.error(`  更新完成`)
      }
      console.error(`✅ 导入完成！新增 ${addData.length} 条，更新 ${updateData.length} 条`)
      printJson({ status: 1, data: { added: addData.length, updated: updateData.length, batches: results.length } })
    })
}
