/**
 * 环境变量读取与校验
 *
 * 优先级：命令行参数 > 环境变量 > 默认值
 *
 * 支持的环境变量：
 *   TAPD_API_ENDPOINT   API 端点（必须）
 *   TAPD_TOKEN          Bearer Token（必须）
 *   TAPD_WORKSPACE_IDS  项目 ID 列表（逗号分隔，取第一个为默认）
 *   TAPD_NPC_ROLE       默认 author / creator（NPC 登录名）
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
}

export function requireEnv(name: string, value: string): string {
  if (!value) {
    console.error(`错误: 未设置环境变量 ${name}`)
    process.exit(1)
  }
  return value
}
