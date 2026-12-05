# @sparktide/docs-mcp

启澜（SparkTide）**0.2.0** 官方文档 **MCP Server（stdio）** 与 **开发者 CLI**。

- **零第三方运行时依赖**：基于 Node.js 18+ 原生模块实现，`npx` 秒级启动。
- **开箱离线可用**：内置 0.2.0 完整结构化索引（60 篇文档、181 个 HTTP 接口、20 种 SSE 事件、272 个公共错误码），国内网络及企业内网环境均可稳定运行。
- **一包两用**：无参数启动即进入 MCP stdio 模式；传入子命令即作为命令行检索与项目诊断工具。

## 1. 作为 MCP Server 接入 AI 编程助手

### Claude Code

```bash
claude mcp add sparktide-docs -- npx -y @sparktide/docs-mcp
```

### Cursor / Windsurf / Antigravity

在 MCP 配置文件（如 `mcp.json`）中加入：

```json
{
  "mcpServers": {
    "sparktide-docs": {
      "command": "npx",
      "args": ["-y", "@sparktide/docs-mcp"]
    }
  }
}
```

### Codex

在 `~/.codex/config.toml` 中加入：

```toml
[mcp_servers.sparktide-docs]
command = "npx"
args = ["-y", "@sparktide/docs-mcp"]
```

### 提供的 MCP 工具

| 工具名 | 说明 |
| --- | --- |
| `search_docs` | 全文检索文档、HTTP 接口、事件与错误码 |
| `get_doc` | 按路径或标题读取指定文档的完整纯文本 Markdown |
| `get_api_endpoint` | 查询 HTTP 接口详情（路径、参数、展开后的请求体与响应字段树） |
| `get_event_schema` | 查询 20 种 SSE 事件的 `data` 字段结构与示例 JSON |
| `lookup_error_code` | 查询公共错误码的 HTTP 状态、分类、含义与处置红线 |

## 2. 作为 CLI 使用（适合终端查文档与 Agent 自检）

```bash
# 搜索文档
npx @sparktide/docs-mcp search "Spring Boot 2"

# 查看单篇文档
npx @sparktide/docs-mcp doc 后端接入

# 查询 HTTP 接口
npx @sparktide/docs-mcp api "/runs/{id}/confirm"

# 查询 SSE 事件结构（不传参数则列出全部 20 种事件）
npx @sparktide/docs-mcp event tool.completed

# 查询错误码
npx @sparktide/docs-mcp error COMMIT_OUTCOME_UNKNOWN

# 诊断当前项目接入配置（支持 --json 供 Agent 解析，--platform-url 探测 9296 端口）
npx @sparktide/docs-mcp doctor --dir . --platform-url http://127.0.0.1:9296
```

## 3. 可选环境变量

- `SPARKTIDE_DOCS_INDEX_URL`：指定远程 `mcp-index.json` 地址（如你的文档站 `/mcp-index.json`）；拉取失败时自动回退到内置离线索引。
