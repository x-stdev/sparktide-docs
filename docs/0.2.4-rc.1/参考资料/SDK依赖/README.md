---
title: SDK 依赖
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# SDK 依赖索引

按业务技术栈快速直达对应的 SDK 深度指南。全部制品版本均为 **`0.2.4-rc.1`**，后端坐标组为 `fun.stdev.sparktide`（Maven Central），前端包为 `@sparktide/*`（npm registry），均可直接安装。

## 后端 SDK（Java / Kotlin）

稳定入口见 [后端 SDK 总览](../后端SDK.md)，深度指南按场景分为三篇：

| 专题指南 | 涵盖模块（`fun.stdev.sparktide`） | 适合什么时候看 |
| --- | --- | --- |
| [核心与 Spring Boot](./核心与SpringBoot.md) | `sdk-spring-boot-starter`、`sdk-spring-boot2-starter`、`sdk-kotlin`、`sdk-java`、`sdk-java8` | 选型 Java 17/8、Spring Boot 3、4 / Boot 2 配置、CI 原子发版、Kotlin 协程与 `PlatformClient` |
| [模型与适配器](./模型与适配器.md) | `sdk-model-openai-compatible`、`sdk-model-deepseek`、`sdk-model-openai`、`sdk-model-ollama`、`sdk-model-opencode-go`、`sdk-model-spi`、`sdk-model-http` | 配置 5 家厂商/兼容网关模型、`@AiProvider` / `@AiModel` / `@Agent` 全参数与超时并发调优 |
| [文档与 GraphQL 扩展](./文档与GraphQL扩展.md) | `sdk-document-pdf`、`sdk-document-spi`、`sdk-query-graphql` | 让业务工具生成 PDF 报告，或把只读 GraphQL 查询直接暴露给 AI |

## 前端 SDK（React / Vue / JS）

稳定入口见 [前端 SDK 总览](../前端SDK.md)，深度指南按功能包分为三篇：

| 专题指南 | 涵盖包名（`@sparktide/*@0.2.4-rc.1`） | 适合什么时候看 |
| --- | --- | --- |
| [前端核心](./前端核心.md) | `@sparktide/frontend-sdk` | 配置 `createClient` 与三种认证、`identityKey` 隔离、`AiClient` / `RunHandle` / `ChatStore` API、`defineAiComponent` 卡片契约与错误处理 |
| [聊天界面（基础 / 大屏）](./基础界面.md) | `@sparktide/ui-basic`、`@sparktide/ui-dashboard` | 同一套 14 个聊天组件与属性，按办公/大屏两套皮肤选择；含主题变量、插槽与同状态换肤 |
| [通用展示组件](./通用展示组件.md) | `@sparktide/ai-components` | 启用 4 组 `3.0.0` 通用合同与 52 种 GenUI 节点、配置 Vite `genuiAssets()` 引擎资产托管及表单/问卷回传 |
