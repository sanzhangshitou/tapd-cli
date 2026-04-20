import { Command } from 'commander'
import { apiGet, apiPost, apiPostFile } from '../lib/http.js'
import { parseKV, wsId, passThrough, printJson } from '../lib/utils.js'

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
      '可选: id  type  entry_id  filename  owner  limit(默认30)  page\n' +
      '示例: tapd-cli attachment list workspaceid=123'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      printJson(await apiGet('/attachments', { workspace_id: workspaceId, ...passThrough(kv) }))
    })

  cmd
    .command('by-entity [args...]')
    .description(
      '查询指定业务对象下的附件（GET /attachments）\n' +
      '必填: workspaceid  type(bug/story/task/wiki)  entry-id\n' +
      '可选: filename  owner  limit  page\n' +
      '示例: tapd-cli attachment by-entity workspaceid=123 type=bug entry-id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const type = kv['type'] ?? ''
      const entryId = kv['entry-id'] ?? kv['entry_id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!type) { console.error('错误: 缺少 type（bug/story/task/wiki）'); process.exit(1) }
      if (!entryId) { console.error('错误: 缺少 entry-id'); process.exit(1) }
      printJson(await apiGet('/attachments', {
        workspace_id: workspaceId, type, entry_id: entryId,
        ...passThrough(kv, ['type', 'entry-id', 'entry_id']),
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

export function registerDocument(program: Command): void {
  const cmd = program.command('document').description('文档管理（DownloadDocument）')

  cmd
    .command('download [args...]')
    .description(
      '获取文档下载链接（GET /documents/down）\n' +
      '必填: workspaceid  id\n' +
      '示例: tapd-cli document download workspaceid=123 id=456'
    )
    .action(async (rawArgs: string[]) => {
      const kv = parseKV(rawArgs)
      const workspaceId = wsId(kv)
      const id = kv['id'] ?? ''
      if (!workspaceId) { console.error('错误: 缺少 workspaceid'); process.exit(1) }
      if (!id) { console.error('错误: 缺少 id（文档ID）'); process.exit(1) }
      printJson(await apiGet('/documents/down', { workspace_id: workspaceId, id }))
    })
}
