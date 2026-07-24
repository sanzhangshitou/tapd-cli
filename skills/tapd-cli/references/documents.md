# TAPD 项目文档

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
