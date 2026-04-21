---
name: tapd-cli
description: TAPD OpenAPI 命令行工具。封装 TAPD 全量 OpenAPI 为 `tapd-cli` 命令，支持需求、缺陷、任务、评论、迭代、Wiki、工时、附件、文档、测试用例、测试计划、用户等 13 类实体的增删改查操作。参数 key=value 格式，description 自动识别 HTML/Markdown/纯文本。适用于终端脚本、自动化管线和 AI Agent 调用。
allowed-tools: Bash,Read
---

# TAPD CLI Skill

`tapd-cli` 是 TAPD OpenAPI 的命令行封装工具，将所有 TAPD 平台操作统一为 `tapd-cli <实体> <子命令> [key=value ...]` 格式。

## 环境变量

调用前确保以下环境变量已配置（**禁止硬编码**）：

| 变量 | 必须 | 用途 |
|------|------|------|
| `TAPD_API_ENDPOINT` | 是 | API 端点 |
| `TAPD_TOKEN` | 是 | Bearer Token（**禁止泄露**） |
| `TAPD_WORKSPACE_IDS` | 建议 | 项目 ID 列表（逗号分隔），第一个为默认值 |
| `TAPD_NPC_ROLE` | 否 | NPC 登录名，作为默认 author/creator |
| `TAPD_SITE_URL` | 否 | TAPD 前端域名，用于拼接实体链接 |
| `TAPD_ENTRY_TYPE` | 否 | 当前实体类型（stories/bug/tasks） |
| `TAPD_ENTRY_ID` | 否 | 当前实体 ID |
| `TAPD_COMMENT_ID` | 否 | 触发评论 ID（回复时用作 reply_id） |
| `TAPD_COMMENT_ROOT_ID` | 否 | 根评论 ID（回复时用作 root_id） |
| `TAPD_USER_NAME` | 否 | 触发操作的用户名 |
| `TAPD_CONTEXT` | 否 | 当前上下文链接或描述 |

## 命令格式

```bash
tapd-cli <实体> <子命令> [key=value ...]
```

- **实体**：comment / story / bug / task / iteration / user / wiki / timesheet / attachment / document / tcase / testplan
- **参数**：`key=value` 格式，`workspaceid` 可省略（自动读取 `TAPD_WORKSPACE_IDS`）
- **帮助**：`tapd-cli --help`、`tapd-cli <实体> --help`、`tapd-cli <实体> <子命令> --help`

## 实体与操作速查

| 实体 | 支持的子命令 |
|------|-------------|
| `comment` | add / list / count |
| `story` | add / list / update / count / fields / related-bugs / link |
| `bug` | add / list / update / count / fields / link-tcase |
| `task` | add / list / update / count |
| `iteration` | list |
| `user` | info / workspaces |
| `wiki` | add / list / update / count |
| `timesheet` | add / list / update / count |
| `attachment` | list / by-entity / download / upload / upload-image / upload-image-base64 / get-image |
| `document` | download |
| `tcase` | add / batch-add / list / update / count / fields / categories / add-category / story-by-tcase |
| `testplan` | add / list / update / count / details / progress / tcases / bugs / stories / link-story |

## 常用示例

### 评论（comment）

```bash
# 添加纯文本评论（自动包裹 <p>）
tapd-cli comment add entry-type=stories entry-id=123456 description="已完成代码审查"

# 添加 Markdown 评论（自动转 HTML，支持标题/列表/表格/代码块/加粗等）
tapd-cli comment add entry-type=bug entry-id=789012 \
  description="## 分析结果
- 问题1: **空指针**
- 问题2: 内存泄漏
> 结论: 需要修复"

# 添加 HTML 评论（直接使用）
tapd-cli comment add entry-type=stories entry-id=123456 \
  description="<p>这是 <b>HTML</b> 评论</p>"

# entry-type 支持自动适配（story→stories, bugs→bug, task→tasks）
tapd-cli comment add entry-type=story entry-id=123456 description="自动适配"

# 回复评论（需传 root-id 和 reply-id）
tapd-cli comment add entry-type=stories entry-id=123456 \
  root-id=100040 reply-id=100040 description="这是一条回复"

# 查询评论列表
tapd-cli comment list entry-type=stories entry-id=123456

# 统计评论数量
tapd-cli comment count entry-type=stories entry-id=123456
```

### 需求（story）

```bash
# 查询需求列表
tapd-cli story list status=规划中 limit=20

# 创建需求
tapd-cli story add name="新功能需求" priority_label=High owner=user1

# 更新需求
tapd-cli story update id=1149629175001000001 status=developing

# 统计需求数量
tapd-cli story count status=规划中

# 获取字段信息
tapd-cli story fields
```

### 缺陷（bug）

```bash
# 查询缺陷
tapd-cli bug list status=new severity=fatal

# 创建缺陷
tapd-cli bug add title="登录页崩溃" severity=serious current_owner=user1

# 更新缺陷
tapd-cli bug update id=123 status=resolved

# 统计缺陷
tapd-cli bug count status=new
```

### 任务（task）

```bash
tapd-cli task list status=open
tapd-cli task add name="开发任务" owner=user1
tapd-cli task update id=123 status=done
tapd-cli task count status=open
```

### 迭代（iteration）

```bash
tapd-cli iteration list status=open
```

### Wiki

```bash
tapd-cli wiki list limit=20
tapd-cli wiki add name="技术方案" description="# 方案内容"
tapd-cli wiki update id=123 description="更新内容"
tapd-cli wiki count
```

### 工时（timesheet）

```bash
tapd-cli timesheet list owner=user1
tapd-cli timesheet add entity_type=story entity_id=123 spentdate=2025-01-01 timespent=4 owner=user1
tapd-cli timesheet update id=123 timespent=8
tapd-cli timesheet count owner=user1
```

### 附件（attachment）

```bash
tapd-cli attachment list
tapd-cli attachment by-entity type=bug entry-id=789
tapd-cli attachment download id=123
tapd-cli attachment upload type=bug entry-id=789 file=/tmp/screenshot.png
tapd-cli attachment upload-image file=/tmp/img.png
tapd-cli attachment get-image image-id=abc123
```

### 测试用例（tcase）

```bash
tapd-cli tcase list limit=20
tapd-cli tcase add name="登录测试" category_id=456
tapd-cli tcase batch-add names="用例1,用例2,用例3" category_id=456
tapd-cli tcase update id=123 name="更新用例名"
tapd-cli tcase count
tapd-cli tcase fields
tapd-cli tcase categories
```

### 测试计划（testplan）

```bash
tapd-cli testplan list
tapd-cli testplan add name="V1.0 回归测试"
tapd-cli testplan details id=123
tapd-cli testplan progress id=123
tapd-cli testplan tcases id=123
tapd-cli testplan bugs id=123
tapd-cli testplan link-story id=123 story_ids=456,789
```

### 用户（user）

```bash
tapd-cli user info
tapd-cli user workspaces
```

## 关键规则

1. **description 字段支持三种格式**（自动检测，无需手动指定）：
   - **HTML**：直接使用，如 `<p>内容</p>`
   - **Markdown**：自动转换为 HTML（支持标题、列表、表格、代码块、加粗、链接等）
   - **纯文本**：自动包裹 `<p>` 标签
2. **entry-type 自动适配**：`story`→`stories`、`bugs`→`bug`、`task`→`tasks`，无需严格匹配
3. **workspaceid 可省略**：自动从 `TAPD_WORKSPACE_IDS` 取第一个值
4. **回复评论**：`root-id` 和 `reply-id` 必须同时提供
5. **生成文件必须上传**：`tapd-cli attachment upload`，用户无法访问本地文件系统
6. **禁止泄露** Token、密钥等敏感信息
7. **失败处理**：接口最多 2 次尝试，禁止反复重试
