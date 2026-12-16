---
title: "快速开始"
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 快速开始

## 最快方式：复制这段话给你的 AI 助手，立即接入

如果你使用 Claude Code、Cursor、Codex、Windsurf 等 AI 编程助手，不用自己翻文档或配 MCP，直接复制下面这段话发给它，它会自动读取启澜 **0.2.4-rc.1** 官方规范、检查你的项目环境并完成接入与自检：

```text
请帮我将当前项目接入启澜（SparkTide）0.2.4-rc.1。

执行要求：
1. 先将环境变量 SPARKTIDE_DOCS_INDEX_URL 设为 https://sparktide.stdev.fun/mcp-index.json，再通过命令行运行 `npx -y @sparktide/docs-mcp doc 接入总览`（以及按需运行 `search` / `doc` / `api` / `event` / `error`）查阅启澜 0.2.4-rc.1 官方文档。请核对返回文档中的产品版本，离线索引回退到旧版时改读 https://sparktide.stdev.fun/0.2.4-rc.1/README.html 或使用 0.2.4-rc.1 Skills。
2. 先检查当前项目的真实技术栈（Java / Spring Boot 或 React / Vue 版本、构建工具、现有登录与数据权限方式），沿用现有架构，不要凭空猜测或替换框架。
3. 严格使用 0.2.4-rc.1 正式制品：
   - 后端 Maven Central 坐标为 `fun.stdev.sparktide:*:0.2.4-rc.1`（Java 包名 `dev.sparktide.sdk.*`），Java 17/Boot 3.5.7 或 4.0.8（宿主提供 Spring MVC） 与 Java 8/Boot 2 核心不可混用；
   - 前端 npm 包为 `@sparktide/frontend-sdk`、`@sparktide/ui-basic`、`@sparktide/ui-dashboard`、`@sparktide/ai-components`（均 0.2.4-rc.1）；
   - 启澜底座容器镜像为 `sparktide-platform:0.2.4-rc.1`（默认端口 `9296`）。
4. 安全红线：浏览器只访问业务后端 `/api/ai`，平台密钥留在后端；完全复用当前用户登录态与数据权限；不要索要或硬编码真实密钥。
5. 完成后先运行 `npx -y @sparktide/docs-mcp doctor --dir .` 做接入自检，再按项目原构建流程编译验证，最后列出改动清单、验证结果和最小联调步骤。
```

> 更多按场景拆分的提示词、长期 MCP 配置与离线 Skills 下载，见 [用 AI 助手接入启澜](../开发接入/Agent技能.md)。

---

## 手动上手：4 步跑通第一个助手

如果你希望亲自了解并一步步接入，按下面 4 步即可从零跑通第一个嵌入现有系统的 AI 助手。已经部署好平台服务的团队，可以直接跳到第 3 步。

| 步骤 | 阅读内容 | 看完你能做到什么 |
| --- | --- | --- |
| **第 1 步** | [认识启澜](认识启澜.md) | 看清启澜解决哪 4 个核心痛点、只懂 4 个产品概念，并通过交互式流程图看懂全貌 |
| **第 2 步** | [整体组成](整体组成.md) | 明确前端、后端、启澜平台与控制台各自负责什么（以及为什么平时不用开控制台） |
| **第 3 步** | [版本与获取](版本与获取.md) | 确认 `0.2.4-rc.1` 配套制品版本，避免平台与 SDK 版本错配 |
| **第 4 步** | [运行第一个助手](运行第一个助手.md) | 一次性开通应用 → 后端写 3 个注解 → 前端放 `<ChatPanel />`，完成首轮对话验收 |

跑通基础对话后，你可以按需逐步增强能力：
- 想让 AI 查数据库或执行业务操作 → [业务工具](../能力指南/业务工具.md)
- 想让 AI 查企业制度和手册并给出引用 → [知识问答](../能力指南/知识问答.md)
- 想查完整字段与 SDK 参数 → [参考资料](../参考资料/README.md)
