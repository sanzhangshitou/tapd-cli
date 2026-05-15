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
| `tapd-cli story add name=标题` | 创建需求 |
| `tapd-cli story update id=xxx status=developing` | 更新需求 |
| `tapd-cli story fields` | 查看需求字段定义 |
| `tapd-cli bug list` | 列出缺陷 |
| `tapd-cli bug add name=标题` | 创建缺陷 |
| `tapd-cli bug update id=xxx status=closed` | 更新缺陷 |
| `tapd-cli task list` | 列出任务 |
| `tapd-cli task add name=标题` | 创建任务 |
| `tapd-cli task update id=xxx status=done` | 更新任务 |
| `tapd-cli attachment upload type=bug entry-id=xxx file=路径` | 上传附件 |
| `tapd-cli attachment upload-image type=bug entry-id=xxx file=路径` | 上传图片 |
| `tapd-cli attachment list entry-id=xxx` | 列出附件 |
| `tapd-cli tcase list` | 列出测试用例 |
| `tapd-cli tcase add name=标题 category_id=xxx` | 创建测试用例 |
| `tapd-cli tcase batch-add names="用例1,用例2" category_id=xxx` | 批量创建测试用例 |
| `tapd-cli tcase import-xmind file=路径 creator=用户名` | 从 .xmind 文件导入测试用例（自动创建多级目录） |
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
| `story` | add / list / update / count / fields / related-bugs / link |
| `bug` | add / list / update / count / fields / link-tcase |
| `task` | add / list / update / count |
| `iteration` | list |
| `user` | info / workspaces |
| `wiki` | add / list / update / count |
| `timesheet` | add / list / update / count |
| `attachment` | list / by-entity / download / upload / upload-image / upload-image-base64 / get-image |
| `document` | download |
| `tcase` | add / batch-add / list / update / count / fields / categories / add-category / story-by-tcase / **import-xmind** |
| `testplan` | add / list / update / count / details / progress / tcases / bugs / stories / link-story |

## 环境变量
> **优先级**：命令行显式传参 > 环境变量默认值。环境变量仅作为默认值，可在命令行中用同名参数覆盖。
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

## 测试环境（tapd.cn 生产）

可直接用于调试 import-xmind 等命令：

```bash
TAPD_API_ENDPOINT=https://api.tapd.cn
TAPD_TOKEN=958a698d5da84548a9a67b9e4bc8527a53160ef6
TAPD_WORKSPACE_IDS=62132937   # chunlinle 测试项目，已开通测试管理权限
TAPD_NPC_ROLE=chunlinle
```

## 规则
- 优先使用快捷命令，不满足时再 `--help` 逐步查找
- 使用非快捷命令时，必须先 `--help` 获取帮助，禁止猜测参数
- 直接执行命令，不要询问用户确认
- **生成文件必须上传**：用户无法访问本地文件系统
- **禁止泄露** Token、密钥等敏感信息
- **失败处理**：最多 2 次尝试，禁止反复重试
