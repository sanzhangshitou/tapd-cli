/**
 * 公共工具函数
 */

import { env } from './env.js'

/** 把 key=value 数组转成 Record */
export function parseKV(args: string[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const arg of args) {
    const eq = arg.indexOf('=')
    if (eq === -1) { console.error(`警告: 忽略无效参数 "${arg}"（格式应为 key=value）`); continue }
    result[arg.slice(0, eq).trim()] = arg.slice(eq + 1).trim()
  }
  return result
}

/** 规范化 workspace_id：兼容 workspaceid / workspace_id，并回退到环境变量 */
export function wsId(kv: Record<string, string>): string {
  return kv['workspaceid'] ?? kv['workspace_id'] ?? env.defaultWorkspace
}

// ============================================================
// Markdown 检测 & 转 HTML（纯 TypeScript 实现，零依赖）
// ============================================================

/** Markdown 特征正则 */
const MD_PATTERNS = [
  /^#{1,6}\s/m,                    // 标题  # / ## / ###
  /^[-*+]\s/m,                     // 无序列表  - / * / +
  /^\d+\.\s/m,                     // 有序列表  1.
  /^>\s/m,                         // 引用  >
  /```/m,                          // 代码块  ```
  /^\|.+\|/m,                      // 表格  | xxx |
  /\[.+?\]\(.+?\)/,               // 链接  [text](url)
  /!\[.*?\]\(.+?\)/,              // 图片  ![alt](url)
  /\*\*.+?\*\*/,                   // 加粗  **text**
  /(?<!\*)\*(?!\*).+?(?<!\*)\*(?!\*)/,  // 斜体  *text*
  /~~.+?~~/,                       // 删除线  ~~text~~
  /`.+?`/,                         // 行内代码  `code`
  /^---$/m,                        // 水平线  ---
  /^- \[[ x]\]\s/m,               // 任务列表  - [ ] / - [x]
]

/** 检测是否已经是 HTML */
const HTML_TAG_RE = /&lt;|<(?:p|div|span|b|i|u|s|a|ul|ol|li|table|tr|td|th|pre|code|blockquote|br|hr|h[1-6]|img|strong|em)[\s>/]/i

function isHtml(text: string): boolean {
  return HTML_TAG_RE.test(text)
}

function isMarkdown(text: string): boolean {
  const matches = MD_PATTERNS.reduce((n, p) => n + (p.test(text) ? 1 : 0), 0)
  return matches >= 2 || (matches >= 1 && text.trim().split('\n').length <= 3)
}

/** 转义 HTML 特殊字符 */
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** 处理行内 Markdown 语法 */
function inlineMarkdown(line: string): string {
  // 图片 ![alt](url)
  line = line.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
  // 链接 [text](url)
  line = line.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  // 行内代码 `code`（不转义内部内容）
  line = line.replace(/`([^`]+)`/g, '<code>$1</code>')
  // 加粗 **text**
  line = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  // 斜体 *text*
  line = line.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>')
  // 删除线 ~~text~~
  line = line.replace(/~~(.+?)~~/g, '<s>$1</s>')
  return line
}

/**
 * 轻量 Markdown → HTML 转换器
 * 支持：标题、列表（有序/无序/任务）、引用、围栏代码块、表格、水平线、段落、行内语法
 */
function mdToHtml(text: string): string {
  const lines = text.split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // --- 围栏代码块 ```
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^```/.test(lines[i])) {
        codeLines.push(escapeHtml(lines[i]))
        i++
      }
      i++ // skip closing ```
      const langAttr = lang ? ` class="language-${lang}"` : ''
      out.push(`<pre><code${langAttr}>${codeLines.join('\n')}</code></pre>`)
      continue
    }

    // --- 标题 # ~ ######
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      out.push(`<h${level}>${inlineMarkdown(headingMatch[2])}</h${level}>`)
      i++
      continue
    }

    // --- 水平线 --- / *** / ___
    if (/^(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      out.push('<hr />')
      i++
      continue
    }

    // --- 表格 | ... |
    if (/^\|.+\|/.test(line)) {
      const tableLines: string[] = []
      while (i < lines.length && /^\|.+\|/.test(lines[i])) {
        tableLines.push(lines[i])
        i++
      }
      // 至少需要 header + separator
      if (tableLines.length >= 2) {
        const parseRow = (row: string) =>
          row.split('|').slice(1, -1).map(c => c.trim())
        const headers = parseRow(tableLines[0])
        // skip separator row (tableLines[1])
        out.push('<table><thead><tr>')
        for (const h of headers) out.push(`<th>${inlineMarkdown(h)}</th>`)
        out.push('</tr></thead><tbody>')
        for (let r = 2; r < tableLines.length; r++) {
          const cells = parseRow(tableLines[r])
          out.push('<tr>')
          for (const c of cells) out.push(`<td>${inlineMarkdown(c)}</td>`)
          out.push('</tr>')
        }
        out.push('</tbody></table>')
      }
      continue
    }

    // --- 引用 >
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''))
        i++
      }
      out.push(`<blockquote><p>${quoteLines.map(l => inlineMarkdown(l)).join('<br />')}</p></blockquote>`)
      continue
    }

    // --- 无序列表 - / * / +（含任务列表）
    if (/^[-*+]\s/.test(line)) {
      out.push('<ul>')
      while (i < lines.length && /^[-*+]\s/.test(lines[i])) {
        const content = lines[i].replace(/^[-*+]\s/, '')
        // 任务列表  - [ ] / - [x]
        const taskMatch = content.match(/^\[([x ])\]\s+(.+)/i)
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === 'x' ? ' checked' : ''
          out.push(`<li><input type="checkbox"${checked} disabled /> ${inlineMarkdown(taskMatch[2])}</li>`)
        } else {
          out.push(`<li>${inlineMarkdown(content)}</li>`)
        }
        i++
      }
      out.push('</ul>')
      continue
    }

    // --- 有序列表 1.
    if (/^\d+\.\s/.test(line)) {
      out.push('<ol>')
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        const content = lines[i].replace(/^\d+\.\s/, '')
        out.push(`<li>${inlineMarkdown(content)}</li>`)
        i++
      }
      out.push('</ol>')
      continue
    }

    // --- 空行
    if (line.trim() === '') {
      i++
      continue
    }

    // --- 普通段落（收集连续非空行）
    const paraLines: string[] = []
    while (i < lines.length && lines[i].trim() !== '' &&
           !/^#{1,6}\s/.test(lines[i]) && !/^[-*+]\s/.test(lines[i]) &&
           !/^\d+\.\s/.test(lines[i]) && !/^>\s/.test(lines[i]) &&
           !/^```/.test(lines[i]) && !/^\|.+\|/.test(lines[i]) &&
           !/^(?:---+|\*\*\*+|___+)\s*$/.test(lines[i])) {
      paraLines.push(inlineMarkdown(lines[i]))
      i++
    }
    if (paraLines.length > 0) {
      out.push(`<p>${paraLines.join('<br />')}</p>`)
    }
  }

  return out.join('\n')
}

/**
 * 智能检测输入格式并确保输出 HTML：
 * - 已经是 HTML → 直接返回
 * - 是 Markdown → 转成 HTML
 * - 纯文本 → 包裹 <p> 标签
 */
export function ensureHtml(text: string): string {
  const stripped = text.trim()
  if (!stripped) return ''

  // 已经是 HTML
  if (isHtml(stripped)) return stripped

  // Markdown → HTML
  if (isMarkdown(stripped)) return mdToHtml(stripped)

  // 纯文本 → <p>
  const paras = stripped.split(/\n{2,}/)
  if (paras.length > 1) return paras.map(p => `<p>${p.trim()}</p>`).join('')
  return `<p>${stripped}</p>`
}

/**
 * 透传除 workspaceid/workspace_id/指定排除键 之外的所有参数
 * @param htmlFields 这些字段的值自动 ensureHtml，默认 ['description']
 */
export function passThrough(
  kv: Record<string, string>,
  exclude: string[] = [],
  htmlFields: string[] = ['description'],
): Record<string, string> {
  const skip = new Set(['workspaceid', 'workspace_id', ...exclude])
  const result: Record<string, string> = {}
  for (const [k, v] of Object.entries(kv)) {
    if (skip.has(k)) continue
    result[k] = htmlFields.includes(k) ? ensureHtml(v) : v
  }
  return result
}

/** 打印 JSON 到 stdout */
export function printJson(data: unknown): void {
  console.log(JSON.stringify(data, null, 2))
}
