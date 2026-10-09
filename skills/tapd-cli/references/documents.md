# TAPD 项目文档

## 术语边界

- 将“项目文档”“项目文档库”“文档库”“上传到项目文档”统一解释为 TAPD `document` 实体，调用 `/documents/*` 接口。
- 仅当用户明确说“Wiki”“Wiki 页面”或要求创建可在线编辑页面时，才使用 `wiki` 实体。
- 将“把需求/缺陷/任务附件转存到项目文档”解释为复制附件原文件到项目文档库：先取得附件原文件，再执行 `document upload`。
- 禁止把附件内容读取后创建 Wiki 页面来代替文件转存；必须保留原文件名和原始文件内容。

## 适用条件

- 仅使用 TAPD 个人访问令牌调用文档上传和下载接口。
- 确保令牌所属用户是目标项目成员，并具有对应的上传或下载文档权限。
- 将文档 ID 始终按字符串传递，避免长整型溢出。
- 不输出个人访问令牌或将令牌写入命令参数；仅通过 `TAPD_TOKEN` 环境变量提供。

## 查询文档列表

执行：

```bash
tapd-cli document list workspaceid=51199303
```

该命令调用 `GET /documents/get_workspace_documents`。可按接口支持情况追加 `limit`、`page` 等查询参数。

## 上传文档

执行：

```bash
tapd-cli document upload workspaceid=51199303 file=/tmp/2.pdf folder-id=1151199303001000022
```

该命令调用 `POST /documents/upload`，并以 `multipart/form-data` 上传单个 `file`。

约束：

- 每次只上传一个非空文件。
- `folder-id` 可省略或传 `0`，表示上传到项目根目录；指定的文件夹必须属于当前项目。
- 文件大小不得超过项目配置的上传上限。
- 同一文件夹内不得存在同名文件。
- 成功结果中的 `data.Document.id` 是后续下载使用的文档 ID。

## 关联文档 / 文档目录 / Wiki 到业务对象

执行：

```bash
tapd-cli document relate workspaceid=51199303 entity-id=需求ID relate-entry-id=文档ID entity-type=story relate-type=Document
```

该命令调用 `POST /attachments/relate_document`，只写入关联关系，不拷贝、不移动文档文件。

约束：

- `workspaceid` 为业务对象所属项目；`entity-id` 为需求 / 缺陷 / 任务 ID。
- `entity-type` 取值 `story`（默认）、`bug`、`task`；`relate-type` 取值 `Document`（默认）、`DocumentFolder`、`Wiki`。
- `relate-entry-id` 为被关联的文档 ID、文档目录 ID 或 Wiki ID，必须已存在。
- Wiki 跨项目关联时传入 `selected-workspace-id`（被关联文档 / Wiki 所属项目），默认与 `workspaceid` 相同。
- 一次只创建一条关联关系；同一文档重复关联到同一对象时返回已有关联记录 ID，不会产生重复数据。
- 成功响应中 `data.attachment_id` 为关联关系记录 ID，`data.success` 为 `1` 表示成功。
- 用户要求“把项目文档/文档目录/Wiki 关联到某个需求、缺陷或任务”时使用该命令；若用户要求的是把实体附件内容保存进文档库，仍按“附件转存到项目文档库”流程执行。

## 交付文档链接给用户

用户要求"把链接给我""生成内容链接给我"时，按以下规则执行：

1. 文档链接按以下格式拼装，**这是唯一允许的路径**：

```
{TAPD_SITE_URL}/{workspace_id}/documents/show/{document_id}
```

   示例：`https://www.tapd.cn/61175403/documents/show/1161175403001003998`
   Wiki 链接为 `{TAPD_SITE_URL}/{workspace_id}/markdown_wikis/show/#{wiki_id}`（Wiki ID 在 `#` 之后）。
2. `{document_id}` 必须取自接口回包的 `Document.id`；禁止用附件 ID、Wiki ID、需求 ID 或缺陷 ID 代替。
3. 域名取环境变量 `TAPD_SITE_URL`，缺省 `https://www.tapd.cn`，拼装前去掉末尾 `/`；禁止写死域名。
4. 禁止用需求 / 缺陷详情页链接冒充文档链接；`document relate` 只建立关联关系，文档内容不在需求页内。
5. **不得输出其它任何路径**：`references/links/项目链接.md` 之外的路径一律视为臆造（如 `/documents/list`、`/documents/view`）；无法确定链接时如实说明"该文档暂无线上访问链接"，并给出文档名 + 文档 ID。

## 附件转存到项目文档库

按以下顺序执行，不得改为创建 Wiki：

1. 从当前上下文读取 `workspaceid`、实体类型和实体 ID；上下文已提供时不要要求用户重复输入。
2. 查询当前实体附件：

```bash
tapd-cli attachment by-entity workspaceid=51199303 entry-id=实体ID
```

3. 按用户描述的文件名准确选择附件；有多个同名或无法唯一匹配时才询问用户。记录附件 ID 和原文件名。
4. 获取该附件的临时下载链接：

```bash
tapd-cli attachment download workspaceid=51199303 id=附件ID
```

5. 在下载链接的 300 秒有效期内，将原文件保存到安全的临时目录。保持原文件名，不解析、不改写文件内容；仅接受 TAPD 返回的 HTTP/HTTPS 下载链接，不携带或输出 Token。
6. 上传原文件到项目文档库。用户未指定目标文件夹时省略 `folder-id`，上传到根目录：

```bash
tapd-cli document upload workspaceid=51199303 file=/安全临时目录/原文件名
```

7. 仅在响应 `status=1` 且返回 `data.Document.id` 后报告成功，同时报告文档名、文档 ID 和按上述格式拼装的访问链接。不要把 Wiki ID 或 Wiki 链接当作项目文档结果。
8. 删除临时文件。若下载或上传失败，明确报告失败步骤；不得转而创建 Wiki 作为降级方案。

## 任务产出文件交付到工作项

任务执行中生成的文件需要交付到需求、缺陷或任务时，先按扩展名判断交付方式（不区分大小写）：

- 命中以下类型的文件，禁止用 `attachment upload` 作为工作项附件上传，必须放入项目文档库或创建 Wiki，再用 `document relate` 关联：
  - 办公文档 / PDF：`doc` `docx` `wps` `wpt` `et` `ett` `xls` `xlsx` `ppt` `pptx` `pdf`
  - 文本 / 网页：`txt` `html` `htm` `xml` `log`
  - 图片：`bmp` `jpg` `jpeg` `png` `gif`
- 其它类型（如 `zip`、`xmind`、`mp4`）不受限，仍按原方式上传附件。

执行流程（二选一）：

1. 项目文档库（优先）：

```bash
tapd-cli document upload workspaceid=<项目ID> file=<文件路径>
tapd-cli document relate workspaceid=<项目ID> entity-id=<工作项ID> relate-entry-id=<文档ID> entity-type=story relate-type=Document
```

2. Wiki（纯文本内容优先，可不落盘直接写正文）：

```bash
tapd-cli wiki add workspaceid=<项目ID> name="<标题>" creator=<创建人> markdown_description="<内容>"
tapd-cli document relate workspaceid=<项目ID> entity-id=<工作项ID> relate-entry-id=<Wiki ID> entity-type=story relate-type=Wiki
```

约束：

- `entity-type` 按目标对象传：需求 `story`（默认）、缺陷 `bug`、任务 `task`。
- 同一份文档 / Wiki 要挂到多个工作项时，只做 `document relate` 复用，禁止重复上传。
- 文件类型无法判断或目标 ID 缺失时先确认，不得默认走附件上传。

## 复用已有文档，避免重复上传

需求、缺陷或任务需要某份文档时，必须先判断该文档是否已存在；已存在则复用关联，禁止重新生成或重复上传相同文件。

按以下顺序执行：

1. 查询目标文档是否已存在，按对象类型选择查询命令：
   - 本项目文档库文件：`tapd-cli document list workspaceid=<项目ID>`，在返回结果中按文档名 / 文档 ID 匹配。
   - Wiki 页面：`tapd-cli wiki list workspaceid=<项目ID> name=<关键词>`，按页面标题匹配。
   - 当前工作项已有的文档关联：`tapd-cli attachment by-entity workspaceid=<项目ID> entry-id=<工作项ID>`。
2. 命中已有文档 → 直接建立关联，不重新生成、不重新上传：

```bash
tapd-cli document relate workspaceid=<项目ID> entity-id=<目标工作项ID> relate-entry-id=<已存在的文档或Wiki ID> entity-type=story relate-type=Document
```

- 关联对象是项目文档时用 `relate-type=Document`，文档目录用 `relate-type=DocumentFolder`，Wiki 页面用 `relate-type=Wiki`。
- 同一份文档可以关联到多个需求、缺陷或任务；重复关联同一对象不会产生重复数据，接口返回已有关联记录 ID。
- 用户说“项目文档”“项目文档库”“文档库”时，必须关联 `Document` / `DocumentFolder`，不得改用 `Wiki` 绕过。
3. 只有以下情况才允许重新生成或上传文档：
   - 查询确认文档 / Wiki 不存在（从未生成，或已被删除）。
   - 此前的转存或上传失败，且已明确失败原因。
   - 已有文档内容已过期，且用户明确要求更新。
4. 关联失败时，报告失败原因和下一步可执行命令；不得把“重新上传一份相同文件”“新建 Wiki 页面”“改用 Wiki 代替项目文档”作为降级方案。

判断依据：本工作项或其它工作项此前已生成并成功转存的目标文档 / Wiki 都算“已存在”，可直接关联；不要因为当前工作项下看不到文件就重新上传一份。

## 下载上传类文档

执行：

```bash
tapd-cli document download workspaceid=51199303 id=1151199303001009040 output=/tmp/2.pdf
```

该命令调用 `GET /documents/download`，把响应文件流保存到 `output`。默认拒绝覆盖已有文件；确认需要覆盖时显式追加 `overwrite=1`。

约束：

- 每次只下载一个文档。
- 文档必须存在于指定项目且未被删除。
- 仅支持 `type` 为空的上传类文档。
- 在线文档、在线表格等应使用 `/documents/down` 获取下载链接；当前 CLI 尚未封装该接口，不要用原文件下载命令代替。
- 下载成功后确认 CLI 输出中的绝对路径和文件字节数；如需交付给用户，再将本地文件上传或转换为用户可访问的结果。
