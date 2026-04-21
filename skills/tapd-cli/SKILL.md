---
name: tapd-cli
description: TAPD OpenAPI 命令行工具。封装 TAPD 全量 OpenAPI 为 `tapd-cli` 命令，支持需求、缺陷、任务、评论、迭代、Wiki、工时、附件、文档、测试用例、测试计划、用户等 13 类实体的增删改查操作。参数 key=value 格式，description 自动识别 HTML/Markdown/纯文本。
allowed-tools: Bash,Read
---

# TAPD CLI Skill

## 命令格式

```bash
node scripts/tapd-cli.cjs <实体> <子命令> [key=value ...]
```

查看帮助：`node scripts/tapd-cli.cjs --help` / `node scripts/tapd-cli.cjs <实体> --help`

## 环境变量

| 变量 | 必须 | 用途 |
|------|------|------|
| `TAPD_API_ENDPOINT` | 是 | API 端点 |
| `TAPD_TOKEN` | 是 | Bearer Token（**禁止泄露**） |
| `TAPD_WORKSPACE_IDS` | 建议 | 项目 ID 列表（逗号分隔），第一个为默认值 |
| `TAPD_NPC_ROLE` | 否 | NPC 登录名，作为默认 author/creator |
| `TAPD_SITE_URL` | 否 | TAPD 前端域名，拼接实体链接 |
| `TAPD_ENTRY_TYPE` | 否 | 当前实体类型（stories/bug/tasks） |
| `TAPD_ENTRY_ID` | 否 | 当前实体 ID |
| `TAPD_COMMENT_ID` | 否 | 触发评论 ID（回复时用作 reply_id） |
| `TAPD_COMMENT_ROOT_ID` | 否 | 根评论 ID（回复时用作 root_id） |
| `TAPD_USER_NAME` | 否 | 触发操作的用户名 |
| `TAPD_CONTEXT` | 否 | 当前上下文链接或描述 |

## 实体与子命令速查

| 实体 | 子命令 |
|------|--------|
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

## 示例

```bash
# 评论 — 支持纯文本/Markdown/HTML，自动检测格式
node scripts/tapd-cli.cjs comment add entry-type=bug entry-id=789 description="## 分析结果\n- **空指针**\n- 内存泄漏"

# 回复评论（root-id + reply-id 必须同时提供）
node scripts/tapd-cli.cjs comment add entry-type=stories entry-id=123456 root-id=100040 reply-id=100040 description="回复内容"

# 需求 CRUD
node scripts/tapd-cli.cjs story list status=规划中 limit=20
node scripts/tapd-cli.cjs story add name="新功能" priority_label=High owner=user1
node scripts/tapd-cli.cjs story update id=1149629175001000001 status=developing

# 缺陷 / 任务 — 同理
node scripts/tapd-cli.cjs bug list status=new severity=fatal
node scripts/tapd-cli.cjs task add name="开发任务" owner=user1

# 附件上传（生成文件必须上传，用户无法访问本地文件系统）
node scripts/tapd-cli.cjs attachment upload type=bug entry-id=789 file=/tmp/screenshot.png

# 测试用例批量创建
node scripts/tapd-cli.cjs tcase batch-add names="用例1,用例2,用例3" category_id=456
```

## 关键规则

1. **description 自动检测格式**：HTML 直接用、Markdown 自动转 HTML、纯文本自动包裹 `<p>`
2. **entry-type 自动适配**：`story`→`stories`、`bugs`→`bug`、`task`→`tasks`
3. **workspaceid 可省略**：自动取 `TAPD_WORKSPACE_IDS` 第一个值
4. **回复评论**：`root-id` 和 `reply-id` 必须同时提供
5. **生成文件必须上传**：用户无法访问本地文件系统
6. **禁止泄露** Token、密钥等敏感信息
7. **失败处理**：最多 2 次尝试，禁止反复重试
