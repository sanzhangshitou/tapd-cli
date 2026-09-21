import { Command } from 'commander'
import { apiDownload, apiGet, apiPost, apiPostFile } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'
import { env } from '../lib/env.js'

export function registerAttachment(program: Command): void {
  const cmd = program.command('attachment').description(
    '附件管理（ListAttachments / GetAttachmentsByEntity / DownloadAttachment / ' +
    'UploadAttachment / UploadImage / GetImage）'
  )

  cmd
    .command('list [args...]')
    .description(
      '查询附件列表（GET /attachments）\n' +
      '必填: workspaceid\n' +
      '可选: id  entry-id/entry_id  type  filename  owner  limit(默认30)  page\n' +
      '提示: 查询业务对象的所有附件（包括评论附件）时不要传 type；type 仅用于按附件类型过滤\n' +
      '示例: tapd-cli attachment list workspaceid=123 entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const entryId = kv['entry-id'] ?? kv['entry_id']
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (entryId && kv['type']) {
        console.error('提示: 当前已按 type 过滤；如需查看该业务对象的所有附件（包括评论附件），请不要传 type。')
      }
      const params: Record<string, string> = {
        workspace_id: workspaceId,
        ...passThrough(kv, ['entry-id', 'entry_id']),
      }
      if (entryId !== undefined) params['entry_id'] = entryId
      printJson(await apiGet('/attachments', params))
    })

  cmd
    .command('by-entity [args...]')
    .description(
      '查询指定业务对象下的附件（GET /attachments）\n' +
      '必填: workspaceid  entry-id\n' +
      '可选: filename  owner  limit  page\n' +
      '示例: tapd-cli attachment by-entity workspaceid=123 entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!entryId) { console.error('错误: 缺少 entry-id'); process.exit(1) }
      printJson(await apiGet('/attachments', {
        workspace_id: workspaceId, entry_id: entryId,
        ...passThrough(kv, ['entry-id', 'entry_id']),
      }))
    })

  cmd
    .command('download [args...]')
    .description(
      '获取附件下载链接（GET /attachments/down）\n' +
      '必填: workspaceid  id\n' +
      '说明: 下载链接有效期 300 秒\n' +
      '示例: tapd-cli attachment download workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（附件ID）'); process.exit(1) }
      printJson(await apiGet('/attachments/down', { workspace_id: workspaceId, id }))
    })

  cmd
    .command('upload [args...]')
    .description(
      '上传附件到需求/缺陷/任务（POST /files/upload_attachment，multipart）\n' +
      '必填: workspaceid  file(本地文件路径)  type(story/bug/task)  entry-id\n' +
      '可选: owner  overwrite(0/1)\n' +
      '限制: 文件大小 < 250MB\n' +
      '示例: tapd-cli attachment upload workspaceid=123 type=bug entry-id=456 \\\n' +
      '              file=/tmp/screenshot.png'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const filePath = kv['file'] ?? ''
      const type = kv['type'] ?? ''
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!filePath) { console.error('错误: 缺少 file（本地文件路径）'); process.exit(1) }
      if (!type) { console.error('错误: 缺少 type（story/bug/task）'); process.exit(1) }
      if (!entryId) { console.error('错误: 缺少 entry-id'); process.exit(1) }
      const fields: Record<string, string> = { workspace_id: workspaceId, type, entry_id: entryId }
      if (kv['owner']) fields['owner'] = kv['owner']
      if (kv['overwrite']) fields['overwrite'] = kv['overwrite']
      printJson(await apiPostFile('/files/upload_attachment', fields, filePath, 'file'))
    })

  cmd
    .command('upload-image [args...]')
    .description(
      '上传图片（POST /files/upload_image，multipart）\n' +
      '必填: workspaceid  file(本地图片路径)\n' +
      '限制: 后缀仅限 png/gif/jpg/jpeg/bmp，大小 < 5MB\n' +
      '返回: image_src（图片路径）和 html_code（可直接嵌入 description）\n' +
      '示例: tapd-cli attachment upload-image workspaceid=123 file=/tmp/logo.png'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const filePath = kv['file'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!filePath) { console.error('错误: 缺少 file'); process.exit(1) }
      printJson(await apiPostFile('/files/upload_image', { workspace_id: workspaceId }, filePath, 'image'))
    })

  cmd
    .command('get-image [args...]')
    .description(
      '获取图片下载链接（GET /files/get_image）\n' +
      '必填: workspaceid  image-path(图片路径，如 /tfl/pictures/...)\n' +
      '说明: 有效期 300 秒；图片所属项目必须与 workspaceid 一致\n' +
      '示例: tapd-cli attachment get-image workspaceid=123 \\\n' +
      '              image-path=/tfl/pictures/202008/api_123_xxx.png'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const imagePath = kv['image-path'] ?? kv['image_path'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!imagePath) { console.error('错误: 缺少 image-path'); process.exit(1) }
      printJson(await apiGet('/files/get_image', { workspace_id: workspaceId, image_path: imagePath }))
    })

  cmd
    .command('upload-image-base64 [args...]')
    .description(
      '以 base64 格式上传图片（POST /files/upload_image_base64）\n' +
      '必填: workspaceid  base64-data(图片 base64 内容)  type(固定为 story_custom_field)  entry-id(需求ID)\n' +
      '可选: owner\n' +
      '限制: 文件大小 < 15MB\n' +
      '示例: tapd-cli attachment upload-image-base64 workspaceid=123 \\\n' +
      '              base64-data="$(base64 -w0 /tmp/img.png)" type=story_custom_field entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const base64Data = kv['base64-data'] ?? kv['base64_data'] ?? ''
      const type = kv['type'] ?? ''
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!base64Data) { console.error('错误: 缺少 base64-data'); process.exit(1) }
      if (!type) { console.error('错误: 缺少 type（固定为 story_custom_field）'); process.exit(1) }
      if (!entryId) { console.error('错误: 缺少 entry-id（需求ID）'); process.exit(1) }
      const params: Record<string, string> = { workspace_id: workspaceId, base64_data: base64Data, type, entry_id: entryId }
      if (kv['owner']) params['owner'] = kv['owner']
      printJson(await apiPost('/files/upload_image_base64', params))
    })
}

/** relate_document 允许的业务对象类型（与接口文档取值一致，仅小写） */
const RELATE_ENTITY_TYPES = ['story', 'bug', 'task']
/** relate_document 允许的关联类型（接口文档区分大小写） */
const RELATE_TYPES = ['Document', 'DocumentFolder', 'Wiki']

export function registerDocument(program: Command): void {
  const cmd = program.command('document').description(
    '项目文档管理（ListDocuments / UploadDocument / DownloadDocument / RelateDocument）'
  )

  cmd
    .command('list [args...]')
    .description(
      '查询项目文档列表（GET /documents/get_workspace_documents）\n' +
      '必填: workspaceid\n' +
      '可选: limit  page\n' +
      '示例: tapd-cli document list workspaceid=51199303'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/documents/get_workspace_documents', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('upload [args...]')
    .description(
      '上传文件到项目文档库（POST /documents/upload，multipart）\n' +
      '必填: workspaceid  file(本地文件路径)\n' +
      '可选: folder-id（不传或传 0 表示根目录）\n' +
      '限制: 每次一个非空文件；同一文件夹不能有同名文件\n' +
      '提示: 文档库中已存在同一文件时，优先用 `document relate` 关联复用，不要重复上传\n' +
      '示例: tapd-cli document upload workspaceid=51199303 file=/tmp/2.pdf folder-id=1151199303001000022'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const filePath = kv['file'] ?? ''
      const folderId = kv['folder-id'] ?? kv['folder_id']
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!filePath) { console.error('错误: 缺少 file（本地文件路径）'); process.exit(1) }
      const fields: Record<string, string> = { workspace_id: workspaceId }
      if (folderId !== undefined) fields['folder_id'] = folderId
      printJson(await apiPostFile('/documents/upload', fields, filePath, 'file'))
    })

  cmd
    .command('download [args...]')
    .description(
      '下载上传类文档的原文件（GET /documents/download）\n' +
      '必填: workspaceid  id（文档ID） output（本地保存路径）\n' +
      '可选: overwrite=1（覆盖已有文件，默认拒绝覆盖）\n' +
      '说明: 仅支持 type 为空的上传类文档；在线文档不支持此命令\n' +
      '示例: tapd-cli document download workspaceid=51199303 id=1151199303001009040 output=/tmp/2.pdf'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      const output = kv['output'] ?? kv['out'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（文档ID）'); process.exit(1) }
      if (!output) { console.error('错误: 缺少 output（本地保存路径）'); process.exit(1) }
      const overwrite = kv['overwrite'] === '1' || kv['overwrite'] === 'true'
      printJson(await apiDownload('/documents/download', { workspace_id: workspaceId, id }, output, overwrite))
    })

  cmd
    .command('relate [args...]')
    .description(
      '将已有文档 / 文档目录 / Wiki 关联到需求、缺陷或任务（POST /attachments/relate_document）\n' +
      '必填: workspaceid  entity-id  relate-entry-id\n' +
      '可选: entity-type(story 默认 / bug / task)  relate-type(Document 默认 / DocumentFolder / Wiki)\n' +
      '      selected-workspace-id(被关联文档或 Wiki 所属项目；Wiki 跨项目关联时传入)\n' +
      '      current-user(操作人昵称)\n' +
      '说明: 只写关联关系，不拷贝文件；一次只能关联一条；重复关联返回已有关联记录 ID\n' +
      '提示: 同一份文档 / Wiki 要挂到多个需求、缺陷或任务时，用本命令关联即可，禁止重复上传相同文件\n' +
      '示例: tapd-cli document relate workspaceid=123 entity-id=456 relate-entry-id=789 \\\n' +
      '              entity-type=story relate-type=Document'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const entityId = kv['entity-id'] ?? kv['entity_id'] ?? ''
      const relateEntryId = kv['relate-entry-id'] ?? kv['relate_entry_id'] ?? ''
      const entityTypeRaw = (kv['entity-type'] ?? kv['entity_type'] ?? 'story').toLowerCase()
      const relateTypeRaw = kv['relate-type'] ?? kv['relate_type'] ?? 'Document'
      const selectedWorkspaceId = kv['selected-workspace-id'] ?? kv['selected_workspace_id'] ?? ''
      const currentUser = kv['current-user'] ?? kv['current_user'] ?? env.defaultUserName ?? env.defaultAuthor

      const entityType = RELATE_ENTITY_TYPES.find(t => t === entityTypeRaw) ?? ''
      const relateType = RELATE_TYPES.find(t => t.toLowerCase() === relateTypeRaw.toLowerCase()) ?? ''

      const errors: string[] = []
      if (!workspaceId) errors.push('  ✗ workspaceid        — 业务对象所属项目 ID（或设置 TAPD_WORKSPACE_IDS 环境变量）')
      if (!entityId) errors.push('  ✗ entity-id          — 业务对象 ID（需求 / 缺陷 / 任务）')
      if (!relateEntryId) errors.push('  ✗ relate-entry-id    — 关联的文档 / 文档目录 / Wiki ID')
      if (!entityType) errors.push(`  ✗ entity-type        — 取值仅支持 ${RELATE_ENTITY_TYPES.join(' / ')}（当前 "${entityTypeRaw}"）`)
      if (!relateType) errors.push(`  ✗ relate-type        — 取值仅支持 ${RELATE_TYPES.join(' / ')}（当前 "${relateTypeRaw}"）`)

      if (errors.length > 0) {
        console.error('错误: 参数校验失败：\n' + errors.join('\n'))
        console.error('\n完整示例:')
        console.error('  tapd-cli document relate workspaceid=10104801 entity-id=1010104801854919725 \\')
        console.error('          entity-type=story relate-entry-id=1010104801000001234 relate-type=Document')
        process.exit(1)
      }

      const params: Record<string, string> = {
        workspace_id: workspaceId,
        entity_id: entityId,
        relate_entry_id: relateEntryId,
        entity_type: entityType,
        relate_type: relateType,
      }
      if (selectedWorkspaceId) params['selected_workspace_id'] = selectedWorkspaceId
      if (currentUser) params['current_user'] = currentUser
      printJson(await apiPost('/attachments/relate_document', params))
    })
}
