/**
 * tapd-cli self - 自我管理（更新 / 版本检查）
 *
 * 设计：底层调用 install.sh / install.ps1（避免重复造轮子），
 * Node 端只负责调度 + 检查版本 + 友好交互。
 */

import { Command } from 'commander'
import { execSync, spawnSync } from 'child_process'
import { platform } from 'os'

const REPO_BASE = 'https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases'
const RAW_BASE  = 'https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main'

function currentVersion(): string {
  // 编译时由 esbuild --define 注入字面量字符串
  return __TAPD_CLI_VERSION__
}

/** 抓 releases 页面 HTML 解析最新版本号（公开仓库无需鉴权） */
async function fetchLatestVersion(timeoutMs = 5000): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${REPO_BASE}`, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const html = await res.text()
    const m = html.match(/\/releases\/download\/v?(\d+\.\d+\.\d+)\//)
    if (m) return m[1]
    throw new Error('未在页面找到 release 版本号')
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 版本号比较，仅取 SemVer 主要部分（前三段数字）。
 * 兼容 git describe 输出：
 *   "1.0.3-2-gabc1234" → [1, 0, 3]
 *   "1.0.3"            → [1, 0, 3]
 *   "dev-abc1234"      → [0, 0, 0]（视为最旧，永远提示更新）
 */
function compareVersion(a: string, b: string): number {
  const parse = (s: string): number[] => {
    if (s.startsWith('dev-') || s === 'unknown') return [0, 0, 0]
    const m = s.match(/^(\d+)\.(\d+)\.(\d+)/)
    if (!m) return [0, 0, 0]
    return [parseInt(m[1]), parseInt(m[2]), parseInt(m[3])]
  }
  const pa = parse(a)
  const pb = parse(b)
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1
    if (pa[i] < pb[i]) return -1
  }
  return 0
}

/**
 * 执行更新：先比对版本，相同则跳过；不同才调用 install.sh / install.ps1 --update
 */
async function doUpdate(version: string | undefined, opts: { force?: boolean }): Promise<void> {
  const current = currentVersion()

  // ===== 1. 版本比对（除非 --force） =====
  if (!opts.force) {
    let target = version
    // 未指定版本 → 拿 latest
    if (!target) {
      try {
        console.log('▶ 检查最新版本...')
        target = await fetchLatestVersion()
      } catch (e: any) {
        console.error(`⚠️  无法获取最新版本（${e.message}），跳过版本比对，继续执行更新`)
      }
    }

    if (target) {
      const targetClean = target.replace(/^v/, '')
      if (compareVersion(current, targetClean) === 0) {
        console.log(`✅ 当前版本 ${current} 已是目标版本 ${targetClean}，无需更新`)
        console.log(`   如需强制重新安装，使用：tapd-cli self update --force`)
        return
      }
      console.log(`▶ 版本变化：${current} → ${targetClean}`)
    }
  }

  // ===== 2. 调用一键安装脚本 =====
  const isWin = platform() === 'win32'
  console.log('▶ 调用一键安装脚本（--update 模式）...\n')

  if (isWin) {
    const psCmd = version
      ? `$v="${version}"; $update=$true; irm ${RAW_BASE}/install.ps1 | iex`
      : `$update=$true; irm ${RAW_BASE}/install.ps1 | iex`
    const result = spawnSync('powershell', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' })
    if (result.status !== 0) {
      console.error('\n❌ 更新失败')
      process.exit(result.status ?? 1)
    }
  } else {
    const shArgs = version ? ['-s', '--', '--update', version] : ['-s', '--', '--update']
    const cmd = `curl -fsSL ${RAW_BASE}/install.sh | sh ${shArgs.join(' ')}`
    const result = spawnSync('sh', ['-c', cmd], { stdio: 'inherit' })
    if (result.status !== 0) {
      console.error('\n❌ 更新失败')
      process.exit(result.status ?? 1)
    }
  }

  console.log('\n✅ 更新完成')
}

async function doCheck(silent = false): Promise<{ current: string; latest: string; hasUpdate: boolean }> {
  const current = currentVersion()
  let latest = ''
  let hasUpdate = false
  try {
    latest = await fetchLatestVersion()
    hasUpdate = compareVersion(latest, current) > 0
  } catch (e: any) {
    if (!silent) {
      console.error(`⚠️  ${e.message}`)
    }
  }

  if (!silent) {
    console.log(`Current: ${current}`)
    console.log(`Latest : ${latest || '(unknown)'}`)
    if (hasUpdate) {
      console.log(`\n⚠️  有新版本可用，运行 \`tapd-cli self update\` 升级`)
    } else if (latest) {
      console.log('\n✅ 已是最新版本')
    }
  }

  return { current, latest, hasUpdate }
}

export function registerSelf(program: Command): void {
  const cmd = program.command('self').description('管理 tapd-cli 自身（更新 / 版本检查）')

  cmd
    .command('update [version]')
    .description(
      '下载最新版（或指定版本）替换当前可执行文件\n' +
      '默认 latest；可指定 v1.0.5 等具体 tag\n' +
      '默认会先比对当前版本与目标版本，相同则跳过下载；--force 强制重装\n' +
      '示例: tapd-cli self update\n' +
      '示例: tapd-cli self update v1.0.5\n' +
      '示例: tapd-cli self update --force'
    )
    .option('-f, --force', '强制重新下载并安装，即使版本相同')
    .action(async (version: string | undefined, opts: { force?: boolean }) => {
      await doUpdate(version, opts)
    })

  cmd
    .command('check')
    .description(
      '检查是否有新版本可用（不下载）\n' +
      '示例: tapd-cli self check'
    )
    .action(async () => {
      await doCheck(false)
    })
}

/**
 * 后台静默检查更新（用于 --version 提示）
 * 24h 内只检查一次，结果缓存到 ~/.tapd-cli/last-check
 */
export async function backgroundCheck(): Promise<string | null> {
  const fs = await import('fs')
  const path = await import('path')
  const os = await import('os')
  const cacheFile = path.join(os.homedir(), '.tapd-cli', 'last-check.json')

  try {
    if (fs.existsSync(cacheFile)) {
      const data = JSON.parse(fs.readFileSync(cacheFile, 'utf8'))
      // 24h 缓存
      if (Date.now() - data.ts < 24 * 3600 * 1000) {
        if (data.hasUpdate) return data.latest
        return null
      }
    }
  } catch {}

  // 触发检查（带 1.5s 超时，不阻塞主流程）
  try {
    const latest = await fetchLatestVersion(1500)
    const current = currentVersion()
    const hasUpdate = compareVersion(latest, current) > 0

    // 写缓存
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true })
      fs.writeFileSync(cacheFile, JSON.stringify({ ts: Date.now(), latest, hasUpdate }))
    } catch {}

    return hasUpdate ? latest : null
  } catch {
    return null
  }
}
