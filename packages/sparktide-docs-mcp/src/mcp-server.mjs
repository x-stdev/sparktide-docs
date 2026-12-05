import readline from 'node:readline'
import {
  findDoc,
  findEndpoints,
  findEvent,
  formatEndpointMarkdown,
  formatErrorsMarkdown,
  formatEventMarkdown,
  loadIndex,
  lookupErrors,
  searchDocs
} from './index-store.mjs'

const SERVER_INFO = {
  name: '@sparktide/docs-mcp',
  version: '0.2.0'
}

const TOOLS = [
  {
    name: 'search_docs',
    description: '在启澜（SparkTide 0.2.0）官方文档、HTTP 接口、SSE 事件和公共错误码中按关键词检索，返回排序后的摘要与路径。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '检索关键词，如 "Spring Boot 2"、"工具确认"、"9296"、"SSE"' },
        category: {
          type: 'string',
          enum: ['all', 'doc', 'endpoint', 'event', 'error'],
          description: '限定搜索范围，默认 all'
        },
        limit: { type: 'integer', description: '返回条数上限（1-25），默认 8' }
      },
      required: ['query']
    }
  },
  {
    name: 'get_doc',
    description: '按文档路径或中文标题读取启澜 0.2.0 指定页面的完整纯文本 Markdown（已展开接口与事件字段树）。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '文档相对路径或标题，如 "开发接入/后端接入.md" 或 "后端接入"' }
      },
      required: ['path']
    }
  },
  {
    name: 'get_api_endpoint',
    description: '查询启澜 0.2.0 的 HTTP 接口详情（路径、方法、请求参数、展开后的请求体和响应字段树及示例 JSON）。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '接口路径、方法或关键词，如 "POST /chat"、"/runs/{id}/confirm" 或 "取消运行"' },
        limit: { type: 'integer', description: '最多返回的接口数量，默认 3' }
      },
      required: ['query']
    }
  },
  {
    name: 'get_event_schema',
    description: '查询启澜 0.2.0 的 SSE 事件协议字段结构与示例 JSON；不传 eventType 时返回全部 20 种事件列表。',
    inputSchema: {
      type: 'object',
      properties: {
        eventType: { type: 'string', description: '事件名，如 "tool.completed"、"citation.created"、"confirmation.required"' }
      }
    }
  },
  {
    name: 'lookup_error_code',
    description: '按错误码、HTTP 状态码或关键词查询启澜 0.2.0 公共错误码的含义与处置红线。',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: '错误码或关键词，如 "COMMIT_OUTCOME_UNKNOWN"、"409"、"幂等"' },
        limit: { type: 'integer', description: '最多返回条数，默认 5' }
      },
      required: ['code']
    }
  }
]

function writeMessage(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n')
}

function sendResult(id, result) {
  writeMessage({ jsonrpc: '2.0', id, result })
}

function sendError(id, code, message) {
  writeMessage({ jsonrpc: '2.0', id, error: { code, message } })
}

function textResult(text, isError = false) {
  return {
    content: [{ type: 'text', text }],
    ...(isError ? { isError: true } : {})
  }
}

async function handleToolCall(name, args = {}) {
  const index = await loadIndex()

  switch (name) {
    case 'search_docs': {
      const hits = searchDocs(index, args.query, { category: args.category, limit: args.limit ?? 8 })
      if (!hits.length) return textResult(`未找到与 "${args.query}" 相关的文档或接口。`)
      const lines = hits.map((h, i) => `${i + 1}. [${h.type}] **${h.title}** (\`${h.id}\` · ${h.section})\n   ${h.snippet}`)
      return textResult(lines.join('\n\n'))
    }

    case 'get_doc': {
      const doc = findDoc(index, args.path)
      if (!doc) return textResult(`未找到文档 "${args.path}"。请先使用 search_docs 查找准确路径。`, true)
      return textResult(`# ${doc.title}\n路径：\`${doc.path}\`\n\n${doc.content}`)
    }

    case 'get_api_endpoint': {
      const eps = findEndpoints(index, args.query, Math.min(Number(args.limit) || 3, 10))
      if (!eps.length) return textResult(`未找到匹配 "${args.query}" 的 HTTP 接口。`)
      return textResult(eps.map(formatEndpointMarkdown).join('\n\n---\n\n'))
    }

    case 'get_event_schema': {
      if (!args.eventType?.trim()) {
        const list = index.events.map(e => `- \`${e.event}\`：${(e.nodes || []).map(n => n.name).join(', ')}`).join('\n')
        return textResult(`启澜 0.2.0 全部 ${index.events.length} 种 SSE 事件：\n\n${list}`)
      }
      const ev = findEvent(index, args.eventType)
      if (!ev) {
        const names = index.events.map(e => e.event).join(', ')
        return textResult(`未找到事件 "${args.eventType}"。可用事件：${names}`, true)
      }
      return textResult(formatEventMarkdown(ev))
    }

    case 'lookup_error_code': {
      const errs = lookupErrors(index, args.code, Math.min(Number(args.limit) || 5, 15))
      return textResult(formatErrorsMarkdown(errs))
    }

    default:
      return textResult(`未知工具：${name}`, true)
  }
}

async function handleRequest(req) {
  const { id, method, params } = req
  // 通知消息没有 id，不需要回复
  if (id === undefined || id === null) return

  try {
    switch (method) {
      case 'initialize': {
        const protocolVersion = params?.protocolVersion || '2024-11-05'
        sendResult(id, {
          protocolVersion,
          capabilities: {
            tools: {},
            resources: {}
          },
          serverInfo: SERVER_INFO
        })
        return
      }

      case 'ping':
        sendResult(id, {})
        return

      case 'tools/list':
        sendResult(id, { tools: TOOLS })
        return

      case 'tools/call': {
        const result = await handleToolCall(params?.name, params?.arguments)
        sendResult(id, result)
        return
      }

      case 'resources/list': {
        const index = await loadIndex()
        const resources = [
          {
            uri: 'sparktide://llms.txt',
            name: `SparkTide ${index.meta.version} 文档导航`,
            mimeType: 'text/markdown'
          },
          ...index.docs.map(d => ({
            uri: `sparktide://docs/${encodeURI(d.path)}`,
            name: `${d.section} / ${d.title}`,
            description: d.summary || undefined,
            mimeType: 'text/markdown'
          }))
        ]
        sendResult(id, { resources })
        return
      }

      case 'resources/read': {
        const uri = String(params?.uri || '')
        const index = await loadIndex()
        if (uri === 'sparktide://llms.txt') {
          const text = index.docs.map(d => `- [${d.title}](sparktide://docs/${encodeURI(d.path)})：${d.summary}`).join('\n')
          sendResult(id, { contents: [{ uri, mimeType: 'text/markdown', text }] })
          return
        }
        if (uri.startsWith('sparktide://docs/')) {
          const rel = decodeURI(uri.slice('sparktide://docs/'.length))
          const doc = findDoc(index, rel)
          if (!doc) {
            sendError(id, -32002, `Resource not found: ${uri}`)
            return
          }
          sendResult(id, { contents: [{ uri, mimeType: 'text/markdown', text: doc.content }] })
          return
        }
        sendError(id, -32002, `Unknown resource URI: ${uri}`)
        return
      }

      default:
        sendError(id, -32601, `Method not found: ${method}`)
    }
  } catch (err) {
    sendError(id, -32603, err?.message || String(err))
  }
}

export function startMcpStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
  rl.on('line', async line => {
    const trimmed = line.trim()
    if (!trimmed) return
    let req
    try {
      req = JSON.parse(trimmed)
    } catch {
      sendError(null, -32700, 'Parse error')
      return
    }
    await handleRequest(req)
  })
}
