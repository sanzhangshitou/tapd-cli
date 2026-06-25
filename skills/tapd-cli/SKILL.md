---
name: tapd-cli
display_name: TAPD CLI
version: 0.2.0
author: TAPD
level: product
description: "Use this skill when you need to query or update TAPD stories, bugs, tasks, comments, iterations, Wiki pages, timesheets, attachments, test cases, test plans, or users with tapd-cli. Also use this skill for TAPD ↔ 企微智能表格双向同步、单向导出。"
agent_created: true
---

# tapd-cli

## 背景

`tapd-cli` 是 TAPD OpenAPI 命令行工具，用于把 TAPD 平台的常用和高级 OpenAPI 能力封装为统一的终端命令。

使用该 skill 时，Agent 可以通过 `tapd-cli <entity> <subcommand> [key=value ...]` 查询、创建、更新或统计 TAPD 资源，避免手动拼接 `curl` 请求。

本 skill 还集成了 TAPD ↔ 企微智能表格的双向增量同步能力，详见下方"智能表格同步"章节。

## 触发条件

- 查询/创建/更新 TAPD 需求、缺陷、任务、评论等
- "双向同步 TAPD 和智能表格"
- "把 TAPD 数据导出/同步到企微表格"
- "增量同步 TAPD 和表格"
- "TAPD 和智能表格数据保持一致"
- "把表格数据写回 TAPD"

---

# Part 1: TAPD CLI 命令行工具

## 能力边界

该 skill 支持以下 TAPD 实体操作：

| 实体 | 子命令 |
|------|--------|
| `comment` | add / list / count |
| `story` | add / list / update / count / fields / custom-fields / categories / category-count / related-bugs / changes / changes-count / link / get-tcase / add-tcase / copy / link-bug / unlink-bug / all-links / batch-update |
| `bug` | add / list / update / count / fields / custom-fields / changes / changes-count / related-stories / link-tcase / copy / link-bug / unlink-bug / all-links / batch-update |
| `task` | add / list / update / count |
| `iteration` | list |
| `wiki` | add / list / update / count |
| `timesheet` | add / list / update / count |
| `attachment` | list / by-entity / download / upload / upload-image / upload-image-base64 / get-image |
| `document` | download |
| `tcase` | add / batch-add / list / update / count / fields / categories / add-category / execute / assign / result / link-plan / remove-from-plan / unlink-story / count-by-category / category-count / custom-fields / story-by-tcase / import-xmind |
| `testplan` | add / list / update / count / details / progress / tcases / bugs / stories / link-story / unlink-story / by-iteration / fields / tcase-relation |
| `user` | info / workspaces |

## 输入约束

- 命令格式固定为 `tapd-cli <entity> <subcommand> [key=value ...]`。
- 所有业务参数使用 `key=value` 格式传入。
- 参数名支持 `-` 和 `_` 两种分隔符，例如 `entry-id` 等价于 `entry_id`。
- 命令行显式传参优先级高于环境变量默认值。
- 使用非快捷命令时，必须先执行 `tapd-cli <entity> <subcommand> --help` 查看参数说明，禁止猜测参数。
- 涉及 Token、密钥、Cookie 等敏感信息时禁止输出明文。

### 环境变量

| 变量 | 必须 | 用途 |
|------|------|------|
| `TAPD_API_ENDPOINT` | 是 | API 端点，如 `https://api.tapd.cn` |
| `TAPD_TOKEN` | 是 | 个人令牌，从 TAPD 个人中心获取 |
| `TAPD_WORKSPACE_IDS` | 建议 | 项目 ID 列表，多个项目用英文逗号分隔，第一个为默认值 |
| `TAPD_NPC_ROLE` | 否 | NPC 登录名，作为默认 author/creator |
| `TAPD_SITE_URL` | 否 | TAPD 前端域名，用于拼接实体链接 |
| `TAPD_COMPANY_ID` | 否 | 公司 ID |
| `TAPD_ENTRY_TYPE` | 否 | 当前实体类型，如 `stories`、 `bug`、 `tasks` |
| `TAPD_ENTRY_ID` | 否 | 当前实体 ID |
| `TAPD_COMMENT_ID` | 否 | 触发评论 ID，回复时用作 `reply_id` |
| `TAPD_COMMENT_ROOT_ID` | 否 | 根评论 ID，回复时用作 `root_id` |
| `TAPD_COMMENT_LOCATION` | 否 | 评论来源位置标识 |
| `TAPD_USER_NAME` | 否 | 触发操作的用户名 |
| `TAPD_CONTEXT` | 否 | 当前上下文链接或描述 |
| `TAPD_NPC_QUERY` | 否 | NPC 收到的原始用户输入 |
| `TAPD_CLI_LOG` | 否 | 日志模式： `1` / `text` / `json` / `silent`，默认 `silent` |

## 输出格式

- 查询类命令优先保持 `tapd-cli` 原始输出，不要改写字段名。
- 面向用户总结时，应提取关键字段并用简洁列表呈现。
- 创建、更新、上传类命令需要明确说明执行结果、目标实体和关键 ID。
- 命令失败时需要说明失败原因，并在必要时给出下一步可执行命令。
- 生成的本地文件必须上传或转换为用户可访问的结果，因为用户无法直接访问 Agent 本地文件系统。

## 使用示例

完整调用示例：查询项目 `12345678` 下状态为"规划中"的前 20 条需求。

```bash
tapd-cli story list workspaceid=12345678 v_status=规划中 limit=20
```

完整调用示例：创建缺陷。

```bash
tapd-cli bug add workspaceid=12345678 title="登录页崩溃" severity=serious current_owner=user1
```

完整调用示例：回复当前评论。

```bash
tapd-cli comment add workspaceid=$TAPD_WORKSPACE_ID entry-type=$TAPD_ENTRY_TYPE entry-id=$TAPD_ENTRY_ID root-id=$TAPD_COMMENT_ROOT_ID reply-id=$TAPD_COMMENT_ID description="已收到，正在处理"
```

### 快捷命令

| 命令 | 作用 |
|------|------|
| `tapd-cli comment add entry-type=$TAPD_ENTRY_TYPE entry-id=$TAPD_ENTRY_ID description=内容` | 在当前实体发表评论 |
| `tapd-cli comment add entry-type=$TAPD_ENTRY_TYPE entry-id=$TAPD_ENTRY_ID root-id=X reply-id=X description=内容` | 回复评论，两个参数必须同时提供 |
| `tapd-cli comment list` | 列出评论 |
| `tapd-cli story list` | 列出需求 |
| `tapd-cli story add name=标题 priority_label=High owner=用户名` | 创建需求 |
| `tapd-cli story update id=xxx status=developing` | 更新需求状态 |
| `tapd-cli story fields` | 查看需求字段定义 |
| `tapd-cli story changes id=xxx` | 查看需求变更历史 |
| `tapd-cli story batch-update ids=x,y status=developing` | 批量更新需求 |
| `tapd-cli bug list` | 列出缺陷 |
| `tapd-cli bug add title=标题 severity=serious current_owner=用户名` | 创建缺陷 |
| `tapd-cli bug update id=xxx status=closed` | 更新缺陷状态 |
| `tapd-cli task list` | 列出任务 |
| `tapd-cli task add name=标题` | 创建任务 |
| `tapd-cli iteration list` | 列出迭代 |
| `tapd-cli wiki list` | 列出 Wiki 页面 |
| `tapd-cli timesheet list owner=用户名` | 查询工时记录 |
| `tapd-cli attachment upload type=bug entry-id=xxx file=路径` | 上传附件 |
| `tapd-cli tcase import-xmind file=路径 creator=用户名` | 从 `.xmind` 文件导入测试用例 |
| `tapd-cli testplan progress id=xxx` | 查看测试计划执行进度 |
| `tapd-cli user info` | 查询当前用户信息 |
| `tapd-cli user workspaces` | 列出当前用户有权限的所有项目 |

## CLI 已知限制

- 运行环境需要 Node.js 18+。
- 使用前必须配置有效的 `TAPD_API_ENDPOINT` 和 `TAPD_TOKEN`。
- `workspaceid` 未显式传入时，会使用 `TAPD_WORKSPACE_IDS` 的第一个项目 ID。
- 回复评论时， `root-id` 和 `reply-id` 必须同时提供。
- 上传附件、导入 XMind 等文件类操作依赖本地文件路径可访问。
- 失败处理最多尝试 2 次，禁止无限重试。

## 安装 CLI

检查是否已安装：

```bash
tapd-cli --help
```

### 一键安装

**macOS / Linux**：

```bash
curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh
```

**Windows PowerShell**：

```powershell
irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex
```

脚本会自动识别 OS + 架构，下载最新版到 `~/.local/bin/tapd-cli`（Windows: `%USERPROFILE%\.local\bin\tapd-cli.exe`），并配置 PATH。

## 查看帮助

```bash
tapd-cli --help
tapd-cli <entity> --help
tapd-cli <entity> <subcommand> --help
```

## 执行规则

- 优先使用快捷命令，不满足时再用 `--help` 逐步查找。
- 使用非快捷命令时，必须先 `--help` 获取帮助，禁止猜测参数。
- 用户已明确要求执行 TAPD 操作时，直接执行命令，不要重复询问确认。
- 禁止泄露 Token、密钥等敏感信息。
- 命令失败时最多重试 2 次。

---

# Part 2: TAPD ↔ 企微智能表格同步

## 概述

支持 TAPD 数据与企微智能表格的**双向增量同步**和**单向导出**。

- **双向同步**：三向 Diff 检测变更，冲突可控，增量更新
- **单向导出**：从 TAPD 拉数据直接写入智能表格，无需复杂 Diff

## 快速开始（双向同步）

1. **确认参数**：workspace_id、entity_type（stories/tasks/bugs）、智能表格 URL 或创建新表
2. **写权限自检**：对目标表格做一次无害写入探测，失败则自动新建表
3. **拉数据 + Diff**：从 TAPD 和智能表格拉取数据，用脚本做三向 Diff
4. **确认策略**：展示 Diff 结果，等用户选择冲突策略后才能执行写入
5. **执行同步 + 存状态**：按 Diff 结果写入两侧，保存同步快照

## 同步参数

| 参数 | 必填 | 说明 | 默认/获取方式 |
|------|------|------|---------------|
| workspace_id | ✅ | TAPD 项目 ID | `mcp__tapd-woa__proxy_execute_tool` 调 `get_user_participant_projects` |
| entity_type | ✅ | 工作项类型 | `stories`（可选 `tasks`/`bugs`） |
| docid | ✅ | 智能表格 docid | 用户提供 URL 或新建 |
| conflict_strategy | | 冲突策略 | `tapd_wins` |
| sheet_id | | 子表 ID | 自动获取，默认第一个 |
| config | | 自定义字段映射配置文件路径 | 模板见 `${SKILL_DIR}/templates/sync-config.example.json` |
| extended | | 是否全字段同步 | false（仅核心字段） |

> `SKILL_DIR` = `~/.workbuddy/skills/tapd-cli`

## 同步执行步骤

### 第 0 步：写权限自检 ⚠️ 必须

**在拉数据之前**，必须先确认企微连接器对目标表格有写权限。

1. 尝试通过 `mcp__tencent-docs__smartsheet.add_fields` 添加 `TAPD_ID` 列（如已存在则 `smartsheet.update_records` 改一条记录为相同值做 no-op）
2. **返回 `errcode 851003`（无权限）** → 自动新建表兜底：
   - 告知用户："当前表格无写权限，将新建一张表并把 TAPD 数据写入"
   - 用 `mcp__tencent-docs__manage.create_file` 创建智能表格
   - 用 `smartsheet.add_fields` 添加列结构 + `TAPD_ID` 列
   - 写入 TAPD 数据到新表
   - 输出新表链接，提醒用户后续在新表操作
3. **探测成功** → 继续第 1 步

### 第 1 步：加载同步状态

检查状态文件（默认 `~/.workbuddy/sync-states/tapd_sync_{workspace_id}.json`）：
- **存在** → 读取快照，执行增量同步
- **不存在** → 首次全量同步

```bash
python3 ${SKILL_DIR}/scripts/bidirectional_sync_engine.py \
  --action show-state \
  --state-file ~/.workbuddy/sync-states/tapd_sync_{WORKSPACE_ID}.json
```

### 第 2 步：获取 TAPD 侧数据

**司内版**（优先）：
```
ToolSearch → mcp__tapd-woa__proxy_execute_tool
DeferExecuteTool: mcp__tapd-woa__proxy_execute_tool
参数:
  tool_name: stories_get
  input:
    workspace_id: "{WORKSPACE_ID}"
    fields: "id,name,status,priority_label,owner,creator,developer,effort,begin,due,modified,description,iteration_id,category_id,workitem_type_id"
    limit: 200
    page: 1
```

**公有云版**（备选，使用 tapd-cli）：
```bash
tapd-cli story list workspaceid={WORKSPACE_ID} limit=200
```

> Bug 类型调用 `bugs_get`，字段有差异（`title` 非 `name`，`current_owner` 非 `owner`）。
> 分页：返回数 = limit 时继续查下一页。

将 API 返回结果写入 `/tmp/tapd_current_{WORKSPACE_ID}.json`。

### 第 2.5 步：获取迭代/分类名称映射 ⚠️ 必须

TAPD 的 `iteration_id` 和 `category_id` 返回的是 ID，**写入智能表格前必须转换为可读名称**。

通过 `tapd-cli story fields` 获取映射（此 API 在 options 字段中包含完整的 ID→名称映射）：

```bash
tapd-cli story fields workspaceid={WORKSPACE_ID}
```

从返回的 JSON 中提取：
- `data.iteration_id.options` → `{ "ID": "迭代名称", ... }`
- `data.category_id.options` → `{ "ID": "分类名称", ... }`

> ⚠️ 注意：`iterations` 和 `story_categories` API 可能因 token scope 限制返回 403，但 `story fields` API 的 options 字段始终可用。
> 写入智能表格时，用映射后的名称替代原始 ID。

### 第 3 步：获取智能表格侧数据

```
ToolSearch → mcp__tencent-docs__smartsheet.list_records
DeferExecuteTool: mcp__tencent-docs__smartsheet.list_records
参数:
  docid: "{DOCID}"
  sheet_id: "{SHEET_ID}"
```

将返回的 records 写入 `/tmp/sheet_current_{DOCID}.json`。

### 第 4 步：三向 Diff

```bash
python3 ${SKILL_DIR}/scripts/bidirectional_sync_engine.py \
  --action diff \
  --state-file ~/.workbuddy/sync-states/tapd_sync_{WORKSPACE_ID}.json \
  --tapd-data /tmp/tapd_current_{WORKSPACE_ID}.json \
  --sheet-data /tmp/sheet_current_{DOCID}.json \
  --entity-type stories \
  --conflict-strategy tapd_wins \
  --output /tmp/sync_diff_{WORKSPACE_ID}.json
```

全字段同步加 `--extended`，Dry-run 模式用 `--action dry-run`。

### 第 5 步：展示 Diff 并等待用户确认 ⚠️ 强制

**无论是否有冲突，都必须先展示 Diff 摘要再等用户确认策略，禁止直接执行写入。**

展示格式：
- 🔵 TAPD 新增 → 智能表格：N 条
- 🟢 智能表格新增 → TAPD：N 条
- 🟠 仅 TAPD 更新（待覆盖到表格）：N 条
- 🟡 仅智能表格更新（待覆盖到 TAPD）：N 条
- 🔴 双侧均更新（冲突）：N 条
- ⚪ 未变化：N 条

必须提供三个选项让用户选择：

| 选项 | 含义 |
|------|------|
| **A. 以 TAPD 为准** | TAPD 数据覆盖智能表格 |
| **B. 以智能表格为准** | 表格数据覆盖 TAPD |
| **C. 仅生成报告** | 不写任何一侧，输出冲突详情 |

> **用户未明确回答前，禁止调用任何写入接口**。

### 第 6 步：执行同步

#### 6.1 TAPD 新增 → 智能表格

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.add_records
参数:
  docid: "{DOCID}"
  sheet_id: "{SHEET_ID}"
  records: [ { "values": { "TAPD_ID": [...], "标题": [...], ... } }, ... ]
```

#### 6.2 智能表格新增 → TAPD

```
DeferExecuteTool: mcp__tapd-woa__proxy_execute_tool
参数:
  tool_name: stories_create
  input:
    workspace_id: "{WORKSPACE_ID}"
    name: "{标题}"
    owner: "{处理人}"
    ...
```

每创建一条，回写 TAPD_ID 到智能表格。

#### 6.3 仅 TAPD 侧更新 → 同步到智能表格

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.update_records
```

#### 6.4 仅智能表格侧更新 → 同步到 TAPD

```
DeferExecuteTool: mcp__tapd-woa__proxy_execute_tool
参数:
  tool_name: stories_update
  input:
    workspace_id: "{WORKSPACE_ID}"
    id: "{TAPD_ID}"
    v_status: "{中文状态名}"
```

> 用 `v_status` 传中文状态名，避免 status 值映射麻烦。
> 如果返回 422（工作流不允许跳转），将该条记录标为"待人工处理"，不静默失败。

#### 6.5 冲突记录

按用户选择的策略处理：
- `tapd_wins`：TAPD 数据覆盖到智能表格（同 6.3）
- `sheet_wins`：智能表格数据覆盖到 TAPD（同 6.4）
- `latest_wins`：比较 TAPD `modified` 与智能表格最后更新时间
- `report_only`：跳过，仅记录到报告

### 第 7 步：保存同步状态

```bash
python3 ${SKILL_DIR}/scripts/bidirectional_sync_engine.py \
  --action save-state \
  --state-file ~/.workbuddy/sync-states/tapd_sync_{WORKSPACE_ID}.json \
  --tapd-data /tmp/tapd_current_{WORKSPACE_ID}.json \
  --sheet-data /tmp/sheet_current_{DOCID}.json \
  --workspace-id {WORKSPACE_ID} \
  --entity-type stories \
  --docid {DOCID} \
  --sheet-id {SHEET_ID} \
  --conflict-strategy tapd_wins
```

### 第 8 步：输出同步报告

- 📊 同步摘要：新增/更新/冲突/跳过数量
- 🔗 智能表格链接
- ⏰ 下次建议同步时间
- ⚠️ 失败记录及原因（如有）

---

## 单向导出（TAPD → 智能表格）

如果只是一次性把 TAPD 数据导入智能表格，无需走双向同步流程。直接：
1. 用 tapd-cli 或 MCP 拉 TAPD 数据
2. 创建/定位智能表格
3. 写入数据

不需要状态文件和 Diff。

---

## 字段映射

### 核心字段（默认）

#### 需求（Story）

| 智能表格列名 | TAPD 字段 | 列类型 | Diff 比较 |
|---|---|---|---|
| TAPD_ID | id | TEXT (URL) | ❌ 关联键 |
| 标题 | name | TEXT (URL) | ✅ |
| 状态 | status | SINGLE_SELECT | ✅ 需枚举映射 |
| 优先级 | priority_label | SINGLE_SELECT | ✅ |
| 处理人 | owner | TEXT | ✅ |
| 预估工时 | effort | NUMBER | ✅ |
| 预计开始 | begin | DATE_TIME | ✅ |
| 预计结束 | due | DATE_TIME | ✅ |

#### 任务（Task）

| 智能表格列名 | TAPD 字段 | 列类型 |
|---|---|---|
| TAPD_ID | id | TEXT (URL) |
| 标题 | name | TEXT |
| 状态 | status | SINGLE_SELECT |
| 处理人 | owner | TEXT |
| 预计开始 | begin | DATE_TIME |
| 预计结束 | due | DATE_TIME |

#### 缺陷（Bug）

| 智能表格列名 | TAPD 字段 | 列类型 |
|---|---|---|
| TAPD_ID | id | TEXT (URL) |
| 标题 | title | TEXT |
| 状态 | status | SINGLE_SELECT |
| 优先级 | priority_label | SINGLE_SELECT |
| 严重程度 | severity | SINGLE_SELECT |
| 处理人 | current_owner | TEXT |

### 扩展字段（--extended 模式）

加 `--extended` 使用全字段映射，包含：创建人、开发人员、抄送人、迭代、分类、需求类别、标签、模块、版本、业务价值、规模、完成工时、剩余工时、超出工时、进度、创建时间、最后修改时间、完成时间、详细描述。

> 迭代/分类/需求类别 字段需要额外 API 调用获取名称（`iterations_get`/`story_category_get`）。

### 状态枚举映射

**每个项目的状态枚举不同**。同步前必须获取当前项目的状态映射：

```
DeferExecuteTool: mcp__tapd-woa__proxy_execute_tool
参数:
  tool_name: workflows_get
  input:
    workspace_id: "{WORKSPACE_ID}"
    system: story
```

---

## 值格式转换规则

| 列类型 | TAPD 原始值 | 智能表格格式 |
|---|---|---|
| TEXT (URL) | 字符串 + URL | `[{"type": "url", "text": "显示文字", "link": "https://..."}]` |
| TEXT | 字符串 | `[{"type": "text", "text": "内容"}]` |
| SINGLE_SELECT | 字符串 | `[{"text": "选项值"}]` |
| NUMBER | 数字 | 直接传数字 |
| DATE_TIME | YYYY-MM-DD | `"YYYY-MM-DD"` |

> **TAPD_ID 和标题列必须写为带超链接的 URL 格式**，链接指向 TAPD 详情页。
> 司内版：`https://tapd.woa.com/tapd_fe/{ws_id}/story/detail/{tapd_id}`
> 公有云：`https://www.tapd.cn/{ws_id}/prong/stories/view/{tapd_id}`
>
> TAPD_ID 列的 `text` 必须填完整 19 位 ID，不要截短。
> 反向读取时，如 `text` 非完整 ID，从 `link` 用正则 `/story/detail/(\d+)` 解析。

---

## 创建新智能表格

```
DeferExecuteTool: mcp__tencent-docs__manage.create_file
参数:
  type: 9    (SMART_SHEET)
  title: "TAPD双向同步-需求"
```

创建后必须 **先删除默认列、再添加 TAPD 字段列**：

### 1. 获取子表和默认字段

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.list_tables  → 获取 sheet_id
DeferExecuteTool: mcp__tencent-docs__smartsheet.list_fields  → 获取默认字段 field_id 列表
```

### 2. 删除默认无用列

新建智能表格自带"文本"、"日期"、"图片"等无用列，**必须先全部删除**：

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.delete_fields
参数:
  file_id: "{FILE_ID}"
  sheet_id: "{SHEET_ID}"
  field_ids: ["默认列1_field_id", "默认列2_field_id", ...]
```

### 3. 添加 TAPD 字段列

只添加 TAPD 数据需要的字段，**不要多余列**：

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.add_fields
参数:
  file_id: "{FILE_ID}"
  sheet_id: "{SHEET_ID}"
  fields: [
    {"field_title": "TAPD_ID", "field_type": "text"},
    {"field_title": "标题", "field_type": "text"},
    {"field_title": "状态", "field_type": "singleSelect", "property_single_select": {"is_quick_add": true}},
    {"field_title": "优先级", "field_type": "singleSelect", "property_single_select": {"is_quick_add": true}},
    {"field_title": "处理人", "field_type": "text"},
    {"field_title": "创建人", "field_type": "text"},
    {"field_title": "开发人员", "field_type": "text"},
    {"field_title": "迭代", "field_type": "text"},
    {"field_title": "分类", "field_type": "text"},
    {"field_title": "标签", "field_type": "text"},
    {"field_title": "模块", "field_type": "text"},
    {"field_title": "版本", "field_type": "text"},
    {"field_title": "业务价值", "field_type": "number"},
    {"field_title": "规模", "field_type": "number"},
    {"field_title": "预估工时", "field_type": "number", "property_number": {"decimal_places": 1}},
    {"field_title": "完成工时", "field_type": "number", "property_number": {"decimal_places": 1}},
    {"field_title": "剩余工时", "field_type": "number", "property_number": {"decimal_places": 1}},
    {"field_title": "超出工时", "field_type": "number", "property_number": {"decimal_places": 1}},
    {"field_title": "进度", "field_type": "text"},
    {"field_title": "预计开始", "field_type": "text"},
    {"field_title": "预计结束", "field_type": "text"},
    {"field_title": "创建时间", "field_type": "text"},
    {"field_title": "最后修改时间", "field_type": "text"},
    {"field_title": "完成时间", "field_type": "text"}
  ]
```

> ⚠️ `dateTime` 字段类型会报 `errcode 22018`，日期列统一用 `text` 类型存储。
> ⚠️ 处理人建议用 `text` 而非 `user`，避免 userid 映射问题。
> ⚠️ 智能表格 API 字段类型使用小驼峰：`text`/`singleSelect`/`number`/`dateTime`。
> ⚠️ **必须删除默认列**，否则表格会出现"文本"、"日期"、"图片"等无关列。

### 4. 删除默认空行

新建的智能表格通常自带空行，写入数据前先清除：

```
DeferExecuteTool: mcp__tencent-docs__smartsheet.list_records → 获取空行 record_id
DeferExecuteTool: mcp__tencent-docs__smartsheet.delete_records
参数:
  file_id: "{FILE_ID}"
  sheet_id: "{SHEET_ID}"
  record_ids: ["空行1_record_id", "空行2_record_id", ...]
```

---

## 同步引擎脚本

核心脚本 `${SKILL_DIR}/scripts/bidirectional_sync_engine.py` 支持 6 种操作：

| 操作 | 说明 |
|------|------|
| `diff` | 三向 Diff 计算 |
| `dry-run` | 预览 Diff + 预估写入量，不实际写入 |
| `save-state` | 保存同步状态快照 |
| `show-state` | 查看当前同步状态摘要 |
| `reset-state` | 清空同步状态（下次将全量同步） |
| `validate` | 校验配置文件与数据一致性 |

### 常用命令

```bash
SKILL_DIR=~/.workbuddy/skills/tapd-cli
STATE_FILE=~/.workbuddy/sync-states/tapd_sync_{WS_ID}.json

# 查看同步状态
python3 $SKILL_DIR/scripts/bidirectional_sync_engine.py --action show-state --state-file $STATE_FILE

# 重置同步状态
python3 $SKILL_DIR/scripts/bidirectional_sync_engine.py --action reset-state --state-file $STATE_FILE

# 校验配置文件
python3 $SKILL_DIR/scripts/bidirectional_sync_engine.py --action validate --config ./sync-config.json --state-file $STATE_FILE

# Dry-run
python3 $SKILL_DIR/scripts/bidirectional_sync_engine.py --action dry-run \
  --state-file $STATE_FILE \
  --tapd-data /tmp/tapd_current.json \
  --sheet-data /tmp/sheet_current.json \
  --entity-type stories \
  --output /tmp/dry_run_result.json

# 全字段 Diff
python3 $SKILL_DIR/scripts/bidirectional_sync_engine.py --action diff --extended \
  --state-file $STATE_FILE \
  --tapd-data /tmp/tapd_current.json \
  --sheet-data /tmp/sheet_current.json \
  --entity-type stories \
  --conflict-strategy tapd_wins \
  --output /tmp/sync_diff.json
```

---

## 同步注意事项

1. **首次同步是全量的**，之后为增量
2. **冲突策略必须先确认再执行**——用户未选择前禁止写入
3. **TAPD 是默认权威源**（仍需用户确认）
4. **智能表格删除的记录不会同步删除 TAPD 中的记录**（防误删），反之亦然
5. **状态映射因项目而异**——同步前务必获取目标项目的实际状态值
6. **处理人映射**需要通过 wecomcli-contact 将企微 userid 映射到 TAPD 用户名
7. **大批量数据建议分批执行**——每次不超过 200 条
8. **DATE_TIME 字段不要传 format 参数**——否则报 `errcode 2022018`
9. **处理人字段建议用 FIELD_TYPE_TEXT**——避免 userid 映射问题
10. **司内/公有云连接器选择**——部分项目只能用司内 `mcp__tapd-woa__*`，可用 `proxy_execute_tool` 调用
11. **TAPD_ID 和标题列必须带超链接**——每次写入都要带 link
12. **不要用 workitem_type_id 做硬过滤**——同一迭代下通常包含多种类型
13. **反向同步状态可能被工作流卡住**——422 错误时标记为"待人工处理"
14. **创建/更新 TAPD 不要用 unicode escape**——直接传中文字符串
15. **首次建表应询问是否全字段同步**——默认只含核心字段

## 排障指南

| 问题 | 排查方向 |
|------|----------|
| 企微表格无编辑权限 (851003) | 自动新建表格兜底，或在现有表格添加应用协作者 |
| **企微智能表格数据读取需审批** | 见下方「企微数据访问权限」章节 |
| TAPD 创建失败 | 检查 owner 是否为项目成员；检查 priority_label 枚举值 |
| 状态值不匹配 | 调用 `workflows_get` 获取当前项目状态候选值 |
| 人员映射不上 | TAPD owner 是 TAPD 用户名；企微处理人需 userid，通过 wecomcli-contact 查找 |
| Diff 结果异常（大量冲突） | 检查状态文件是否损坏；首次同步 snapshot 为空是正常的；检查日期格式是否归一化 |
| 同步状态文件丢失 | 退化为全量同步 |
| 智能表格日期字段无法对比 | 引擎已内置日期归一化（毫秒时间戳→YYYY-MM-DD） |
| 智能表格单选项返回结构 | 单选列返回 `[{"id":"oXXX","text":"实现中"}]`，diff 取 `[0].text` |
| 反向同步 TAPD 更新 | 用 `v_status` 传中文状态名 |
| 终端中文显示乱码 | 用 Python 写 JSON 文件方式绕过 |

---

## 企微数据访问权限（读取智能表格报错）

### 问题表现

读取企微智能表格记录时报错：

> ⚠️ 数据记录暂不可读：wecom-cli 当前版本缺少 smartsheet_get_records 子命令……

或者调用企微智能表格 `list_records` 时提示**需要管理员审批数据访问权限**。

### 原因

读取企微智能表格数据涉及企业数据对外，**默认需要管理员审批**。智能机器人首次访问企微智能表格数据时，会触发审批流程。

### 解决方案

#### 方案 A：等待管理员审批（默认）

联系企业微信管理员，在审批流程中通过数据访问权限申请。

#### 方案 B：配置白名单免审（推荐）

如果企业评估后认为无需逐次审批，可以由**超级管理员**在管理后台配置白名单，白名单内的机器人获取数据访问权限免审：

**操作路径**：企业微信管理后台 → 管理工具 → 智能机器人 → **管理** → 数据访问权限

在页面中找到：
> **"以下成员创建的机器人，获取数据访问权限无需审批"**

点击「修改」，添加相关成员或部门。可以把整个企业根目录加为白名单，这样所有成员创建的机器人都免审。

配置完成后，即可直接读取企微智能表格数据，无需再等审批。
