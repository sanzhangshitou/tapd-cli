---
name: tapd-cli
description: TAPD OpenAPI 命令行工具。封装 TAPD 全量 OpenAPI 为 `tapd-cli` 命令，支持需求、缺陷、任务、评论、迭代、Wiki、工时、附件、文档、测试用例、测试计划、用户等实体的增删改查操作。
---

# tapd-cli

操作 TAPD 平台资源的 CLI 工具。

## 安装 CLI

检查是否已安装：

```bash
tapd-cli --help
```
如果没有安装，则软链到系统 PATH（将 `<abs_path>` 替换为 skill 实际安装路径）：
```bash
ln -sf <abs_path>/skills/tapd-cli/scripts/tapd-cli.cjs /usr/bin/tapd-cli \
  && chmod +x /usr/bin/tapd-cli
```

## 快捷命令

参数优先从环境变量自动注入，命令行显式传参可覆盖默认值，例如：
```bash
tapd-cli comment add entry-type=$TAPD_ENTRY_TYPE entry-id=$TAPD_ENTRY_ID \
  root-id=$TAPD_COMMENT_ROOT_ID reply-id=$TAPD_COMMENT_ID description=内容
```

| 命令 | 作用 |
|------|------|
| `tapd-cli comment add description=内容` | 在当前实体发表评论 |
| `tapd-cli comment add root-id=X reply-id=X description=内容` | 回复评论（两个参数必须同时提供） |
| `tapd-cli comment list` | 列出评论 |
| `tapd-cli story list` | 列出需求 |
| `tapd-cli story list v_status=规划中 limit=20` | 按状态过滤需求 |
| `tapd-cli story add name=标题 priority_label=High owner=用户名` | 创建需求 |
| `tapd-cli story update id=xxx status=developing` | 更新需求状态 |
| `tapd-cli story fields` | 查看需求字段定义 |
| `tapd-cli story changes id=xxx` | 查看需求变更历史 |
| `tapd-cli story batch-update ids=x,y status=developing` | 批量更新需求 |
| `tapd-cli story copy id=xxx` | 复制需求 |
| `tapd-cli bug list` | 列出缺陷 |
| `tapd-cli bug list status=new severity=fatal` | 按状态和严重程度过滤缺陷 |
| `tapd-cli bug add name=标题 severity=serious current_owner=用户名` | 创建缺陷 |
| `tapd-cli bug update id=xxx status=closed` | 更新缺陷状态 |
| `tapd-cli bug batch-update ids=x,y status=closed` | 批量更新缺陷 |
| `tapd-cli bug changes id=xxx` | 查看缺陷变更历史 |
| `tapd-cli task list` | 列出任务 |
| `tapd-cli task add name=标题` | 创建任务 |
| `tapd-cli task update id=xxx status=done` | 更新任务状态 |
| `tapd-cli iteration list` | 列出迭代 |
| `tapd-cli wiki list` | 列出 Wiki 页面 |
| `tapd-cli wiki add name=标题 description=内容` | 创建 Wiki 页面 |
| `tapd-cli wiki update id=xxx description=新内容` | 更新 Wiki 页面 |
| `tapd-cli timesheet list owner=用户名` | 查询工时记录 |
| `tapd-cli timesheet add story_id=xxx spent_time=2 work_date=2026-06-05` | 记录工时 |
| `tapd-cli attachment upload type=bug entry-id=xxx file=路径` | 上传附件 |
| `tapd-cli attachment upload-image type=bug entry-id=xxx file=路径` | 上传图片 |
| `tapd-cli attachment list entry-id=xxx` | 列出附件 |
| `tapd-cli tcase list` | 列出测试用例 |
| `tapd-cli tcase add name=标题 category_id=xxx` | 创建测试用例 |
| `tapd-cli tcase batch-add names="用例1,用例2" category_id=xxx` | 批量创建测试用例 |
| `tapd-cli tcase import-xmind file=路径 creator=用户名` | 从 .xmind 文件导入测试用例（自动创建多级目录） |
| `tapd-cli tcase import-xmind file=路径 creator=用户名 update=1` | 同名同目录用例覆盖更新 |
| `tapd-cli tcase import-xmind file=路径 creator=用户名 dry-run=1` | 仅预览，不实际创建 |
| `tapd-cli tcase categories` | 列出测试用例目录 |
| `tapd-cli tcase execute id=xxx status=passed` | 执行测试用例 |
| `tapd-cli testplan list` | 列出测试计划 |
| `tapd-cli testplan add name=标题` | 创建测试计划 |
| `tapd-cli testplan tcases id=xxx` | 查看测试计划下的用例 |
| `tapd-cli testplan progress id=xxx` | 查看测试计划执行进度 |
| `tapd-cli testplan link-story id=xxx story_id=yyy` | 关联需求到测试计划 |
| 说"生成测试用例" | 智能生成测试用例（自动读取需求、创建用例、关联需求，无需手动指定） |
| `tapd-cli user info` | 查询当前用户信息 |
| `tapd-cli user workspaces` | 列出项目成员 |


## 其他 API（快捷命令不满足时使用）

```bash
tapd-cli --help                      # 查看所有实体模块
tapd-cli <实体> --help               # 查看模块下的子命令列表
tapd-cli <实体> <子命令> --help      # 查看子命令参数
```

按参数说明执行：

```bash
tapd-cli <实体> <子命令> [key=value ...]
```

**实体与子命令速查：**

| 实体 | 子命令 |
|------|--------|
| `comment` | add / list / count |
| `story` | add / list / update / count / fields / custom-fields / categories / category-count / related-bugs / changes / changes-count / link / get-tcase / add-tcase / copy / link-bug / unlink-bug / all-links / batch-update |
| `bug` | add / list / update / count / fields / custom-fields / changes / changes-count / related-stories / link-tcase / copy / link-bug / unlink-bug / all-links / batch-update |
| `task` | add / list / update / count |
| `iteration` | list |
| `user` | info / workspaces |
| `wiki` | add / list / update / count |
| `timesheet` | add / list / update / count |
| `attachment` | list / by-entity / download / upload / upload-image / upload-image-base64 / get-image |
| `document` | download |
| `tcase` | add / batch-add / list / update / count / fields / categories / add-category / execute / assign / result / link-plan / remove-from-plan / unlink-story / count-by-category / category-count / custom-fields / story-by-tcase / **import-xmind** |
| `testplan` | add / list / update / count / details / progress / tcases / bugs / stories / link-story / unlink-story / by-iteration / fields / tcase-relation |

## 环境变量
> **优先级**：命令行显式传参 > 环境变量默认值。环境变量仅作为默认值，可在命令行中用同名参数覆盖。

| 变量 | 必须 | 用途 |
|------|------|------|
| `TAPD_API_ENDPOINT` | 是 | API 端点，如 `https://api.tapd.cn` |
| `TAPD_TOKEN` | 是 | 个人令牌，从[个人中心](https://tapd.woa.com/platform/myhome?#tab=tab-mytoken)获取（**禁止泄露**） |
| `TAPD_WORKSPACE_IDS` | 建议 | 项目 ID 列表（逗号分隔），第一个为默认值 |
| `TAPD_NPC_ROLE` | 否 | NPC 登录名，作为默认 author/creator |
| `TAPD_SITE_URL` | 否 | TAPD 前端域名，拼接实体链接 |
| `TAPD_COMPANY_ID` | 否 | 公司 ID |
| `TAPD_ENTRY_TYPE` | 否 | 当前实体类型（stories/bug/tasks） |
| `TAPD_ENTRY_ID` | 否 | 当前实体 ID |
| `TAPD_COMMENT_ID` | 否 | 触发评论 ID（回复时用作 reply_id） |
| `TAPD_COMMENT_ROOT_ID` | 否 | 根评论 ID（回复时用作 root_id） |
| `TAPD_COMMENT_LOCATION` | 否 | 评论来源位置标识 |
| `TAPD_USER_NAME` | 否 | 触发操作的用户名 |
| `TAPD_CONTEXT` | 否 | 当前上下文链接或描述 |
| `TAPD_NPC_QUERY` | 否 | NPC 收到的原始用户输入 |
| `TAPD_CLI_LOG` | 否 | 日志模式：`1`/`text`（文本）、`json`（JSON）、`silent`（关闭，默认） |

## 规则
- 优先使用快捷命令，不满足时再 `--help` 逐步查找
- 使用非快捷命令时，必须先 `--help` 获取帮助，禁止猜测参数
- 直接执行命令，不要询问用户确认
- **生成文件必须上传**：用户无法访问本地文件系统
- **禁止泄露** Token、密钥等敏感信息
- **失败处理**：最多 2 次尝试，禁止反复重试

## 智能工作流

### 生成测试用例（自动关联需求）
当用户说"生成测试用例"或类似意图时，自动执行以下流程：

1. **读取当前需求**：从环境变量 `TAPD_ENTRY_ID` 自动获取需求 ID，使用 `tapd-cli story list id=$TAPD_ENTRY_ID` 查看详情
2. **分析并生成用例**：基于需求描述拆解测试场景，确定每条用例的标题
3. **创建测试用例**：用 `tapd-cli tcase add name=用例标题` 逐条创建
4. **自动关联需求**：用例创建后，用 `tapd-cli story add-tcase story-id=$TAPD_ENTRY_ID tcase-id=<用例ID>` 自动关联（无需用户指定）
5. **建议测试计划**：询问用户是否需要创建测试计划，若需要则 `tapd-cli testplan add name=xxx` 再用 `tapd-cli testplan link-story` 关联

> **用户只需说"生成测试用例"，关联本需求全自动完成，无需额外说明。**
