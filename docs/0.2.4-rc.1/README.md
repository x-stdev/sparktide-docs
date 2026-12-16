---
title: "启澜 0.2.4-rc.1 文档"
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 启澜 0.2.4-rc.1 文档

**把 AI 助手安全地装进你现有的业务系统。**

不需要重写登录和权限，不需要把业务数据库迁到外部平台，也不用从零拼接流式对话、工具调用、人工审批和预算防线——后端加几个注解，前端放一个组件，你的系统就拥有了可控的企业级 AI 助手。

> 当前文档对应启澜 **0.2.4-rc.1 本地预发布**（含平台服务、后端 SDK、前端 SDK 与配套 UI 组件）。它是破坏性预发布，未公开发布到 GHCR、Maven Central 或 npm registry，制品保存在本机发布目录与本机仓库。

## 复制这段话给你的 AI 助手，立即接入

如果你使用 Claude Code、Cursor、Codex、Windsurf 等 AI 编程助手，不用先翻文档或配 MCP，直接把下面这段话发给它，即可自动查阅启澜 **0.2.4-rc.1** 官方规范并完成接入与自检：

```text
请帮我将当前项目接入启澜（SparkTide）0.2.4-rc.1。

执行要求：
1. 先将环境变量 SPARKTIDE_DOCS_INDEX_URL 设为 https://sparktide.stdev.fun/mcp-index.json，再通过命令行运行 `npx -y @sparktide/docs-mcp doc 接入总览`（以及按需运行 `search` / `doc` / `api` / `event` / `error`）查阅启澜 0.2.4-rc.1 官方文档。请核对返回文档中的产品版本，离线索引回退到旧版时改读 https://sparktide.stdev.fun/0.2.4-rc.1/README.html 或使用 0.2.4-rc.1 Skills。
2. 先检查当前项目的真实技术栈（Java / Spring Boot 或 React / Vue 版本、构建工具、现有登录与数据权限方式），沿用现有架构，不要凭空猜测或替换框架。
3. 严格使用本次 0.2.4-rc.1 本地预发布制品：
   - 后端本机 Maven 仓库坐标为 `fun.stdev.sparktide:*:0.2.4-rc.1`（Java 包名 `dev.sparktide.sdk.*`），Java 17/Boot 3.5.7 或 4.0.8（宿主提供 Spring MVC） 与 Java 8/Boot 2 核心不可混用；
   - 前端本地 tarball 包为 `@sparktide/frontend-sdk`、`@sparktide/ui-basic`、`@sparktide/ui-dashboard`、`@sparktide/ai-components`（均 0.2.4-rc.1）；
   - 启澜本地基础镜像为 `sparktide-platform:0.2.4-rc.1`（默认端口 `9296`）。
4. 安全红线：浏览器只访问业务后端 `/api/ai`，平台密钥留在后端；完全复用当前用户登录态与数据权限；不要索要或硬编码真实密钥。
5. 完成后先运行 `npx -y @sparktide/docs-mcp doctor --dir .` 做接入自检，再按项目原构建流程编译验证，最后列出改动清单、验证结果和最小联调步骤。
```

> 更多场景提示词、MCP 长期配置与离线 Skills 下载，见 [用 AI 助手接入启澜](开发接入/Agent技能.md)。

<DocsPortal section="start" />

## 按你的角色直接开始

| 你的角色 | 推荐第一站 | 你将获得什么 |
| --- | --- | --- |
| **技术主管 / 架构师** | [认识启澜](快速开始/认识启澜.md) | 3 分钟看懂启澜解决什么问题、与直调大模型 API 的差别、安全与边界 |
| **后端开发（Java / Kotlin）** | [后端接入](开发接入/后端接入.md) | 用注解把现有 Service 变成 AI 可安全调用的业务工具，完全复用原登录权限 |
| **前端开发（React / Vue）** | [前端接入](开发接入/前端接入.md) | 一行接入 `<ChatPanel />`，开箱获得流式回答、卡片渲染、引用预览与原位审批 |
| **运维 / 平台管理员** | [控制台操作](控制台操作/README.md) | 了解「首次开通一次、平时不用管、出事再介入」的极简运维方式 |
| **私有化部署工程师** | [部署运维](部署运维/README.md) | Docker 单镜像部署、环境变量、升级备份与排障 |
| **接口与排错速查** | [参考资料](参考资料/README.md) | SDK 模块坐标、HTTP 接口、事件协议、常见错误与能力边界 |

## 版本与扩展资料

- [版本与获取](快速开始/版本与获取.md) · [版本与兼容性](参考资料/版本与兼容性.md) · [更新日志](参考资料/更新日志.md)
- [后端 SDK 参考](参考资料/后端SDK.md) · [前端 SDK 参考](参考资料/前端SDK.md) · [Agent 技能包](开发接入/Agent技能.md)
