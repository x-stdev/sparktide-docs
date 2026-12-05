#!/usr/bin/env node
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
} from '../src/index-store.mjs'
import { formatDoctorReport, runDoctor } from '../src/doctor.mjs'
import { startMcpStdioServer } from '../src/mcp-server.mjs'

const VERSION = '0.2.0'

function printHelp() {
  console.log(`SparkTide (启澜) 官方文档 MCP Server & CLI (v${VERSION})

用法：
  npx -y @sparktide/docs-mcp                     启动 MCP stdio 服务器（供 Claude Code / Cursor / Codex 调用）
  npx @sparktide/docs-mcp <命令> [参数] [选项]     作为命令行工具检索文档、接口、事件、错误码或诊断项目

命令：
  mcp                                            显式启动 MCP stdio 服务器
  search <关键词> [--category <范围>] [--limit N] [--json]
                                                 全文检索（范围：all | doc | endpoint | event | error）
  doc <路径或标题>                               打印指定文档的完整纯文本 Markdown
  api [路径或关键词] [--limit N] [--json]        查询 HTTP 接口详情（不传参数列出前 N 个接口）
  event [事件名] [--json]                        查询 SSE 事件结构（不传参数列出全部 20 种事件）
  error [错误码或关键词] [--limit N] [--json]    查询公共错误码含义与处置建议
  doctor [--dir <路径>] [--platform-url <地址>] [--json]
                                                 诊断当前项目的启澜 SDK 依赖、配置与平台 9296 连通性

选项：
  -h, --help                                     显示帮助信息
  -v, --version                                  显示版本号
`)
}

function parseFlags(argv) {
  const positionals = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json' || arg === '-h' || arg === '--help' || arg === '-v' || arg === '--version') {
      flags[arg.replace(/^-+/, '')] = true
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next
        i++
      } else {
        flags[key] = true
      }
    } else {
      positionals.push(arg)
    }
  }
  return { positionals, flags }
}

async function main() {
  const rawArgs = process.argv.slice(2)

  // 无参数直接启动 MCP stdio 服务器，匹配 `npx -y @sparktide/docs-mcp` 标准用法
  if (rawArgs.length === 0) {
    startMcpStdioServer()
    return
  }

  const [cmd, ...rest] = rawArgs
  if (cmd === '-h' || cmd === '--help' || cmd === 'help') {
    printHelp()
    return
  }
  if (cmd === '-v' || cmd === '--version') {
    console.log(VERSION)
    return
  }
  if (cmd === 'mcp') {
    startMcpStdioServer()
    return
  }

  const { positionals, flags } = parseFlags(rest)
  if (flags.help || flags.h) {
    printHelp()
    return
  }

  if (cmd === 'doctor') {
    const report = await runDoctor({
      dir: flags.dir || positionals[0] || '.',
      platformUrl: flags['platform-url'] || flags.url
    })
    if (flags.json) {
      console.log(JSON.stringify(report, null, 2))
    } else {
      console.log(formatDoctorReport(report))
    }
    if (report.summary.errors > 0) process.exitCode = 1
    return
  }

  const index = await loadIndex()

  switch (cmd) {
    case 'search': {
      const query = positionals.join(' ').trim()
      if (!query) {
        console.error('请提供检索关键词，例如：sparktide-docs search "Spring Boot 2"')
        process.exitCode = 1
        return
      }
      const hits = searchDocs(index, query, { category: flags.category, limit: flags.limit ?? 8 })
      if (flags.json) {
        console.log(JSON.stringify(hits, null, 2))
      } else if (!hits.length) {
        console.log(`未找到与 "${query}" 相关的内容。`)
      } else {
        console.log(hits.map((h, i) => `${i + 1}. [${h.type}] ${h.title} (${h.id})\n   ${h.snippet}`).join('\n\n'))
      }
      return
    }

    case 'doc': {
      const target = positionals.join(' ').trim()
      if (!target) {
        console.log(index.docs.map(d => `- ${d.path}  (${d.title})`).join('\n'))
        return
      }
      const doc = findDoc(index, target)
      if (!doc) {
        console.error(`未找到文档 "${target}"。`)
        process.exitCode = 1
        return
      }
      console.log(flags.json ? JSON.stringify(doc, null, 2) : doc.content)
      return
    }

    case 'api': {
      const query = positionals.join(' ').trim()
      const limit = Number(flags.limit) || (query ? 3 : 20)
      const eps = findEndpoints(index, query, limit)
      if (flags.json) {
        console.log(JSON.stringify(eps, null, 2))
      } else if (!query) {
        console.log(eps.map(e => `${e.method.padEnd(6)} ${e.path}  — ${e.title} [${e.group}]`).join('\n'))
        console.log(`\n共 ${index.endpoints.length} 个接口，传关键词或路径查看完整字段树。`)
      } else if (!eps.length) {
        console.log(`未找到匹配 "${query}" 的接口。`)
      } else {
        console.log(eps.map(formatEndpointMarkdown).join('\n\n---\n\n'))
      }
      return
    }

    case 'event': {
      const eventType = positionals[0]
      if (!eventType) {
        if (flags.json) {
          console.log(JSON.stringify(index.events, null, 2))
        } else {
          console.log(index.events.map(e => `- ${e.event.padEnd(24)} (${(e.nodes || []).map(n => n.name).join(', ')})`).join('\n'))
        }
        return
      }
      const ev = findEvent(index, eventType)
      if (!ev) {
        console.error(`未找到 SSE 事件 "${eventType}"。`)
        process.exitCode = 1
        return
      }
      console.log(flags.json ? JSON.stringify(ev, null, 2) : formatEventMarkdown(ev))
      return
    }

    case 'error': {
      const code = positionals.join(' ').trim()
      const errs = lookupErrors(index, code, Number(flags.limit) || 5)
      if (flags.json) {
        console.log(JSON.stringify(errs, null, 2))
      } else {
        console.log(formatErrorsMarkdown(errs))
      }
      return
    }

    default:
      console.error(`未知命令：${cmd}`)
      printHelp()
      process.exitCode = 1
  }
}

main().catch(err => {
  console.error(err?.message || String(err))
  process.exitCode = 1
})
