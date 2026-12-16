---
title: HTTP 接入
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# HTTP 接入

如果你的客户端无法使用官方前端 SDK（例如小程序、原生 App、桌面端或第三方系统），可以直接通过 HTTP + SSE 调用你业务后端暴露出来的 `/api/ai` 接口（具体前缀由后端 `sparktide.http.path` 决定）。

> 如果你是 Web 前端（React / Vue / JS），建议直接使用 [前端接入](./前端接入.md)，SDK 已经封装好流式解析、断线续传、幂等键与状态恢复，不需要手写 HTTP 请求。

---

## 1. 安全边界与认证方式

- **只调业务后端，不直连平台**：所有聊天请求都发往你自己的业务后端 `/api/ai`（响应头带 `X-SparkTide-Contract: business-chat/v1`）。平台地址和应用密钥始终保存在业务后端，绝不能暴露给客户端。
- **复用现有登录态**：直接沿用你业务系统原本的鉴权方式——Cookie（配合现有 CSRF 校验）、`Authorization: Bearer <token>` 或自定义请求头（如 Shiro 的 `token`）。
- **禁止 URL 传令牌**：不要把 Token 拼在查询参数里，网关检测到会直接返回 `401`。
- **跨域限制**：跨域调用时，请求头 `Origin` 必须配置在后端 `sparktide.chat.security.allowed-origins` 白名单内。
- **缓存控制**：所有成功 JSON 响应均带 `Cache-Control: no-store`。

### 写操作的防重与并发控制

| 操作类型 | 防重 / 并发控制方式 |
| --- | --- |
| 发送消息（`POST /chat`） | 可选传 `Idempotency-Key`；省略时服务端按单次请求生成 |
| 提交追问、生成摘要、生成标题、生成推荐问题 | **必须**由客户端传 `Idempotency-Key`；结果未确认时用同一键复查，切勿换键重发 |
| 编辑/删除/控制排队中的追问 | 通过版本号防并发覆盖：编辑放请求体 `revision`，删除放 `If-Match` 请求头，控制放 JSON `revision` |

---

## 2. 发起对话与接收流式回答

### 第一步：提交问题（`POST /api/ai/chat`）

```http
POST /api/ai/chat HTTP/1.1
Content-Type: application/json
Authorization: Bearer <现有业务令牌>
Idempotency-Key: 3f1c0b1e-6a4a-4e0a-9c2e-0b5a9a1d7e11

{
  "message": {"role": "user", "content": "查询 pump-01 的状态"},
  "agentId": "main",
  "agentVersion": "1.0.0",
  "context": {"projectId": "p-17"},
  "client": {"uiCapabilities": ["equipment.status@1.0.0"]}
}
```

请求体仅接受以下字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `message` | 是 | `role` 必须为 `user`，`content` 长度建议控制在 `1 ~ 16384` 字符 |
| `conversationId` | 否 | 续聊时传入已有会话 ID；新会话省略 |
| `agentId` / `agentVersion` | 否 | 需成对传入（精确版本号）。只知道助手名时先调 `GET /agent-entries/{id}` 解析，省略则走默认助手 |
| `context` | 否 | 传给助手的业务页面上下文（JSON 对象，最大 64KiB、深度不超过 32）；不可用于传递身份令牌 |
| `client` | 否 | 声明客户端支持的卡片列表，如 `{"uiCapabilities": ["equipment.status@1.0.0"]}` |
| `protocolVersion` | 否 | 显式传入时必须为 `"1.0"` |
| `appId` | 否 | 建议省略（由后端自动固定）；若传入则必须与后端 `sparktide.application` 一致，否则返回 `403` |

### 第二步：订阅实时流式事件（SSE）

提交成功后响应中会返回本次对话任务 `id`（`runId`）。接着连接 SSE 流读取实时输出：

- **订阅流**：`GET /api/ai/runs/{id}/events`（请求头带 `Accept: text/event-stream`），也可使用 `GET /api/ai/runs/{id}/stream` 读取原生流。
- **断线续传**：重连时在请求头带上最近一条已确认事件的 `Last-Event-ID`，服务端会从断点补发事件。
- **并发配额**：单服务默认最多同时保持 32 路活跃流连接（单路超时 650 秒），超限时返回 `429 QUOTA_EXCEEDED`。
- **停止任务**：关闭 SSE 连接只会断开客户端收听，**不会**取消后台任务。要真正停止，必须显式调用 `POST /api/ai/runs/{id}/cancel`。

完整事件格式见 [事件协议](../参考资料/事件协议.md)。

---

## 3. 全部业务接口速查

以下路径均相对于 `sparktide.http.path`（默认 `/api/ai`）：

### 对话与会话管理

| 方法与路径 | 作用 |
| --- | --- |
| `POST /chat` | 提交用户消息并启动一次对话任务 |
| `GET /agent-entries/{id}` | 按助手名称查询已发布的精确版本号（找不到直接报错，不会悄悄回退默认助手） |
| `POST /conversations` | 新建会话（请求体可传 `title`，成功返回 `201`） |
| `GET /conversations?limit&offset&archived` | 分页查询历史会话（默认 `limit=20, offset=0`，`archived` 为 `true` 或 `false`） |
| `GET /conversations/{id}?limit&before` | 获取会话详情与一页消息（默认 20 条，用返回的 `nextBefore` 向前翻页） |
| `PATCH /conversations/{id}` | 修改会话标题（请求体 `{"title": "..."}`） |
| `POST /conversations/{id}/archive` | 归档会话（保留历史记录） |
| `POST /conversations/{id}/restore` | 恢复已归档的会话 |
| `DELETE /conversations/{id}` | 删除会话（有正在运行的任务时会被拒绝，不会连带取消任务） |
| `POST /conversations/{id}/edits` | 修改历史提问并重新生成回答（保留旧快照） |

### 任务控制、审批、引用与文件

| 方法与路径 | 作用 |
| --- | --- |
| `GET /runs/{id}` | 查询指定对话任务的当前状态与结果 |
| `POST /runs/{id}/cancel` | 请求停止正在运行的对话任务 |
| `POST /runs/{id}/confirm` | 提交高危工具审批结果（请求体含 `confirmationId` 与 `decision`，切勿自动重试） |
| `GET /runs/{id}/citations/{citation}/preview` | 校验当前用户权限后，预览回答引用的文档片段或业务快照 |
| `GET /runs/{runId}/artifacts/{artifactId}/content` | 下载平台托管生成的 PDF 文件附件 |
| `GET /runs/{id}/events` / `GET /runs/{id}/stream` | 订阅 SSE 或原生流式事件 |
| `GET /streaming/capabilities` | 查询当前服务端开放的流式能力 |

### 进行中追问、摘要与表单交互

| 方法与路径 | 作用 |
| --- | --- |
| `GET /follow-ups/capabilities` | 查询服务端支持的追问模式（当前返回 `["QUEUE", "STEER"]` 与 `maxItems: 32`） |
| `GET /conversations/{id}/follow-ups` | 查询当前会话的排队追问状态（最大读取 4MiB） |
| `POST /conversations/{id}/follow-ups` | 提交排队追问（`QUEUE`）或即时引导（`STEER`），成功返回 `202`，需带 `Idempotency-Key` |
| `PATCH /conversations/{id}/follow-ups/{inputId}` | 编辑尚未执行的排队追问（请求体需带当前 `revision`） |
| `DELETE /conversations/{id}/follow-ups/{inputId}` | 撤回尚未执行的排队追问（请求头需带 `If-Match` 修订号） |
| `POST /conversations/{id}/follow-ups/control` | 控制追问队列：`PAUSE`（暂停）、`RESUME`（恢复）、`STOP`（停止） |
| `GET /conversations/{id}/summary` | 读取已保存的会话摘要（不调用大模型） |
| `POST /conversations/{id}/summary` | 异步触发生成会话摘要（返回 `202`，需带 `Idempotency-Key`） |
| `POST /conversations/{id}/suggestions` | 异步生成下一步提问建议（可选传 `count`，默认 3） |
| `POST /conversations/{id}/title/generate` | 异步生成会话标题（传 `overwrite: true` 才会覆盖手工改过的标题） |
| `GET /conversations/{id}/metadata-operations/{operationId}` | 查询摘要、标题或推荐问题的异步生成结果 |
| `POST /conversations/{id}/inputs/{inputId}/answer` | 提交交互式表单或问卷的回答（返回 `202`） |
| `POST /conversations/{id}/inputs/{inputId}/cancel` | 取消待回答的表单或问卷 |

> **请求体约定**：追问、摘要、标题、推荐问题、归档、恢复与取消待回答输入的请求体都需要带上 `"protocolVersion": "1.0"`。提交 `QUEUE` 追问时不能传 `runId`；提交 `STEER` 即时引导时必须传目标 `runId`，且不能更改 `agentId` 或 `uiCapabilities`。

完整字段定义见 [HTTP 接口参考](../参考资料/HTTP接口/README.md)。

---

## 4. 统一错误格式与常见错误码

业务后端网关会屏蔽底层堆栈与敏感细节，对外统一返回如下错误结构：

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "SDK request could not be completed"
  }
}
```

| HTTP 状态码 | 错误码（`error.code`） | 常见原因 |
| --- | --- | --- |
| `400` | `INVALID_REQUEST` | JSON 格式错误、字段缺失、参数超范围或 `protocolVersion` 非法 |
| `401` | `UNAUTHENTICATED` | 用户未登录、登录态失效，或把令牌拼在了 URL 查询参数里 |
| `403` | `PERMISSION_DENIED` | 传入了不匹配的 `appId`，或原权限框架拒绝了当前用户的操作 |
| `403` | `ORIGIN_REJECTED` | 跨域请求的 `Origin` 不在后端允许白名单内 |
| `403` | `CSRF_REQUIRED` | Cookie 写请求缺少有效的 CSRF 校验头或同源校验头 |
| `412` | `REVISION_MISMATCH` | 并发修改排队追问时 `revision` / `If-Match` 过期或格式非法 |
| `429` | `QUOTA_EXCEEDED` | 活跃流式连接数达到上限，或触发了应用配额限制 |
| `503` | `UPSTREAM_UNAVAILABLE` | 后端网关已关闭、流线程池不可用或下游服务暂时不可达 |

> **重试提醒**：即使响应中包含 `retryable: true`，也**不要**对发消息、提交审批、调用写操作工具等写请求做静默自动重试；必须先查询原任务状态，确认未执行后再由用户决定是否重试。

更多错误码与排障方式见 [公共错误码](../参考资料/公共错误码.md) 与 [错误与常见问题](../参考资料/错误与常见问题.md)。
