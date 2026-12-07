---
title: SDK 依赖
productVersion: "0.2.1"
updated: "2026-12-05"
---

# SDK 依赖索引

按业务技术栈快速直达对应的 SDK 深度指南。全部制品版本均为 **`0.2.1`**，后端坐标组为 `fun.stdev.sparktide`（Maven Central），前端包为 `@sparktide/*`（npm registry），均可直接安装。

## 后端 SDK（Java / Kotlin）

稳定入口见 [后端 SDK 总览](../后端SDK.md)，深度指南按场景分为三篇：

| 专题指南 | 涵盖模块（`fun.stdev.sparktide`） | 适合什么时候看 |
| --- | --- | --- |
| [核心与 Spring Boot](./核心与SpringBoot.md) | `sdk-spring-boot-starter`、`sdk-spring-boot2-starter`、`sdk-kotlin`、`sdk-java`、`sdk-java8` | 选型 Java 17/8、Spring Boot 3、4 / Boot 2 配置、CI 原子发版、Kotlin 协程与 `PlatformClient` |
| [模型与适配器](./模型与适配器.md) | `sdk-model-openai-compatible`、`sdk-model-deepseek`、`sdk-model-openai`、`sdk-model-ollama`、`sdk-model-opencode-go`、`sdk-model-spi`、`sdk-model-http` | 配置 5 家厂商/兼容网关模型、`@AiProvider` / `@AiModel` / `@Agent` 全参数与超时并发调优 |
| [文档与 GraphQL 扩展](./文档与GraphQL扩展.md) | `sdk-document-pdf`、`sdk-document-spi`、`sdk-query-graphql` | 让业务工具生成 PDF 报告，或把只读 GraphQL 查询直接暴露给 AI |

## 前端 SDK（React / Vue / JS）

稳定入口见 [前端 SDK 总览](../前端SDK.md)：

| 章节 | 包名（`@sparktide/*@0.2.1`） | 何时加入 |
| --- | --- | --- |
| [前端核心](./前端核心.md) | `@sparktide/frontend-sdk` | 任何业务页面（核心客户端与框架状态） |
| [基础界面](./基础界面.md) | `@sparktide/ui-basic` | 标准办公聊天界面 |
| [大屏界面](./大屏界面.md) | `@sparktide/ui-dashboard` | 数据大屏界面（不与基础样式叠用） |
| [通用展示组件](./通用展示组件.md) | `@sparktide/ai-components` | 可选的通用展示卡片、表单与问卷组件 |
