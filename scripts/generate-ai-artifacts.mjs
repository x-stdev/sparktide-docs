/**
 * 从当前版本文档、OpenAPI 渲染数据与错误码表生成 AI 消费产物：
 * 1. docs/public/llms.txt          — 符合 llms.txt 规范的轻量目录导航
 * 2. docs/public/llms-full.txt     — 去除了 Vue 组件噪声、展开了接口与事件字段树的全量纯文本 Markdown
 * 3. docs/public/mcp-index.json    — 供文档 MCP Server 与 CLI 使用的结构化索引
 * 4. packages/sparktide-docs-mcp/data/mcp-index.json — 内置离线副本（确保 npx stdio 零网络依赖可用）
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const versionsConfig = JSON.parse(await readFile(path.join(root, 'docs/.vitepress/versions.json'), 'utf8'))
const currentVersion = versionsConfig.current
const versionMeta = versionsConfig.versions.find(v => v.id === currentVersion) ?? versionsConfig.versions[0]

const docsRoot = path.join(root, 'docs', currentVersion)
const apiDataRoot = path.join(root, 'docs/.vitepress/api-data', currentVersion)
const publicRoot = path.join(root, 'docs/public')
const mcpDataDir = path.join(root, 'packages/sparktide-docs-mcp/data')

const sectionsOrder = ['快速开始', '开发接入', '能力指南', '控制台操作', '部署运维', '参考资料']
const pageOrder = {
  快速开始: ['README', '认识启澜', '整体组成', '版本与获取', '运行第一个助手'],
  开发接入: ['README', '接入总览', '后端接入', '身份与权限', '前端接入', '自定义界面', 'HTTP接入', '完整示例', 'Agent技能'],
  能力指南: ['README', '模型', '智能体', '业务工具', '知识问答', '会话交互', '界面与文件成果', '版本与发布'],
  控制台操作: ['README', '应用与授权', '模型与凭据', '能力资源', '知识与文档', '运行与审批', '用量与诊断'],
  部署运维: ['README', '部署准备', 'Docker部署', '环境变量', '网络与认证', '升级与恢复', '监控与排障'],
  SDK依赖: ['README', '核心与SpringBoot', '模型与适配器', '文档与GraphQL扩展', '前端核心', '基础界面', '大屏界面', '通用展示组件'],
  参考资料: ['README', '后端SDK', '前端SDK', 'HTTP接口', '公共错误码', '事件协议', '错误与常见问题', '版本与兼容性', '更新日志', '能力与限制']
}

async function walkMarkdown(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const out = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await walkMarkdown(full)))
    } else if (entry.name.endsWith('.md')) {
      out.push(full)
    }
  }
  return out
}

function stripFrontmatter(md) {
  return md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '')
}

function renderSchemaNodes(nodes = [], indent = 0) {
  const lines = []
  const pad = '  '.repeat(indent)
  for (const node of nodes) {
    const req = node.required ? '必填' : '可选'
    const constraints = node.constraints?.length ? `（${node.constraints.join('；')}）` : ''
    const desc = node.description ? `：${node.description}` : ''
    lines.push(`${pad}- \`${node.name}\` (${node.type}, ${req})${constraints}${desc}`)
    if (node.children?.length) {
      lines.push(...renderSchemaNodes(node.children, indent + 1))
    }
  }
  return lines
}

function renderSchemaBlock(schema, includeExample = false) {
  if (!schema) return ''
  const lines = []
  if (schema.contentType) lines.push(`Content-Type: \`${schema.contentType}\``)
  if (schema.nodes?.length) {
    lines.push(...renderSchemaNodes(schema.nodes))
  } else if (schema.summaryType) {
    lines.push(`类型: \`${schema.summaryType}\``)
  }
  if (includeExample && schema.example) {
    lines.push('', '```json', schema.example.trim(), '```')
  }
  return lines.join('\n')
}

function renderResponsesBlock(responses = []) {
  if (!Array.isArray(responses) || !responses.length) return ''
  const parts = []
  for (const resp of responses) {
    const label = resp.label ? ` ${resp.label}` : ''
    const desc = resp.description ? ` — ${resp.description}` : ''
    parts.push(`- **HTTP ${resp.status}${label}**${desc}`)
    if (resp.schemas?.length) {
      for (const s of resp.schemas) {
        const rendered = renderSchemaBlock(s, false)
        if (rendered) {
          parts.push(rendered.split('\n').map(l => `  ${l}`).join('\n'))
        }
      }
    }
  }
  return parts.join('\n')
}

async function loadApiDataMap() {
  const map = new Map()
  const entries = await readdir(apiDataRoot, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.json')) {
      const json = JSON.parse(await readFile(path.join(apiDataRoot, entry.name), 'utf8'))
      map.set(entry.name.replace(/\.json$/, ''), json)
    }
  }
  return map
}

function cleanAndExpandMarkdown(raw, apiDataMap, relPath) {
  let body = stripFrontmatter(raw)

  // 检测引入的 apiData / eventData 文件名
  let pageApiData = null
  let pageEventData = null
  const apiImport = /import\s+apiData\s+from\s+['"][^'"]*\/([^/'"]+)\.json['"]/.exec(body)
  if (apiImport) pageApiData = apiDataMap.get(apiImport[1]) ?? null
  const eventImport = /import\s+eventData\s+from\s+['"][^'"]*\/([^/'"]+)\.json['"]/.exec(body)
  if (eventImport) pageEventData = apiDataMap.get(eventImport[1]) ?? null

  // 去掉 <script setup>...</script>
  body = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>\s*/g, '')

  // 展开 <ApiEndpoint method="..." path="..." />
  body = body.replace(/<ApiEndpoint\s+method="([^"]+)"\s+path="([^"]+)"\s*\/>/g, (_, method, p) => {
    return `\`${method} ${p}\``
  })

  // 展开 <ApiSchemaTree :schema="apiData['key'].requestBodies[0]" />
  body = body.replace(/<ApiSchemaTree\s+:schema="apiData\['([^']+)'\]\.requestBodies\[(\d+)\]"(?:\s+[^>]*)?\s*\/>/g, (_, key, idx) => {
    const schema = pageApiData?.[key]?.requestBodies?.[Number(idx)]
    return schema ? renderSchemaBlock(schema, true) : ''
  })

  // 展开 <ApiSchemaTree :schema="eventData['key']" ... />
  body = body.replace(/<ApiSchemaTree\s+:schema="eventData\['([^']+)'\]"(?:\s+[^>]*)?\s*\/>/g, (_, key) => {
    const schema = pageEventData?.[key]
    return schema ? renderSchemaBlock(schema, true) : ''
  })

  // 展开 <ApiResponses :items="apiData.__commonErrors" /> 或 apiData['key'].responses
  body = body.replace(/<ApiResponses\s+:items="apiData\.__commonErrors"\s*\/>/g, () => {
    return pageApiData?.__commonErrors ? renderResponsesBlock(pageApiData.__commonErrors) : ''
  })
  body = body.replace(/<ApiResponses\s+:items="apiData\['([^']+)'\]\.responses"\s*\/>/g, (_, key) => {
    const items = pageApiData?.[key]?.responses
    return items ? renderResponsesBlock(items) : ''
  })

  // 替换纯视觉 Vue 组件
  body = body.replace(/<SystemFlowDiagram\s*\/>/g, '> [系统接入架构流程图：浏览器 -> 业务后端(/api/ai, 含启澜 SDK) <-> 启澜平台(9296) -> 大模型服务，同时业务后端通过回调执行业务工具与知识检索]')
  body = body.replace(/<ProductDemo\s*\/>/g, '')
  body = body.replace(/<DocsPortal\b[^>]*\/>/g, '')

  // 清理 VitePress 容器语法（保留内容）
  body = body.replace(/^:::\s*(?:tip|info|warning|danger|details|code-group)(?:\s+(.*))?$/gm, (_, title) => (title ? `> **${title}**` : ''))
  body = body.replace(/^:::$/gm, '')

  // 清理标题锚点标记 {#xxx}
  body = body.replace(/^(#{1,6}\s+.*?)\s*\{#[a-zA-Z0-9_-]+\}\s*$/gm, '$1')

  // 合并多余空行
  body = body.replace(/\n{3,}/g, '\n\n').trim()
  return body
}

function extractSummary(cleanMd) {
  const lines = cleanMd.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (trimmed.startsWith('#') || trimmed.startsWith('>') || trimmed.startsWith('|') || trimmed.startsWith('```') || trimmed.startsWith('[') || trimmed.startsWith('<') || trimmed.startsWith('---')) {
      continue
    }
    return trimmed.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').slice(0, 140).trimEnd()
  }
  return ''
}

function rankRelPath(relPath) {
  const parts = relPath.split('/')
  const section = parts[0]
  const secIdx = sectionsOrder.indexOf(section)
  const baseName = parts[parts.length - 1].replace(/\.md$/, '')
  const subKey = parts.length > 2 ? parts[1] : section
  const list = pageOrder[subKey] || pageOrder[section] || ['README']
  const pageIdx = list.indexOf(baseName)
  return [
    secIdx < 0 ? 99 : secIdx,
    parts.length > 2 ? (pageOrder[section]?.indexOf(parts[1]) ?? 50) : (pageIdx < 0 ? 50 : pageIdx),
    pageIdx < 0 ? 50 : pageIdx,
    relPath
  ]
}

function compareRank(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return a[3].localeCompare(b[3], 'zh-CN')
}

function parseEndpointsFromHttpDoc(rawMd, groupName, apiJson) {
  if (!apiJson) return []
  const endpoints = []
  const lines = rawMd.split(/\r?\n/)
  const blocks = []
  let current = null

  for (const line of lines) {
    const h3 = /^###\s+(.+?)\s*\{#([a-zA-Z0-9_-]+)\}\s*$/.exec(line)
    if (h3) {
      if (current) blocks.push(current)
      current = { title: h3[1].trim(), key: h3[2], lines: [] }
      continue
    }
    if (/^##\s+/.test(line)) {
      if (current) {
        blocks.push(current)
        current = null
      }
      continue
    }
    if (current) current.lines.push(line)
  }
  if (current) blocks.push(current)

  for (const { title, key, lines: blockLines } of blocks) {
    const epLineIdx = blockLines.findIndex(l => l.includes('<ApiEndpoint '))
    if (epLineIdx < 0) continue
    const epMatch = /<ApiEndpoint\s+method="([^"]+)"\s+path="([^"]+)"\s*\/>/.exec(blockLines[epLineIdx])
    if (!epMatch) continue
    const [, method, epPath] = epMatch
    const data = apiJson[key] ?? {}

    // 提取简要说明
    const descLines = []
    for (let i = epLineIdx + 1; i < blockLines.length; i++) {
      const l = blockLines[i].trim()
      if (l.startsWith('####') || l.startsWith('<Api')) break
      if (l) descLines.push(l)
    }

    // 提取请求参数表
    const parameters = []
    const paramHeadingIdx = blockLines.findIndex(l => /^####\s+请求参数/.test(l))
    if (paramHeadingIdx >= 0) {
      let inTable = false
      let skippedSep = false
      for (let i = paramHeadingIdx + 1; i < blockLines.length; i++) {
        const l = blockLines[i].trim()
        if (l.startsWith('####') || l.startsWith('<Api')) break
        if (!l) {
          if (inTable) break
          continue
        }
        if (l.startsWith('|')) {
          if (!inTable) {
            inTable = true
            continue
          }
          if (!skippedSep) {
            skippedSep = true
            continue
          }
          const cols = l.split('|').map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1)
          if (cols.length >= 5) {
            parameters.push({
              name: cols[0].replaceAll('`', ''),
              in: cols[1],
              required: cols[2] === '是',
              type: cols[3].replaceAll('`', ''),
              description: cols[4]
            })
          }
        }
      }
    }

    endpoints.push({
      id: `${groupName}/${key}`,
      group: groupName,
      title,
      method,
      path: epPath,
      description: descLines.join(' '),
      parameters,
      requestBodies: data.requestBodies ?? [],
      responses: data.responses ?? []
    })
  }
  return endpoints
}

function parseHttpStatusMapFromErrorsDoc(errorsMd) {
  const statusMap = new Map()
  for (const line of errorsMd.split(/\r?\n/)) {
    const m = /^\|\s*`([A-Z0-9_]+)`\s*\|\s*([^|]+)\s*\|/.exec(line)
    if (m) {
      statusMap.set(m[1], m[2].trim())
    }
  }
  return statusMap
}

async function main() {
  const apiDataMap = await loadApiDataMap()
  const mdFiles = await walkMarkdown(docsRoot)

  const docs = []
  const endpoints = []

  const sortedFiles = mdFiles
    .map(file => ({ file, rel: path.relative(docsRoot, file).split(path.sep).join('/') }))
    .sort((a, b) => compareRank(rankRelPath(a.rel), rankRelPath(b.rel)))

  let errorsDocRaw = ''

  for (const { file, rel } of sortedFiles) {
    const raw = await readFile(file, 'utf8')
    if (rel === '参考资料/公共错误码.md') errorsDocRaw = raw

    const title = /^#\s+(.+)$/m.exec(raw)?.[1]?.trim() || path.basename(rel, '.md')
    const section = rel.split('/')[0]
    const clean = cleanAndExpandMarkdown(raw, apiDataMap, rel)
    const summary = extractSummary(clean)
    const webPath = `/${currentVersion}/${rel.replace(/\.md$/, '.html')}`

    docs.push({
      path: rel,
      webPath,
      title,
      section,
      summary,
      content: clean
    })

    if (rel.startsWith('参考资料/HTTP接口/') && !rel.endsWith('README.md')) {
      const groupName = path.basename(rel, '.md')
      endpoints.push(...parseEndpointsFromHttpDoc(raw, groupName, apiDataMap.get(groupName)))
    }
  }

  // 解析事件协议（数量随合同变化，不能写死）
  const eventJson = apiDataMap.get('事件协议') ?? {}
  const events = Object.entries(eventJson).map(([event, schema]) => ({
    event,
    contentType: schema.contentType ?? 'application/json',
    summaryType: schema.summaryType ?? 'object',
    nodes: schema.nodes ?? [],
    example: schema.example ?? ''
  }))

  // 解析领域错误码
  const domainErrorsRaw = JSON.parse(await readFile(path.join(root, 'scripts/reference-domain-errors.json'), 'utf8'))
  const httpStatusMap = parseHttpStatusMapFromErrorsDoc(errorsDocRaw)
  const errors = Object.entries(domainErrorsRaw).map(([code, info]) => ({
    code,
    category: info.category ?? '',
    httpStatus: httpStatusMap.get(code) ?? '',
    meaning: info.meaning ?? '',
    handling: info.handling ?? ''
  }))

  // 1. 生成 docs/public/llms.txt
  const groupedDocs = new Map()
  for (const doc of docs) {
    if (!groupedDocs.has(doc.section)) groupedDocs.set(doc.section, [])
    groupedDocs.get(doc.section).push(doc)
  }

  const llmsLines = [
    `# SparkTide · 启澜 (${currentVersion})`,
    '',
    `> 启澜（SparkTide）是面向现有业务系统的 AI 智能体接入平台与 SDK 套件（当前版本 ${currentVersion}，状态：${versionMeta?.status ?? 'released'}）。`,
    `> 后端 SDK Maven Central 坐标：\`fun.stdev.sparktide:*:${currentVersion}\`（Java 包名 \`dev.sparktide.sdk.*\`）；前端 SDK npm 包：\`@sparktide/frontend-sdk\` / \`@sparktide/ui-basic\` / \`@sparktide/ui-dashboard\` / \`@sparktide/ai-components\`；平台单容器镜像：\`ghcr.io/x-stdev/sparktide-platform:${currentVersion}\`（默认端口 \`9296\`）。`,
    '',
    '## AI 消费入口',
    '',
    `- [全量纯文本文档 (llms-full.txt)](/llms-full.txt)：包含当前版本全部文档、展开后的 HTTP 接口字段树与 ${events.length} 种 SSE 事件协议。`,
    '- [结构化索引 (mcp-index.json)](/mcp-index.json)：供 MCP Server、CLI 及自动化工具消费的 JSON 索引。',
    `- [Agent 集成与 MCP / CLI 指南](/${currentVersion}/开发接入/Agent技能.html)：查看 \`npx -y @sparktide/docs-mcp\`、CLI 诊断命令及离线 Agent Skills 下载。`,
    ''
  ]

  for (const section of sectionsOrder) {
    const list = groupedDocs.get(section)
    if (!list?.length) continue
    llmsLines.push(`## ${section}`, '')
    for (const doc of list) {
      const desc = doc.summary ? `：${doc.summary}` : ''
      llmsLines.push(`- [${doc.title}](${doc.webPath})${desc}`)
    }
    llmsLines.push('')
  }

  // 2. 生成 docs/public/llms-full.txt
  const fullParts = [
    `# SparkTide · 启澜 ${currentVersion} 完整开发者文档`,
    '',
    `> 生成版本：${currentVersion} | 更新日期：${versionMeta?.updated ?? ''}`,
    `> 包含：${docs.length} 篇文档、${endpoints.length} 个 HTTP 接口、${events.length} 种 SSE 事件、${errors.length} 个公共错误码。`,
    ''
  ]
  for (const doc of docs) {
    fullParts.push(`---`, '', `<!-- doc: ${doc.path} -->`, '', doc.content, '')
  }

  // 3. 生成结构化 mcp-index.json
  const mcpIndex = {
    meta: {
      product: 'SparkTide · 启澜',
      version: currentVersion,
      status: versionMeta?.status ?? 'released',
      updated: versionMeta?.updated ?? '',
      generatedAt: new Date().toISOString(),
      docsCount: docs.length,
      endpointsCount: endpoints.length,
      eventsCount: events.length,
      errorsCount: errors.length
    },
    docs,
    endpoints,
    events,
    errors
  }

  await mkdir(publicRoot, { recursive: true })


  await writeFile(path.join(publicRoot, 'llms.txt'), llmsLines.join('\n') + '\n', 'utf8')
  await writeFile(path.join(publicRoot, 'llms-full.txt'), fullParts.join('\n') + '\n', 'utf8')

  const indexJsonText = JSON.stringify(mcpIndex)
  await writeFile(path.join(publicRoot, 'mcp-index.json'), indexJsonText, 'utf8')
  if (process.argv.includes('--bundle-mcp')) {
    await mkdir(mcpDataDir, { recursive: true })
    await writeFile(path.join(mcpDataDir, 'mcp-index.json'), indexJsonText, 'utf8')
  }

  console.log(`AI 产物生成完成（版本 ${currentVersion}）：`)
  console.log(`- docs/public/llms.txt (${llmsLines.length} 行)`)
  console.log(`- docs/public/llms-full.txt (${(fullParts.join('\n').length / 1024).toFixed(1)} KB)`)
  console.log(`- docs/public/mcp-index.json (${(indexJsonText.length / 1024).toFixed(1)} KB)`)
  console.log(`- 收录：${docs.length} 篇文档，${endpoints.length} 个 HTTP 接口，${events.length} 种事件，${errors.length} 个错误码`)
}

main().catch(err => {
  console.error(err)
  process.exitCode = 1
})
