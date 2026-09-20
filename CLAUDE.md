# tapd-cli 项目记忆

## 项目目标
把 TAPD OpenAPI 文档转成 TypeScript CLI 工具 `tapd-cli`。

## API 文档位置
`../tapd-skills/skills/tapd-openapi/references/`

### 实体列表
- comments: addcomment, listcomments, countcomments
- stories: addstory, liststories, countstories, updatestory, getstoryfieldsinfo, getrelatedbugs, addstorylinkrelations
- bugs: addbug, listbugs, countbugs, updatebug, getbugfieldsinfo
- tasks: addtask, listtasks, counttasks, updatetask
- iterations: listiterations
- users: getuserinfo, listworkspaces
- wikis, tcases, timesheets, attachments
- notify: wecom（企业微信机器人 webhook 通知，不走 TAPD OpenAPI）

## 测试环境 TAPD 环境变量
```bash
TAPD_API_ENDPOINT=https://apiv2.wolfcloud.woa.com
TAPD_TOKEN=<从私有密钥仓库获取>
TAPD_WORKSPACE_IDS=49629175
TAPD_NPC_ROLE=AI智多星·小拓 (Alpha)
TAPD_USER_NAME=chunlinle
TAPD_COMPANY_ID=60875026
```


## CLI 设计规范
```bash
tapd-cli <entity> <--action> [key=value ...]

# 示例
tapd-cli story --list workspaceid=49629175
tapd-cli story --add workspaceid=49629175 name="标题" description="<p>内容</p>"
tapd-cli story --update workspaceid=49629175 id=xxx name="新标题"
tapd-cli bug --list workspaceid=49629175
tapd-cli bug --add workspaceid=49629175 title="bug标题" description="<p>内容</p>"
tapd-cli comment --add workspaceid=49629175 entry-type=stories entry-id=xxx description="内容"
tapd-cli iteration --list workspaceid=49629175
tapd-cli user --info workspaceid=49629175
tapd-cli notify wecom "构建完成" webhook=$TAPD_WECOM_WEBHOOK
```

## API 基础信息
- Base URL: `$TAPD_API_ENDPOINT`（从环境变量读取）
- 认证: `Authorization: Bearer $TAPD_TOKEN`
- POST 用 `application/x-www-form-urlencoded`
- GET 用 query params
- description 字段必须是 HTML（自动把纯文本/Markdown 转 HTML）

## 技术栈
- TypeScript + Node.js v22（系统已有）
- 运行: `npx tsx src/index.ts`
- CLI 框架: commander
- HTTP: 原生 `fetch`（Node 18+ 内置）
- 无需 bun，无需编译
