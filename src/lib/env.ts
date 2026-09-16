/**
 * 环境变量读取与校验
 *
 * 优先级：命令行参数 > 环境变量 > 默认值
 *
 * 支持的环境变量：
 *   TAPD_API_ENDPOINT     API 端点（必须）
 *   TAPD_TOKEN            个人令牌（必须）
 *   TAPD_WORKSPACE_IDS    项目 ID 列表（逗号分隔，取第一个为默认）
 *   TAPD_NPC_ROLE         默认 author / creator（NPC 登录名）
 *   TAPD_ENTRY_TYPE       默认评论对象类型（story/bug/task 等）
 *   TAPD_ENTRY_ID         默认评论对象 ID
 *   TAPD_COMMENT_ROOT_ID  默认回复根评论 ID
 *   TAPD_COMMENT_ID       默认回复目标评论 ID
 */

export const env = {
  get endpoint(): string {
    return process.env.TAPD_API_ENDPOINT ?? ''
  },
  get token(): string {
    return process.env.TAPD_TOKEN ?? ''
  },
  get defaultWorkspace(): string {
    return (process.env.TAPD_WORKSPACE_IDS ?? '').split(',')[0].trim()
  },
  get defaultAuthor(): string {
    return process.env.TAPD_NPC_ROLE ?? ''
  },
  /** 当前操作人（触发操作的用户名），用于 current_user 类参数 */
  get defaultUserName(): string {
    return process.env.TAPD_USER_NAME ?? ''
  },
  get defaultEntryType(): string {
    return process.env.TAPD_ENTRY_TYPE ?? ''
  },
  get defaultEntryId(): string {
    return process.env.TAPD_ENTRY_ID ?? ''
  },
  get defaultRootId(): string {
    return process.env.TAPD_COMMENT_ROOT_ID ?? ''
  },
  get defaultReplyId(): string {
    return process.env.TAPD_COMMENT_ID ?? ''
  },
  get siteUrl(): string {
    if (process.env.TAPD_SITE_URL) return process.env.TAPD_SITE_URL.replace(/\/$/, '')
    return 'https://www.tapd.cn'
  },
}

export function requireEnv(name: string, value: string): string {
  if (!value) {
    console.error(`错误: 未设置环境变量 ${name}`)
    process.exit(1)
  }
  return value
}
