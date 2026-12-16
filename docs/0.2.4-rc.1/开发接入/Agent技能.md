---
title: Agent 技能与 AI 接入
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 用 AI 助手接入启澜

不需要先配置 MCP、也不用手动下载压缩包。直接**复制下面这段话发给你的 AI 编程助手**（Claude Code、Cursor、Codex、Windsurf 等），它会自动拉取启澜 **0.2.4-rc.1** 官方规范、检查你的项目环境并完成接入与自检。

## 复制这段话给你的 Agent，立即使用

::: code-group

```text [一键通用接入（推荐）]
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

```text [仅后端接入（Java / Kotlin）]
请帮我将当前后端项目接入启澜（SparkTide）0.2.4-rc.1。

1. 设置环境变量 SPARKTIDE_DOCS_INDEX_URL=https://sparktide.stdev.fun/mcp-index.json 后，运行 `npx -y @sparktide/docs-mcp doc 后端接入` 和 `npx -y @sparktide/docs-mcp doc 身份与权限` 确认准确注解、配置与依赖坐标（`fun.stdev.sparktide:*:0.2.4-rc.1`）。
2. 检查我项目的 Java / Spring Boot 版本（Java 17/Boot 3.5.7 或 4.0.8（宿主提供 Spring MVC） 用 `sdk-spring-boot-starter`，Java 8/Boot 2.6.6 用 `sdk-spring-boot2-starter`，不可混用），并按需补充模型适配器依赖。
3. 复用我现有的 Service、登录校验和数据权限，不要另起服务或绕过鉴权；平台密钥和模型密钥只通过配置/环境变量注入。
4. 完成后运行 `npx -y @sparktide/docs-mcp doctor --dir .` 并编译验证，汇报结果与联调步骤。
```

```text [仅前端接入（React / Vue）]
请帮我将当前前端项目接入启澜（SparkTide）0.2.4-rc.1 聊天面板。

1. 设置环境变量 SPARKTIDE_DOCS_INDEX_URL=https://sparktide.stdev.fun/mcp-index.json 后，运行 `npx -y @sparktide/docs-mcp doc 前端接入` 确认对应框架（React / Vue 3 / Vue 2 / 原生 JS）的入口和样式导入方式。
2. 安装同版本 `0.2.4-rc.1` 的 `@sparktide/frontend-sdk` 与对应 UI 包，客户端只连业务后端 `/api/ai`，不要直连平台管理端口，也不要在前端放平台密钥。
3. 复用当前项目登录态，并写好退出登录、切换账号时的状态清理（`identityKey` 或 `reset()`）与卸载释放逻辑。
4. 完成后运行 `npx -y @sparktide/docs-mcp doctor --dir .` 并执行类型检查/构建验证。
```

```text [排障与项目自检]
请帮我排查当前项目接入启澜（SparkTide）0.2.4-rc.1 时遇到的问题。

1. 设置环境变量 SPARKTIDE_DOCS_INDEX_URL=https://sparktide.stdev.fun/mcp-index.json 后，运行 `npx -y @sparktide/docs-mcp doctor --dir . --platform-url http://127.0.0.1:9296` 检查依赖、配置与平台连通性。
2. 如日志中有具体错误码（如 `COMMIT_OUTCOME_UNKNOWN`、`409`、`403`），运行 `npx -y @sparktide/docs-mcp error <错误码>` 查询官方处置红线；涉及接口或 SSE 事件时用 `api` / `event` 子命令核对字段。
3. 先给出根因分析与最小修复方案，不要擅自放宽权限、自动重放未知结果写入或更换幂等键。
```

:::

> **为什么一段话就能直接用？**
> 文档 MCP 包 `@sparktide/docs-mcp` 按自身节奏独立发布，不跟随产品版本号。本站为 `0.2.4-rc.1` 提供与产品版本一致的离线索引（`/mcp-index.json`）和离线 Skills：设置 `SPARKTIDE_DOCS_INDEX_URL` 后读在线索引，索引不可达时 CLI 会回退到包内自带的旧版索引；需要完全离线时请用下方 `0.2.4-rc.1` Skills。

---

## 进阶：长期集成方式（可选）

如果你会在多个项目里频繁使用启澜，也可以把下面的任意一种方式配到你的工具里，以后连提示词都不用每次粘贴。

### 方式 A：配置文档 MCP Server（`npx` stdio）

配置一次后，你在日常对话里直接提启澜需求，Agent 会自动静默查文档、接口、事件和错误码，请在 MCP 进程中设置在线索引地址。

- **Claude Code**：
  ```bash
  claude mcp add --env SPARKTIDE_DOCS_INDEX_URL=https://sparktide.stdev.fun/mcp-index.json sparktide-docs -- npx -y @sparktide/docs-mcp
  ```
- **Cursor / Windsurf / Antigravity**（`mcp.json`）：
  ```json
  {
    "mcpServers": {
      "sparktide-docs": {
        "command": "npx",
        "env": { "SPARKTIDE_DOCS_INDEX_URL": "https://sparktide.stdev.fun/mcp-index.json" },
        "args": ["-y", "@sparktide/docs-mcp"]
      }
    }
  }
  ```
- **Codex**（`~/.codex/config.toml`）：
  ```toml
  [mcp_servers.sparktide-docs]
  command = "npx"
  env = { SPARKTIDE_DOCS_INDEX_URL = "https://sparktide.stdev.fun/mcp-index.json" }
  args = ["-y", "@sparktide/docs-mcp"]
  ```

<details>
<summary>查看内置的 5 个 MCP 工具与 CLI 命令速查</summary>

**MCP 工具**：
- `search_docs`：全文检索文档、接口、事件与错误码
- `get_doc`：读取指定文档的完整纯文本 Markdown
- `get_api_endpoint`：查询 HTTP 接口详情（含展开后的请求体与响应字段树）
- `get_event_schema`：查询全部 20 种 SSE 事件的 `data` 字段结构与示例 JSON
- `lookup_error_code`：查询公共错误码含义与处置红线

**CLI 命令**（均支持 `--json` 输出）：
```bash
export SPARKTIDE_DOCS_INDEX_URL=https://sparktide.stdev.fun/mcp-index.json
npx @sparktide/docs-mcp search "Spring Boot 2"
npx @sparktide/docs-mcp doc 后端接入
npx @sparktide/docs-mcp api "/runs/{id}/confirm"
npx @sparktide/docs-mcp event tool.completed
npx @sparktide/docs-mcp error COMMIT_OUTCOME_UNKNOWN
npx @sparktide/docs-mcp doctor --dir . --platform-url http://127.0.0.1:9296
```

</details>

---

### 方式 B：`llms.txt` 与 Context7（零安装）

- **轻量导航索引**：[/llms.txt](/llms.txt)
- **全量纯文本文档**：[/llms-full.txt](/llms-full.txt)（已展开全部 HTTP 接口和事件字段树）
- **结构化 JSON 索引**：[/mcp-index.json](/mcp-index.json)
- **Context7**：文档仓库根目录已内置 `context7.json` 规则配置，已启用 Context7 的工具可直接检索。

---

### 方式 C：离线 Agent Skills 压缩包（适合完全隔离内网）

如果你在无法访问 npm 的隔离内网环境中开发，或习惯把 Skill 目录放进项目的 `.claude/skills/` / `.agents/skills/` / `.cursor/skills/`，可以直接下载离线合集：

[下载全部 4 个 Skills 合集（ZIP）](/版本/0.2.4-rc.1/sparktide-agent-skills-0.2.4-rc.1.zip) · [SHA-256 校验](/版本/0.2.4-rc.1/sparktide-agent-skills-0.2.4-rc.1.zip.sha256.txt)

| Skill | 适用场景 | 单独下载 |
| --- | --- | --- |
| `sparktide-backend` | Java / Kotlin 后端接入：选依赖、声明智能体与工具、复用登录与权限 | [ZIP](/版本/0.2.4-rc.1/sparktide-backend-skill-0.2.4-rc.1.zip) · [SHA-256](/版本/0.2.4-rc.1/sparktide-backend-skill-0.2.4-rc.1.zip.sha256.txt) |
| `sparktide-frontend` | React、Vue 3、Vue 2 或原生 JS/TS 页面接入聊天面板与自定义卡片 | [ZIP](/版本/0.2.4-rc.1/sparktide-frontend-skill-0.2.4-rc.1.zip) · [SHA-256](/版本/0.2.4-rc.1/sparktide-frontend-skill-0.2.4-rc.1.zip.sha256.txt) |
| `sparktide-models` | 配置模型供应商、模型注解、OpenAI 兼容网关与 HTTP 传输参数 | [ZIP](/版本/0.2.4-rc.1/sparktide-models-skill-0.2.4-rc.1.zip) · [SHA-256](/版本/0.2.4-rc.1/sparktide-models-skill-0.2.4-rc.1.zip.sha256.txt) |
| `sparktide-troubleshooting` | 根据 HTTP 状态码、错误码与日志快速排查认证、工具、流式等问题 | [ZIP](/版本/0.2.4-rc.1/sparktide-troubleshooting-skill-0.2.4-rc.1.zip) · [SHA-256](/版本/0.2.4-rc.1/sparktide-troubleshooting-skill-0.2.4-rc.1.zip.sha256.txt) |

相关参考：[后端 SDK](../参考资料/后端SDK.md) · [前端 SDK](../参考资料/前端SDK.md) · [公共错误码](../参考资料/公共错误码.md)。
