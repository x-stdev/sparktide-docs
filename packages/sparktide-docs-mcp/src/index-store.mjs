import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const bundledIndexPath = path.resolve(__dirname, '../data/mcp-index.json')

let cachedIndex = null

export async function loadIndex() {
  if (cachedIndex) return cachedIndex

  const remoteUrl = process.env.SPARKTIDE_DOCS_INDEX_URL?.trim()
  if (remoteUrl) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      const res = await fetch(remoteUrl, { signal: controller.signal })
      clearTimeout(timer)
      if (res.ok) {
        cachedIndex = await res.json()
        return cachedIndex
      }
    } catch {
      // 静默回退到内置离线索引
    }
  }

  const raw = await readFile(bundledIndexPath, 'utf8')
  cachedIndex = JSON.parse(raw)
  return cachedIndex
}

function tokenize(query) {
  return String(query || '')
    .trim()
    .toLowerCase()
    .split(/[\s,，、/]+/)
    .filter(Boolean)
}

function scoreText(text, tokens, weight = 1) {
  if (!text) return 0
  const lower = text.toLowerCase()
  let score = 0
  for (const token of tokens) {
    if (lower.includes(token)) score += weight
  }
  return score
}

function extractSnippet(content, tokens, maxLen = 260) {
  if (!content) return ''
  const lower = content.toLowerCase()
  let firstIdx = -1
  for (const token of tokens) {
    const idx = lower.indexOf(token)
    if (idx >= 0 && (firstIdx < 0 || idx < firstIdx)) firstIdx = idx
  }
  const start = firstIdx >= 0 ? Math.max(0, firstIdx - 60) : 0
  const slice = content.slice(start, start + maxLen).replace(/\s+/g, ' ').trim()
  return (start > 0 ? '...' : '') + slice + (start + maxLen < content.length ? '...' : '')
}

export function searchDocs(index, query, { category, limit = 8 } = {}) {
  const tokens = tokenize(query)
  if (!tokens.length) return []
  const maxResults = Math.min(Math.max(Number(limit) || 8, 1), 25)
  const results = []

  const allow = type => !category || category === 'all' || category === type

  if (allow('doc')) {
    for (const doc of index.docs) {
      let score =
        scoreText(doc.title, tokens, 12) +
        scoreText(doc.path, tokens, 8) +
        scoreText(doc.summary, tokens, 5) +
        scoreText(doc.content, tokens, 2)
      if (score > 0) {
        results.push({
          type: 'doc',
          score,
          id: doc.path,
          title: doc.title,
          section: doc.section,
          snippet: extractSnippet(doc.content, tokens)
        })
      }
    }
  }

  if (allow('endpoint')) {
    for (const ep of index.endpoints) {
      let score =
        scoreText(ep.path, tokens, 14) +
        scoreText(ep.title, tokens, 10) +
        scoreText(ep.method, tokens, 4) +
        scoreText(ep.group, tokens, 4) +
        scoreText(ep.description, tokens, 3)
      if (score > 0) {
        results.push({
          type: 'endpoint',
          score,
          id: `${ep.method} ${ep.path}`,
          title: ep.title,
          section: ep.group,
          snippet: ep.description || ep.title
        })
      }
    }
  }

  if (allow('event')) {
    for (const ev of index.events) {
      const nodeText = (ev.nodes || []).map(n => `${n.name} ${n.description || ''}`).join(' ')
      let score = scoreText(ev.event, tokens, 15) + scoreText(nodeText, tokens, 3)
      if (score > 0) {
        results.push({
          type: 'event',
          score,
          id: ev.event,
          title: `SSE 事件 ${ev.event}`,
          section: '事件协议',
          snippet: extractSnippet(nodeText, tokens, 200)
        })
      }
    }
  }

  if (allow('error')) {
    for (const err of index.errors) {
      let score =
        scoreText(err.code, tokens, 16) +
        scoreText(err.httpStatus, tokens, 6) +
        scoreText(err.category, tokens, 4) +
        scoreText(err.meaning, tokens, 3) +
        scoreText(err.handling, tokens, 2)
      if (score > 0) {
        results.push({
          type: 'error',
          score,
          id: err.code,
          title: `${err.code} (HTTP ${err.httpStatus || '-'})`,
          section: err.category,
          snippet: `${err.meaning} 处置：${err.handling}`
        })
      }
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, maxResults)
}

export function findDoc(index, pathOrTitle) {
  const target = String(pathOrTitle || '').trim().toLowerCase()
  if (!target) return null
  const normalized = target.replace(/^\/+/, '').replace(/\.md$/, '')
  return (
    index.docs.find(d => d.path.toLowerCase() === target || d.path.toLowerCase().replace(/\.md$/, '') === normalized) ||
    index.docs.find(d => d.title.toLowerCase() === target) ||
    index.docs.find(d => d.path.toLowerCase().includes(normalized) || d.title.toLowerCase().includes(target)) ||
    null
  )
}

export function findEndpoints(index, query, limit = 5) {
  if (!query?.trim()) return index.endpoints.slice(0, limit)
  const q = query.trim().toLowerCase()
  // 精确匹配 METHOD /path 或 /path
  const exact = index.endpoints.filter(
    ep => `${ep.method} ${ep.path}`.toLowerCase() === q || ep.path.toLowerCase() === q || ep.id.toLowerCase() === q
  )
  if (exact.length) return exact
  const tokens = tokenize(query)
  return index.endpoints
    .map(ep => ({
      ep,
      score:
        scoreText(ep.path, tokens, 14) +
        scoreText(ep.title, tokens, 10) +
        scoreText(ep.method, tokens, 6) +
        scoreText(ep.group, tokens, 5) +
        scoreText(ep.description, tokens, 3)
    }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.ep)
}

export function findEvent(index, eventType) {
  if (!eventType?.trim()) return null
  const q = eventType.trim().toLowerCase()
  return (
    index.events.find(e => e.event.toLowerCase() === q) ||
    index.events.find(e => e.event.toLowerCase().includes(q)) ||
    null
  )
}

export function lookupErrors(index, codeQuery, limit = 10) {
  if (!codeQuery?.trim()) return index.errors.slice(0, limit)
  const q = codeQuery.trim().toLowerCase()
  const exact = index.errors.filter(e => e.code.toLowerCase() === q)
  if (exact.length) return exact
  const tokens = tokenize(codeQuery)
  return index.errors
    .map(err => ({
      err,
      score:
        scoreText(err.code, tokens, 16) +
        scoreText(err.httpStatus, tokens, 8) +
        scoreText(err.category, tokens, 4) +
        scoreText(err.meaning, tokens, 3) +
        scoreText(err.handling, tokens, 2)
    }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.err)
}

export function formatSchemaNodes(nodes = [], indent = 0) {
  const lines = []
  const pad = '  '.repeat(indent)
  for (const node of nodes) {
    const req = node.required ? '必填' : '可选'
    const constraints = node.constraints?.length ? `（${node.constraints.join('；')}）` : ''
    const desc = node.description ? `：${node.description}` : ''
    lines.push(`${pad}- \`${node.name}\` (${node.type}, ${req})${constraints}${desc}`)
    if (node.children?.length) {
      lines.push(...formatSchemaNodes(node.children, indent + 1))
    }
  }
  return lines
}

export function formatEndpointMarkdown(ep) {
  const lines = [
    `### ${ep.title}`,
    `- **接口**：\`${ep.method} ${ep.path}\``,
    `- **分组**：${ep.group}`,
    ep.description ? `- **说明**：${ep.description}` : ''
  ].filter(Boolean)

  if (ep.parameters?.length) {
    lines.push('', '#### 请求参数')
    for (const p of ep.parameters) {
      lines.push(`- \`${p.name}\` (${p.in}, ${p.type}, ${p.required ? '必填' : '可选'})：${p.description}`)
    }
  }

  if (ep.requestBodies?.length) {
    lines.push('', '#### 请求正文')
    for (const body of ep.requestBodies) {
      if (body.contentType) lines.push(`Content-Type: \`${body.contentType}\``)
      lines.push(...formatSchemaNodes(body.nodes))
      if (body.example) lines.push('', '```json', body.example.trim(), '```')
    }
  }

  if (ep.responses?.length) {
    lines.push('', '#### 响应')
    for (const resp of ep.responses) {
      lines.push(`- **HTTP ${resp.status}${resp.label ? ` ${resp.label}` : ''}**${resp.description ? `：${resp.description}` : ''}`)
      for (const s of resp.schemas || []) {
        const rendered = formatSchemaNodes(s.nodes, 1)
        lines.push(...rendered)
      }
    }
  }

  return lines.join('\n')
}

export function formatEventMarkdown(ev) {
  const lines = [`### SSE 事件：\`${ev.event}\``, '', '#### data 核心字段']
  lines.push(...formatSchemaNodes(ev.nodes))
  if (ev.example) {
    lines.push('', '#### 示例 JSON', '```json', ev.example.trim(), '```')
  }
  return lines.join('\n')
}

export function formatErrorsMarkdown(errors) {
  if (!errors.length) return '未找到匹配的错误码。'
  return errors
    .map(
      e =>
        `### \`${e.code}\` (HTTP ${e.httpStatus || '-'})\n- **分类**：${e.category}\n- **含义**：${e.meaning}\n- **处置建议**：${e.handling}`
    )
    .join('\n\n')
}
