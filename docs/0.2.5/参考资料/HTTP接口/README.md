---
title: "HTTP 接口"
productVersion: "0.2.5"
updated: "2026-12-19"
---

# HTTP 接口


::: warning 接口开放范围说明
本页基于当前版本的 OpenAPI 规范生成，包含部分预留接口；哪些能力已在当前版本开放请以[能力与限制](../能力与限制.md)为准。完整错误码说明见[公共错误码](../公共错误码.md)。
:::

当前文档对应启澜平台 **0.2.5**（HTTP 协议版本 `1.0.0`）。所有接口页面均已支持**参数与响应结构内联展开**及**响应状态码标签页切换**，无需跳转即可完整查看字段与示例 JSON。

## 按场景查阅

- [治理与运维](治理与运维.md)
- [身份与应用](身份与应用.md)
- [能力与知识](能力与知识.md)
- [聊天与任务](聊天与任务.md)
- [业务聊天接口](业务聊天接口.md)

## 错误码参考

每个接口的响应标签页已直接附带对应状态码的常见错误与处理建议；完整错误码与领域错误索引见[公共错误码](../公共错误码.md)。

## 下载 OpenAPI 与 Schema 文件

- [openapi.json](/版本/0.2.5/openapi.json)
- [business-chat.openapi.json](/版本/0.2.5/business-chat.openapi.json)
- [agent-event.schema.json](/版本/0.2.5/agent-event.schema.json)
- [agent-event-v2.schema.json](/版本/0.2.5/agent-event-v2.schema.json)
- [knowledge-callback.schema.json](/版本/0.2.5/knowledge-callback.schema.json)
- [remote-model.schema.json](/版本/0.2.5/remote-model.schema.json)

## 调用前注意

1. 浏览器只调用业务后端聊天网关（`/api/ai`）；平台接口供后端与受控运维客户端调用。
2. 身份校验始终由认证层决定，请求体中的 `appId` 或 `context` 不能代替权限。
3. 写操作请携带并保留 `Idempotency-Key`；结果未确认时先查询原状态，不要盲目重试。
4. HTTP 返回 200 / 202 仅表示任务已受理，最终结果请以流式事件或任务终态为准。
