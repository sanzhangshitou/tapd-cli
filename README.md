# tapd-cli

TAPD OpenAPI 命令行工具，将 TAPD 平台的全量 OpenAPI 封装为 `tapd-cli` 命令，适用于终端脚本、自动化管线和 AI Agent（NPC Bot）调用。

## 发送给 AI 的安装指引

请帮我安装 TAPD CLI，TAPD_TOKEN 是 xxx
(TAPD_TOKEN 手动从个人中心获取 https://www.tapd.cn/personal_settings/index?tab=personal_token， 拿到后替换xxx)

【步骤 1】安装命令行工具
  - macOS / Linux: curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh
  - Windows PowerShell: irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex

  执行后用 `tapd-cli --version` 验证，期望输出版本号。

【步骤 2】配置 TAPD 凭证（提示我填写后追加到 ~/.bashrc 或 ~/.zshrc）：
    export TAPD_API_ENDPOINT="https://api.tapd.cn"
    export TAPD_TOKEN="xxx"

【步骤 3】完成后执行 `tapd-cli user info` 验证，能返回我的用户信息即成功。

完整文档：https://cnb.cool/tapd.cn/skills/tapd-cli/-/blob/main/skills/tapd-cli/SKILL.md


## 功能覆盖

| 实体 | 支持操作 |
|------|---------|
| `story`      | add / list / update / count / fields / custom-fields / categories / category-count / related-bugs / changes / changes-count / link / get-tcase / add-tcase / copy / link-bug / unlink-bug / all-links / batch-update / time-relations / save-time-relations / delete-time-relations |
| `bug`        | add / list / update / count / fields / custom-fields / changes / changes-count / related-stories / link-tcase / copy / link-bug / unlink-bug / all-links / batch-update |
| `task`       | add / list / update / count |
| `comment`    | add / update / list / count |
| `iteration`  | list |
| `wiki`       | add / list / update / count |
| `tcase`      | add / batch-add / list / update / count / fields / categories / add-category / execute / assign / result / link-plan / remove-from-plan / unlink-story / count-by-category / category-count / custom-fields / story-by-tcase / import-xmind |
| `testplan`   | add / list / update / count / details / progress / tcases / bugs / stories / link-story / unlink-story / by-iteration / fields / tcase-relation |
| `timesheet`  | add / list / update / count |
| `attachment` | list / by-entity / download / upload / upload-image / upload-image-base64 / get-image |
| `document`   | list / upload / download |
| `user`       | info / workspaces / members |
| `notify`     | wecom / check |
| `self`       | update / check |

## 环境变量

使用前需配置以下环境变量：

| 变量 | 必填 | 说明 |
|------|------|------|
| `TAPD_API_ENDPOINT`      | 是 | TAPD API 端点，如 `https://api.tapd.cn` |
| `TAPD_TOKEN`             | 是 | 个人令牌，从 [个人中心](https://www.tapd.cn/personal_settings/index?tab=personal_token) 获取 |
| `TAPD_WORKSPACE_IDS`     | 建议 | 项目 ID，逗号分隔多个，第一个为默认值 |
| `TAPD_NPC_ROLE`          | 否 | NPC 登录名，作为默认 author/creator |
| `TAPD_SITE_URL`          | 否 | TAPD 前端域名，用于拼接实体链接 |
| `TAPD_COMPANY_ID`        | 否 | 公司 ID |
| `TAPD_USER_NAME`         | 否 | 触发操作的用户名 |
| `TAPD_CONTEXT`           | 否 | 当前上下文链接或描述 |
| `TAPD_ENTRY_TYPE`        | 否 | 当前实体类型（如 `stories`、`bug`、`tasks`） |
| `TAPD_ENTRY_ID`          | 否 | 当前实体 ID |
| `TAPD_COMMENT_ID`        | 否 | 触发评论 ID |
| `TAPD_COMMENT_ROOT_ID`   | 否 | 根评论 ID（用于回复时定位根楼层） |
| `TAPD_COMMENT_LOCATION`  | 否 | 评论来源位置标识 |
| `TAPD_NPC_QUERY`         | 否 | NPC 收到的原始用户输入 |
| `TAPD_CLI_LOG`           | 否 | 日志模式：`1`/`text`（文本）、`json`（JSON）、`silent`（默认） |
| `TAPD_WECOM_WEBHOOK`     | 否 | 企业微信机器人 webhook，`notify wecom` 未传 `webhook=` 时使用 |
| `TAPD_WECOM_WEBHOOK_ENV` | 否 | 改用自定义环境变量名读取 webhook（默认 `TAPD_WECOM_WEBHOOK`） |

```bash
export TAPD_API_ENDPOINT=https://api.tapd.cn
export TAPD_TOKEN=your_token_here
export TAPD_WORKSPACE_IDS=12345678
```

## 使用示例

### 参数格式

所有参数使用 `key=value` 格式传入，`workspaceid` 可省略（自动读取 `TAPD_WORKSPACE_IDS` 第一个值）。

### 示例

```bash
# 查询需求列表
tapd-cli story list workspaceid=12345678 v_status=规划中 limit=20

# 创建需求
tapd-cli story add workspaceid=12345678 name="新功能需求" priority_label=High owner=user1

# 更新需求状态
tapd-cli story update workspaceid=12345678 id=1149629175001000001 status=developing

# 查询缺陷
tapd-cli bug list workspaceid=12345678 status=new severity=fatal

# 创建缺陷
tapd-cli bug add workspaceid=12345678 title="登录页崩溃" severity=serious current_owner=user1

# 添加评论
tapd-cli comment add workspaceid=12345678 entry_type=stories entry_id=1149629175001000001 description="已处理"

# 批量创建测试用例
tapd-cli tcase batch-add workspaceid=12345678 names="用例1,用例2,用例3" category_id=456

# 上传附件
tapd-cli attachment upload workspaceid=12345678 type=bug entry-id=789 file=/tmp/screenshot.png

# 查询、上传和下载项目文档
tapd-cli document list workspaceid=12345678
tapd-cli document upload workspaceid=12345678 file=/tmp/spec.pdf folder-id=456
tapd-cli document download workspaceid=12345678 id=789 output=/tmp/spec.pdf

# 查询工时
tapd-cli timesheet list workspaceid=12345678 owner=user1

# 查询当前用户
tapd-cli user info

# 发送企业微信机器人通知
export TAPD_WECOM_WEBHOOK="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx"
tapd-cli notify wecom "## 构建成功
> 流水线: tapd-cli
> 查看: [日志](https://cnb.cool/xxx)"

# 纯文本 + @所有人
tapd-cli notify wecom "有人提单了" msgtype=text mentioned-list=@all

# 消息内容来自文件 / stdin
tapd-cli notify wecom file=/tmp/msg.md
echo "纯文本" | tapd-cli notify wecom - msgtype=text
```

### 查看帮助

```bash
tapd-cli --help                    # 所有实体
tapd-cli story --help              # 某实体的子命令
tapd-cli story add --help          # 子命令详细参数
```

## 开发

```bash
git clone https://cnb.cool/tapd.cn/skills/tapd-cli && cd tapd-cli && npm install

npx tsx src/index.ts <entity> <subcommand> [key=value ...]   # 直接运行 TS 源码
npm run build:bundle                                          # 打包 cjs（修改 src/ 后必须重新构建并提交产物）
npm run build                                                 # SEA 单平台二进制 → dist/tapd-cli-bin
npm run compile:all                                           # bun 跨 5 平台二进制 → compile/
```

版本号由 `scripts/get-version.sh` 动态生成（优先 `TAPD_CLI_VERSION` env → `git describe` → `dev-<sha>`），**不依赖 `package.json#version`**。

## 发版（CI）

下载产物：

- 指定版本：`https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases/download/v1.0.X/<filename>`
- 永远最新：`https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases/download/latest/<filename>`


## 完整 SKILL 文档

供 AI Agent 使用的完整指引：<https://cnb.cool/tapd.cn/skills/tapd-cli/-/blob/main/skills/tapd-cli/SKILL.md>
