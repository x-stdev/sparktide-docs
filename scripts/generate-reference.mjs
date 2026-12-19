import { existsSync, readFileSync } from 'node:fs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { explainStatus, operationAnchor, operationErrors, publicErrorMarkdown, unavailable } from './reference-errors.mjs'
import { fieldNote } from './reference-fields.mjs'

const catalog = JSON.parse(await readFile('docs/.vitepress/versions.json', 'utf8'))
const version = process.argv[2] || catalog.current
const release = catalog.versions.find(item => item.id === version)
if (!release) throw new Error('未知文档版本：' + version)

const root = path.resolve('docs', version, '参考资料/HTTP接口')
const dataRoot = path.resolve('docs/.vitepress/api-data', version)
await mkdir(root, { recursive: true })
await mkdir(dataRoot, { recursive: true })

const hasEventV2 = existsSync(path.resolve('docs/public', '版本', version, 'agent-event-v2.schema.json'))
const download = `/版本/${version}`
const readContract = name => readFile(path.resolve('docs/public', '版本', version, name), 'utf8').then(JSON.parse)
const contract = await readContract('openapi.json')
const business = await readContract('business-chat.openapi.json')
const domainErrors = JSON.parse(await readFile(new URL('./reference-domain-errors.json', import.meta.url), 'utf8'))
const domainStatuses = JSON.parse(await readFile(new URL('./reference-domain-statuses.json', import.meta.url), 'utf8'))
if (JSON.stringify(Object.keys(domainErrors).sort()) !== JSON.stringify(Object.keys(domainStatuses).sort())) {
  throw new Error('领域错误说明与状态清单不一致')
}

const esc = value => String(value ?? '').replaceAll('|', '&#124;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', ' ')
const cleanText = value => String(value ?? '').replaceAll('结构化错误', '错误响应').replaceAll('机器合同', '接口规范').trim()

function extractPermissionSummary(identityText, isBusiness) {
  if (!identityText) return ''
  const tags = []
  if (/PLATFORM_ADMIN/.test(identityText) && /APP_ADMIN/.test(identityText)) {
    tags.push('应用管理员或平台管理员')
  } else if (/PLATFORM_ADMIN|平台管理员/.test(identityText)) {
    tags.push('仅平台管理员')
  } else if (/APP_ADMIN|应用管理员/.test(identityText)) {
    tags.push('仅应用管理员')
  } else if (/所有者|所属可信身份|所属业务身份|当前身份/.test(identityText)) {
    tags.push('仅限资源所有者')
  }
  if (/If-Match/.test(identityText)) tags.push('需携带 If-Match 校验版本')
  return [...new Set(tags)].join(' · ')
}

function formatOperationDescription(raw, isBusiness) {
  const full = cleanText(raw)
  if (!full) return ''

  // 拆出第一段（标准六段体）和后续补充段落
  const paragraphs = full.split(/\n+/).map(s => s.trim()).filter(Boolean)
  const main = paragraphs[0] || ''
  const extra = paragraphs
    .slice(1)
    .filter(p => !/^补充约束[：:]/.test(p) && !/未装配|不表示.*验收|合同声明/.test(p))

  // 按「用途/身份/请求/响应/错误/流程」分段
  const sections = {}
  const markerRe = /(用途|身份|请求|响应|错误|流程)[：:]/g
  const matches = [...main.matchAll(markerRe)]
  if (matches.length) {
    for (let i = 0; i < matches.length; i++) {
      const key = matches[i][1]
      const start = matches[i].index + matches[i][0].length
      const end = i + 1 < matches.length ? matches[i + 1].index : main.length
      sections[key] = main.slice(start, end).trim()
    }
  }

  let purpose = sections['用途'] || main
  // 去掉冗长的机械后缀与内部声明
  purpose = purpose
    .replace(/此为业务后台标准聊天协议的一部分[^。]*。?/g, '')
    .replace(/这是业务入口协议[^。]*。?/g, '')
    .replace(/[^。]*未装配[^。]*。?/g, '')
    .replace(/[^。]*不表示[^。]*验收[^。]*。?/g, '')
    .replace(/[，,]?\s*(?:请求体|正文)\s*[A-Za-z0-9_]+\s*[，,]?\s*\d{3}\s*返回\s*[A-Za-z0-9_]+\s*。?/g, '。')
    .replace(/[，,]?\s*\d{3}\s*返回\s*[A-Za-z0-9_]+\s*。?/g, '。')
    .replace(/，\s*。/g, '。')
    .replace(/。{2,}/g, '。')
    .trim()

  const perm = extractPermissionSummary(sections['身份'], isBusiness)

  const lines = []
  if (purpose) lines.push(esc(purpose))
  if (extra.length) lines.push(esc(extra.join(' ')))
  if (perm) lines.push(`> **访问要求**：${esc(perm)}`)
  return lines.join('\n\n')
}

const meta = (title, outline) => `---\ntitle: "${title}"\nproductVersion: "${version}"\nupdated: "${release.updated}"\n${outline ? `outline: ${outline}\n` : ''}---\n\n# ${title}\n\n`
const warning = '\n::: warning 接口开放范围说明\n本页基于当前版本的 OpenAPI 规范生成，包含部分预留接口；哪些能力已在当前版本开放请以[能力与限制](../能力与限制.md)为准。完整错误码说明见[公共错误码](../公共错误码.md)。\n:::\n\n'

const pointerName = ref => ref.split('/').pop().replaceAll('~1', '/').replaceAll('~0', '~')

const externalDocs = new Map()
function loadExternalDoc(relPath) {
  const clean = relPath.replace(/^\.\//, '')
  if (!externalDocs.has(clean)) {
    const filePath = path.resolve('docs/public', '版本', version, clean)
    externalDocs.set(clean, JSON.parse(readFileSync(filePath, 'utf8')))
  }
  return externalDocs.get(clean)
}

function resolveRef(value, document) {
  if (!value?.$ref) return { schema: value || {}, refName: undefined, doc: document }
  if (value.$ref.startsWith('#/')) {
    const target = value.$ref.slice(2).split('/').reduce((item, key) => item?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], document)
    return { schema: target || {}, refName: pointerName(value.$ref), doc: document }
  }
  if (value.$ref.includes('/components/schemas/')) {
    const name = pointerName(value.$ref)
    const target = contract.components?.schemas?.[name] || {}
    return { schema: target, refName: name, doc: contract }
  }
  if (value.$ref.startsWith('./') && value.$ref.includes('.json')) {
    const [relFile, fragment] = value.$ref.split('#')
    const extDoc = loadExternalDoc(relFile)
    if (fragment && fragment.startsWith('/')) {
      const target = fragment.slice(1).split('/').reduce((item, key) => item?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], extDoc)
      return { schema: target || {}, refName: pointerName('#' + fragment), doc: extDoc }
    }
    const baseName = path.basename(relFile, '.json')
    return { schema: extDoc, refName: extDoc.title || baseName, doc: extDoc }
  }
  throw new Error('不支持的外部引用：' + value.$ref)
}

function resolve(value, document) {
  if (!value?.$ref) return value
  return resolveRef(value, document).schema
}

function schemaOf(bodySchema, document) {
  if (!bodySchema) return { schema: {}, name: undefined, doc: document }
  const res = resolveRef(bodySchema, document)
  return { schema: res.schema, name: res.refName, doc: res.doc }
}

function formatScalarType(schema, document) {
  if (!schema) return 'object'
  if (schema.$ref) {
    const { schema: target, refName, doc } = resolveRef(schema, document)
    if (target.type && target.type !== 'object' && target.type !== 'array') {
      return Array.isArray(target.type) ? target.type.join(' | ') : target.type
    }
    return target.type === 'array' ? `array<${formatScalarType(target.items || {}, doc)}>` : (refName || 'object')
  }
  if (schema.oneOf || schema.anyOf) {
    const list = schema.oneOf || schema.anyOf
    const nonNull = list.filter(item => item.type !== 'null' && item.const !== null)
    const hasNull = nonNull.length < list.length
    if (nonNull.length === 1) {
      const inner = formatScalarType(nonNull[0], document)
      return hasNull ? `${inner} | null` : inner
    }
    return list.map(item => formatScalarType(item, document)).join(' | ')
  }
  if (schema.allOf) return 'object'
  if (schema.type === 'array') return `array<${formatScalarType(schema.items || {}, document)}>`
  if (Array.isArray(schema.type)) return schema.type.join(' | ')
  if (schema.const !== undefined) return schema.const === null ? 'null' : typeof schema.const
  return schema.type || (schema.properties ? 'object' : 'any')
}

function extractConstraints(schema) {
  const tags = []
  if (schema.const !== undefined) tags.push(`固定值: ${JSON.stringify(schema.const)}`)
  if (schema.enum) tags.push(`可选值: ${schema.enum.map(v => JSON.stringify(v)).join(' / ')}`)
  if (schema.default !== undefined) tags.push(`默认: ${JSON.stringify(schema.default)}`)
  if (schema.format) tags.push(`格式: ${schema.format}`)
  if (schema.minLength !== undefined || schema.maxLength !== undefined) {
    tags.push(`长度: ${schema.minLength ?? 0}..${schema.maxLength ?? '∞'}`)
  }
  if (schema.minimum !== undefined || schema.maximum !== undefined) {
    tags.push(`范围: ${schema.minimum ?? '-∞'}..${schema.maximum ?? '∞'}`)
  }
  if (schema.minItems !== undefined || schema.maxItems !== undefined) {
    tags.push(`项数: ${schema.minItems ?? 0}..${schema.maxItems ?? '∞'}`)
  }
  if (schema.pattern) tags.push(`正则: ${schema.pattern}`)
  return tags
}

function fieldDescription(schema, scope, name) {
  const note = fieldNote(scope, name)
  if (note) return cleanText(note)
  const raw = String(schema.description || '')
  if (raw.includes('结构化错误')) return '失败时返回的错误对象，具体错误码含义见公共错误码。'
  return cleanText(raw)
}

function mergeAllOf(schema, document) {
  if (!schema?.allOf) return schema
  const merged = { type: 'object', properties: {}, required: [] }
  for (const part of schema.allOf) {
    const { schema: resolved, doc } = resolveRef(part, document)
    const flat = mergeAllOf(resolved, doc)
    if (flat.properties) Object.assign(merged.properties, flat.properties)
    if (flat.required) merged.required.push(...flat.required)
    if (flat.description && !merged.description) merged.description = flat.description
  }
  merged.required = [...new Set(merged.required)]
  return merged
}

function buildFieldNodes(rawSchema, document, scope, depth = 0, visited = new Set()) {
  if (!rawSchema || depth > 5) return { nodes: [], branches: [] }
  const { schema: resolved0, refName, doc } = resolveRef(rawSchema, document)
  const schema = mergeAllOf(resolved0, doc)

  const nextVisited = new Set(visited)
  if (refName) {
    if (visited.has(refName)) return { nodes: [], branches: [] }
    nextVisited.add(refName)
  }

  if ((schema.oneOf || schema.anyOf) && !schema.properties) {
    const list = schema.oneOf || schema.anyOf
    const nonNull = list.filter(item => item.type !== 'null' && item.const !== null)
    if (nonNull.length === 1) {
      return buildFieldNodes(nonNull[0], doc, scope, depth, nextVisited)
    }
    const branches = nonNull.map((branch, idx) => {
      const { schema: bSchema, refName: bRef, doc: bDoc } = resolveRef(branch, doc)
      const mode = bSchema.properties?.mode?.const || bSchema.properties?.type?.const || bSchema.properties?.kind?.const
      const label = mode ? `分支：${mode}` : (bRef ? `类型：${bRef}` : `分支 ${idx + 1}`)
      const built = buildFieldNodes(bSchema, bDoc, bRef || scope, depth + 1, nextVisited)
      return { label, nodes: built.nodes }
    }).filter(b => b.nodes.length > 0)
    return { nodes: [], branches }
  }

  if (schema.type === 'array' && schema.items) {
    return buildFieldNodes(schema.items, doc, scope, depth, nextVisited)
  }

  if (!schema.properties) return { nodes: [], branches: [] }

  const requiredSet = new Set(schema.required || [])
  const nodes = []
  for (const [name, propRaw] of Object.entries(schema.properties)) {
    const { schema: propResolved0, refName: propRef, doc: propDoc } = resolveRef(propRaw, doc)
    const prop = mergeAllOf(propResolved0, propDoc)
    const childScope = propRef || (scope ? `${scope}.${name}` : name)
    const desc = fieldDescription(propRaw.description ? propRaw : prop, scope, name)
    const constraints = extractConstraints(prop)
    let typeStr = formatScalarType(propRaw, doc)
    let refBadge = propRef

    let children = []
    let branches = []

    if (prop.type === 'array' && prop.items) {
      const { schema: itemSchema, refName: itemRef, doc: itemDoc } = resolveRef(prop.items, propDoc)
      if (itemRef) refBadge = `${itemRef}[]`
      typeStr = `array<${itemSchema.properties || itemSchema.oneOf || itemSchema.anyOf ? 'object' : formatScalarType(prop.items, propDoc)}>`
      if (depth < 5 && (!itemRef || !nextVisited.has(itemRef))) {
        const built = buildFieldNodes(prop.items, itemDoc, itemRef || childScope, depth + 1, nextVisited)
        children = built.nodes
        branches = built.branches
      }
    } else if (prop.properties || prop.oneOf || prop.anyOf || prop.allOf) {
      const hasComplex = Boolean(prop.properties || prop.allOf || (prop.oneOf || prop.anyOf || []).some(item => {
        const s = resolveRef(item, propDoc).schema
        return Boolean(s?.properties || s?.oneOf || s?.anyOf)
      }))
      if (hasComplex) {
        if (!prop.oneOf && !prop.anyOf) typeStr = 'object'
        if (depth < 5 && (!propRef || !nextVisited.has(propRef))) {
          const built = buildFieldNodes(prop, propDoc, childScope, depth + 1, nextVisited)
          children = built.nodes
          branches = built.branches
        }
      }
    }

    const node = {
      name,
      type: typeStr,
      required: requiredSet.has(name),
    }
    if (refBadge && refBadge !== typeStr) node.refName = refBadge
    if (desc) node.description = desc
    if (constraints.length) node.constraints = constraints
    if (children.length) node.children = children
    if (branches.length) node.branches = branches
    nodes.push(node)
  }
  return { nodes, branches: [] }
}

function buildExample(rawSchema, document, depth = 0, visited = new Set()) {
  if (!rawSchema || depth > 4) return undefined
  const { schema: resolved0, refName, doc } = resolveRef(rawSchema, document)
  const schema = mergeAllOf(resolved0, doc)
  const nextVisited = new Set(visited)
  if (refName) {
    if (visited.has(refName)) return {}
    nextVisited.add(refName)
  }
  if (schema.example !== undefined) return schema.example
  if (schema.const !== undefined) return schema.const
  if (schema.default !== undefined) return schema.default
  if (schema.enum?.length) return schema.enum[0]
  if (schema.oneOf || schema.anyOf) {
    const list = schema.oneOf || schema.anyOf
    const pick = list.find(item => item.type !== 'null' && item.const !== null) || list[0]
    return buildExample(pick, doc, depth + 1, nextVisited)
  }
  const t = Array.isArray(schema.type) ? (schema.type.find(x => x !== 'null') || schema.type[0]) : schema.type
  if (t === 'array') {
    const item = buildExample(schema.items || {}, doc, depth + 1, nextVisited)
    return item === undefined ? [] : [item]
  }
  if (t === 'object' || schema.properties) {
    const obj = {}
    for (const [k, v] of Object.entries(schema.properties || {})) {
      const val = buildExample(v, doc, depth + 1, nextVisited)
      if (val !== undefined) obj[k] = val
    }
    return obj
  }
  if (t === 'integer') return schema.minimum ?? 0
  if (t === 'number') return schema.minimum ?? 0
  if (t === 'boolean') return true
  if (t === 'null') return null
  if (schema.format === 'date-time') return '2026-12-04T10:00:00Z'
  if (schema.format === 'uuid') return '3f1c0b1e-6a4a-4e0a-9c2e-0b5a9a1d7e11'
  return 'string'
}

function buildSchemaBlock(rawSchema, document, { contentType, required, scope }) {
  const { schema, name, doc } = schemaOf(rawSchema, document)
  const built = buildFieldNodes(rawSchema, document, name || scope, 0, new Set())
  const summaryType = formatScalarType(rawSchema, document)
  const block = {}
  if (contentType) block.contentType = contentType
  if (required !== undefined) block.required = required
  if (name) block.schemaName = name
  else block.summaryType = summaryType
  if (built.nodes.length) block.nodes = built.nodes
  if (built.branches.length) block.branches = built.branches
  if (!built.nodes.length && !built.branches.length) {
    const desc = cleanText(schema?.description || '')
    if (desc) block.description = desc
  }
  if (contentType?.includes('json') && (built.nodes.length || built.branches.length)) {
    const ex = buildExample(rawSchema, doc)
    if (ex !== undefined) block.example = JSON.stringify(ex, null, 2)
  }
  return block
}

const STATUS_SHORT_LABEL = {
  200: '成功',
  201: '已创建',
  202: '已受理',
  204: '无内容',
  400: '参数错误',
  401: '未认证',
  403: '无权限',
  404: '不存在',
  406: '格式不支持',
  409: '状态冲突',
  410: '已失效',
  412: '版本冲突',
  413: '正文过大',
  415: '类型不支持',
  428: '缺少条件头',
  429: '限流/超额',
  500: '内部错误',
  502: '上游失败',
  503: '服务不可用',
  default: '其他错误',
}

function statusTone(status) {
  const code = Number(status)
  if (code >= 200 && code < 300) return 'success'
  if (code >= 400 && code < 500) return 'warn'
  return 'error'
}

function sortStatus(a, b) {
  if (a === 'default') return 1
  if (b === 'default') return -1
  return Number(a) - Number(b)
}

// 识别属于全站通用的错误说明（已提取到页面顶部「通用约定与公共错误」，无需在每个接口重复）
const GENERIC_ERROR_TRIGGERS = [
  '平台入口对缺少',
  '业务网关在转发前拒绝未知字段',
  '业务登录无法解析',
  '宿主授权被拒绝时',
  '控制器已关闭、流执行器或期限任务不可用',
  '读取 JSON 正文时 Content-Type',
  'JSON 正文超过该端点字节上限',
  '正文不是合法 UTF-8',
  '缺少 Authorization: Bearer',
  '令牌未通过签名、过期、吊销',
  '身份速率或认证失败速率超过入口限制',
  '服务未分类异常或依赖不可用',
]

function isGenericErrorRow(row) {
  const t = String(row.trigger || '')
  return GENERIC_ERROR_TRIGGERS.some(prefix => t.includes(prefix))
}

function buildCommonErrorResponses(document, isBusiness) {
  const errSchema = document.components?.schemas?.Error || contract.components?.schemas?.Error
  const errBlocks = errSchema ? [buildSchemaBlock(errSchema, document, { contentType: 'application/json', scope: 'Error' })] : []
  const codes = isBusiness
    ? ['400', '401', '403', '404', '409', '412', '429', '503']
    : ['400', '401', '403', '404', '409', '412', '413', '415', '429', '503']
  return codes.map(status => ({
    status,
    label: STATUS_SHORT_LABEL[status] || '',
    tone: statusTone(status),
    description: cleanText(explainStatus(status, '')),
    schemas: errBlocks,
  }))
}

function commonConventionSection(isBusiness) {
  const authText = isBusiness
    ? '所有接口沿用你业务系统现有的登录态（同源 Cookie + CSRF、`Authorization: Bearer` 或自定义登录头），路径基于后端配置的 `sparktide.http.path`（默认 `/api/ai`）。'
    : '所有接口统一使用 `Authorization: Bearer <token>` 认证；具体角色限制（如仅平台管理员、仅应用管理员、仅资源所有者）会在对应接口下方单独标出。'
  return (
    '\n## 通用约定与公共错误 {#common-conventions}\n\n' +
    `- **认证方式**：${authText}\n` +
    '- **防重与安全**：写操作请携带并保留 `Idempotency-Key`；请求超时或结果未确认时请先查询原状态，不要盲目自动重试。\n' +
    '- **公共错误响应**：以下通用 HTTP 错误状态码适用于本页所有接口，各接口章节只展示成功响应及该接口特有的错误状态；完整错误码见[公共错误码](../公共错误码.md)。\n\n' +
    '<ApiResponses :items="apiData.__commonErrors" />\n'
  )
}

function operation(route, method, op, methods, document, isBusiness, pageData) {
  const title = String(op.summary || `${method.toUpperCase()} ${route}`).trim()
  const anchor = operationAnchor(method, route)
  const descBlock = formatOperationDescription(op.description || '', isBusiness)

  let text = `\n### ${title} {#${anchor}}\n\n<ApiEndpoint method="${method.toUpperCase()}" path="${route}" />\n`
  if (descBlock) text += `\n${descBlock}\n`
  if (!isBusiness && unavailable(route)) {
    text += '\n::: warning 当前未开放\n当前版本暂未开放此接口，请以[能力与限制](../能力与限制.md)为准。\n:::\n'
  }

  const parameters = [...(methods.parameters || []), ...(op.parameters || [])].map(item => resolve(item, document))
  if (parameters.length) {
    text += '\n#### 请求参数\n\n| 参数名 | 位置 | 必填 | 类型 | 说明与约束 |\n| --- | --- | --- | --- | --- |\n'
    text += parameters.map(p => {
      const pSchema = resolve(p.schema || {}, document)
      const pType = formatScalarType(p.schema || {}, document)
      let pDesc = cleanText(fieldNote(`${method.toUpperCase()} ${route}`, p.name) || p.description || pSchema?.description || '')
      pDesc = pDesc
        .replace(/[；;，,]?\s*仅用于确定作用域[；;，,]?不构成认证或授权依据。?/g, '')
        .replace(/[；;，,]?\s*仅用于定位当前授权作用域内的记录[；;，,]?不构成身份或权限。?/g, '')
        .trim()
      const pConstraints = extractConstraints(pSchema || {})
      const detail = [pDesc, ...pConstraints].filter(Boolean).join('；') || '—'
      return `| \`${esc(p.name)}\` | ${p.in} | ${p.required ? '是' : '否'} | \`${esc(pType)}\` | ${esc(detail)} |`
    }).join('\n') + '\n'
  }

  let jsonBody = false
  let multipart = false
  const requestBodies = []
  if (op.requestBody) {
    const body = resolve(op.requestBody, document)
    text += '\n#### 请求正文\n'
    for (const [mime, content] of Object.entries(body.content || {})) {
      if (mime.includes('json')) jsonBody = true
      if (mime.includes('multipart')) multipart = true
      const idx = requestBodies.length
      requestBodies.push(buildSchemaBlock(content.schema || {}, document, {
        contentType: mime,
        required: body.required !== false,
        scope: `${method.toUpperCase()} ${route}`,
      }))
      text += `\n<ApiSchemaTree :schema="apiData['${anchor}'].requestBodies[${idx}]" />\n`
    }
  }

  // 只提取该接口专属的错误说明；全站通用的 4xx/5xx 已合并至页面顶部「通用约定与公共错误」
  const errRows = operationErrors({ method, route, business: isBusiness, jsonBody, multipart })
    .filter(row => !isGenericErrorRow(row))
  const errorsByStatus = new Map()
  for (const row of errRows) {
    if (!errorsByStatus.has(row.status)) errorsByStatus.set(row.status, [])
    errorsByStatus.get(row.status).push({
      code: row.code,
      trigger: cleanText(row.trigger),
      handling: cleanText(row.handling),
    })
  }

  const respMap = new Map()
  let defaultSchemas = []
  for (const [status, raw] of Object.entries(op.responses || {})) {
    const response = resolve(raw, document)
    const schemas = Object.entries(response.content || {}).map(([mime, entry]) =>
      buildSchemaBlock(entry.schema || {}, document, { contentType: mime, scope: `${method.toUpperCase()} ${route}` })
    )
    if (status === 'default') {
      defaultSchemas = schemas
      continue
    }
    const codeNum = Number(status)
    const isSuccess = codeNum >= 200 && codeNum < 300
    // 跳过没有专属错误说明的通用 4xx/5xx 响应
    if (!isSuccess && !errorsByStatus.has(status)) continue
    const meaning = cleanText(codeNum >= 400
      ? explainStatus(status, response.description)
      : (response.description || STATUS_SHORT_LABEL[status] || ''))
    respMap.set(status, {
      status,
      label: STATUS_SHORT_LABEL[status] || '',
      tone: statusTone(status),
      description: meaning,
      ...(schemas.length ? { schemas } : {}),
      ...(errorsByStatus.has(status) ? { errors: errorsByStatus.get(status) } : {}),
    })
  }

  // 补充该接口有专属错误说明的状态码
  for (const [status, list] of errorsByStatus) {
    if (respMap.has(status)) continue
    respMap.set(status, {
      status,
      label: STATUS_SHORT_LABEL[status] || '',
      tone: statusTone(status),
      description: cleanText(explainStatus(status, '')),
      ...(defaultSchemas.length ? { schemas: defaultSchemas } : {}),
      errors: list,
    })
  }

  const responses = [...respMap.values()].sort((a, b) => sortStatus(a.status, b.status))

  pageData[anchor] = {
    ...(requestBodies.length ? { requestBodies } : {}),
    responses,
  }

  text += `\n#### 响应\n\n<ApiResponses :items="apiData['${anchor}'].responses" />\n`
  return text
}

function group(route) {
  if (/\/(chat|runs|conversations|streaming)(\/|$)/.test(route) && !route.includes('/activity/')) return '聊天与任务'
  if (/\/(agents|tools|knowledge|ui-capabilities|model-providers|models|model-bindings|model-profiles|release-plans|releases|model-compatibility|\{kind\})(\/|$)/.test(route)) return '能力与知识'
  if (route === '/v1/me' || route === '/v1/me/profile' || /^\/v1\/apps(?:\/\{app\})?$/.test(route) || /\/(tokens|default-agent|agent-entries|credentials|identity-delegations?)(\/|$)/.test(route)) return '身份与应用'
  return '治理与运维'
}

const SUBGROUP_ORDER = {
  身份与应用: ['当前身份', '应用与默认入口', '访问令牌与身份委托', '托管凭据'],
  聊天与任务: ['发起对话与运行控制', '流式事件与能力', '会话管理与编辑', '排队追问与表单输入', '摘要、标题与推荐问题', '引用、文件成果与运行明细'],
  能力与知识: ['应用资源注册与发布', '全局模型目录', '版本计划与发布', '模型兼容性与健康探测', '托管知识文档与解析', '向量索引与知识评测'],
  治理与运维: ['配额、账单与人工对账', '告警规则与处置', '审计与归档维护', '监控指标与运维状态', '质量评测', '留存清理与脱敏配置', '能力租约与协议元信息'],
  业务聊天接口: ['对话与运行控制', '会话管理', '排队追问与即时引导', '摘要、标题与推荐问题', '引用预览与文件成果'],
}

function subgroup(pageName, route) {
  if (pageName === '身份与应用') {
    if (route.startsWith('/v1/me')) return '当前身份'
    if (route.includes('/credentials')) return '托管凭据'
    if (route.includes('/tokens') || route.includes('/identity-delegation')) return '访问令牌与身份委托'
    return '应用与默认入口'
  }
  if (pageName === '聊天与任务') {
    if (route.includes('/streaming/') || route.endsWith('/stream') || route.endsWith('/events')) return '流式事件与能力'
    if (route.includes('/follow-ups') || route.includes('/inputs/')) return '排队追问与表单输入'
    if (route.includes('/summary') || route.includes('/title/') || route.includes('/suggestions') || route.includes('/metadata-operations/')) return '摘要、标题与推荐问题'
    if (route.includes('/citations/') || route.includes('/artifacts/') || route.includes('/tool-executions') || route.includes('/model-invocations') || route.endsWith('/trace')) return '引用、文件成果与运行明细'
    if (route.includes('/conversations')) return '会话管理与编辑'
    return '发起对话与运行控制'
  }
  if (pageName === '能力与知识') {
    if (route.startsWith('/v1/model-providers') || route.startsWith('/v1/models')) return '全局模型目录'
    if (route.includes('/release-plans') || route.includes('/releases')) return '版本计划与发布'
    if (route.includes('/model-compatibility') || route.includes('/model-bindings/')) return '模型兼容性与健康探测'
    if (route.includes('/vectors') || route.includes('/retrieval-debug') || route.includes('/evaluations')) return '向量索引与知识评测'
    if (route.includes('/knowledge/')) return '托管知识文档与解析'
    return '应用资源注册与发布'
  }
  if (pageName === '治理与运维') {
    if (route.includes('/quotas') || route.includes('/quota-reservations') || route.includes('/model-invocations') || route.includes('/tool-executions')) return '配额、账单与人工对账'
    if (route.includes('/alert-rules') || route.includes('/alerts')) return '告警规则与处置'
    if (route.includes('/audit') || route.includes('/maintenance/archive')) return '审计与归档维护'
    if (route.includes('/eval-') || route.includes('/evaluations')) return '质量评测'
    if (route.includes('/retention') || route.includes('/redaction')) return '留存清理与脱敏配置'
    if (route.includes('/leases') || route.includes('/managed-definitions') || route.includes('/follow-ups/') || route === '/v1/openapi' || route.startsWith('/v1/schemas/')) return '能力租约与协议元信息'
    return '监控指标与运维状态'
  }
  if (pageName === '业务聊天接口') {
    if (route.includes('/follow-ups')) return '排队追问与即时引导'
    if (route.includes('/summary') || route.includes('/title/') || route.includes('/suggestions') || route.includes('/metadata-operations/')) return '摘要、标题与推荐问题'
    if (route.includes('/citations/') || route.includes('/artifacts/')) return '引用预览与文件成果'
    if (route.includes('/conversations')) return '会话管理'
    return '对话与运行控制'
  }
  return '其他接口'
}

function renderCategorizedSections(pageName, buckets) {
  const order = SUBGROUP_ORDER[pageName] || []
  const names = [...buckets.keys()].sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    if (ia >= 0 && ib >= 0) return ia - ib
    if (ia >= 0) return -1
    if (ib >= 0) return 1
    return a.localeCompare(b, 'zh-CN')
  })
  return names.map(sub => `\n## ${sub}\n` + buckets.get(sub)).join('')
}

let count = 0
const groups = new Map()
const groupData = new Map()
for (const [route, methods] of Object.entries(contract.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue
    const name = group(route)
    const sub = subgroup(name, route)
    if (!groups.has(name)) groups.set(name, new Map())
    if (!groupData.has(name)) groupData.set(name, {})
    const buckets = groups.get(name)
    buckets.set(sub, (buckets.get(sub) || '') + operation(route, method, op, methods, contract, false, groupData.get(name)))
    count++
  }
}

const written = []
const dataImport = name => `<script setup>\nimport apiData from '../../../.vitepress/api-data/${version}/${name}.json'\n</script>\n\n`

for (const [name, buckets] of groups) {
  const data = { __commonErrors: buildCommonErrorResponses(contract, false), ...groupData.get(name) }
  const dataFile = path.join(dataRoot, `${name}.json`)
  await writeFile(dataFile, JSON.stringify(data, null, 2) + '\n')
  const file = path.join(root, `${name}.md`)
  const body = renderCategorizedSections(name, buckets)
  await writeFile(file, meta(name, '[2, 3]') + dataImport(name) + warning + '[HTTP 接口总览](README.md) · [公共错误码](../公共错误码.md)\n' + commonConventionSection(false) + body)
  written.push(file)
}

let businessCount = 0
const businessData = {}
const businessBuckets = new Map()
for (const [route, methods] of Object.entries(business.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue
    const sub = subgroup('业务聊天接口', route)
    businessBuckets.set(sub, (businessBuckets.get(sub) || '') + operation(route, method, op, methods, business, true, businessData))
    businessCount++
  }
}
await writeFile(path.join(dataRoot, '业务聊天接口.json'), JSON.stringify({ __commonErrors: buildCommonErrorResponses(business, true), ...businessData }, null, 2) + '\n')
const businessFile = path.join(root, '业务聊天接口.md')
await writeFile(
  businessFile,
  meta('业务聊天接口', '[2, 3]') + dataImport('业务聊天接口') + warning +
  '本页为业务后端 SDK 暴露的 `/api/ai` 聊天网关接口。浏览器直接调用本组接口并沿用原有业务登录态，平台密钥始终留在业务后端。\n\n[HTTP 接口总览](README.md) · [公共错误码](../公共错误码.md) · [HTTP 接入指南](../../开发接入/HTTP接入.md)\n' +
  commonConventionSection(true) +
  renderCategorizedSections('业务聊天接口', businessBuckets)
)
written.push(businessFile)

const readme = path.join(root, 'README.md')
await writeFile(
  readme,
  meta('HTTP 接口') + warning +
  `当前文档对应启澜平台 **${version}**（HTTP 协议版本 \`${contract.info.version}\`）。所有接口页面均已支持**参数与响应结构内联展开**及**响应状态码标签页切换**，无需跳转即可完整查看字段与示例 JSON。\n\n` +
  `## 按场景查阅\n\n` +
  [...groups.keys(), '业务聊天接口'].map(name => `- [${name}](${name}.md)`).join('\n') +
  `\n\n## 错误码参考\n\n每个接口的响应标签页已直接附带对应状态码的常见错误与处理建议；完整错误码与领域错误索引见[公共错误码](../公共错误码.md)。\n\n` +
  `## 下载 OpenAPI 与 Schema 文件\n\n` +
  ['openapi.json', 'business-chat.openapi.json', 'agent-event.schema.json', ...(hasEventV2 ? ['agent-event-v2.schema.json'] : []), 'knowledge-callback.schema.json', 'remote-model.schema.json'].map(name => `- [${name}](${download}/${name})`).join('\n') +
  '\n\n## 调用前注意\n\n1. 浏览器只调用业务后端聊天网关（`/api/ai`）；平台接口供后端与受控运维客户端调用。\n2. 身份校验始终由认证层决定，请求体中的 `appId` 或 `context` 不能代替权限。\n3. 写操作请携带并保留 `Idempotency-Key`；结果未确认时先查询原状态，不要盲目重试。\n4. HTTP 返回 200 / 202 仅表示任务已受理，最终结果请以流式事件或任务终态为准。\n'
)
written.push(readme)

{
  const errorPage = path.resolve('docs', version, '参考资料/公共错误码.md')
  await writeFile(errorPage, meta('公共错误码') + publicErrorMarkdown() + domainErrorMarkdown())
  written.push(errorPage)
}

await generateEventProtocolData()

const placeholder = /结构化错误|请求被拒绝；检查认证、权限、输入及受控错误码/
for (const file of written) {
  if (file.endsWith('数据结构.md') || file.endsWith('业务数据结构.md')) continue
  const text = await readFile(file, 'utf8')
  if (placeholder.test(text)) throw new Error('仍有泛化错误占位：' + file)
  const headings = [...text.matchAll(/^## (.+)$/gm)].map(item => item[1])
  if (headings.some(item => /^(GET|POST|PUT|PATCH|DELETE) /.test(item))) throw new Error('操作标题仍是方法路径：' + file)
}

console.log(`已生成 ${version}：${count} 个平台操作、${businessCount} 个业务网关操作、${Object.keys(contract.components.schemas).length} 个平台数据结构`)

function domainErrorMarkdown() {
  let text = `\n## 领域错误码索引 {#领域错误码索引}\n\n以下按业务领域说明 ${version} 中的错误码。状态列表示错误对象定义的 HTTP 状态，部分执行期错误也会直接记录在任务或流式事件中。对结果未确认的写操作请先核对原记录，不要自动重试。\n`
  const categories = [...new Set(Object.values(domainErrors).map(item => item.category))]
  for (const category of categories) {
    text += `\n### ${esc(category)}\n\n| error.code | 状态 | 含义与触发条件 | 处理方式 |\n| --- | --- | --- | --- |\n`
    for (const [code, item] of Object.entries(domainErrors).sort(([a], [b]) => a.localeCompare(b))) {
      if (item.category !== category) continue
      text += `| \`${code}\` | ${domainStatuses[code].join(' / ')} | ${esc(item.meaning)} | ${esc(item.handling)} |\n`
    }
  }
  return text
}

async function generateEventProtocolData() {
  const schema = await readContract(hasEventV2 ? 'agent-event-v2.schema.json' : 'agent-event.schema.json')
  const COMMON_AGENT_CTX = new Set(['agentCallId', 'parentAgentCallId', 'depth', 'agentId', 'agentVersion'])

  const FIELD_GUIDE = {
    agentCallId: '本次智能体调用的唯一标识；用来把同一次调用下的模型、工具、知识与卡片事件串联起来。',
    parentAgentCallId: '父级智能体调用 ID（主智能体为 null）；用于构建主/子智能体树形调用链。',
    depth: '嵌套深度（0 表示主智能体，>=1 表示被委派的子智能体）；客户端可据此决定是否折叠展示子步骤。',
    agentId: '当前执行的智能体标识，对应后端 @Agent(name = ...)。',
    agentVersion: '当前执行的智能体精确版本号（如 1.0.0）。',

    'message.started.status': '任务启动后的初始状态（通常为 RUNNING）；客户端据此展示“思考中/生成中”状态。',
    'status.changed.status': '任务最新状态（如 RUNNING、WAITING_CONFIRMATION、CANCELLING）；客户端据此切换输入栏、停止按钮或等待确认提示。',
    'text.delta.text': '本次新增的正文文本片段；客户端直接追加拼接到当前助手消息末尾即可实现打字机流式输出。',
    'message.completed.status': '任务最终状态（SUCCEEDED / FAILED / CANCELLED / TIMED_OUT）；收到后结束本次流式加载，按终态更新界面。',
    'message.completed.createdAt': '任务创建时间戳（Unix 毫秒）；可用于计算耗时或展示消息时间。',
    'message.completed.finishedAt': '任务结束时间戳（Unix 毫秒）；与 createdAt 相减即为本次总耗时。',

    'agent.completed.status': '本次智能体调用的执行结果状态（如 SUCCEEDED / FAILED）。',
    'agent.completed.result': '智能体执行完成后的汇总结果对象（含最终文本、结构化输出或子智能体返回值）。',
    'agent.completed.usage': '本次智能体调用累计消耗的步数、工具次数、预算单位与模型用量汇总。',
    'agent.completed.errorCode': '失败时的错误码（成功时为 null）；可对照公共错误码提示用户或记录诊断日志。',
    'model.started.invocationId': '本次模型调用的唯一 ID，用于与随后的 model.completed 事件配对。',
    'model.started.stepId': '所属思考步骤 ID；同一步内若发生备选模型切换，stepId 相同而 attempt 递增。',
    'model.started.attempt': '当前步骤内的第几次模型尝试（从 1 开始）；>1 表示触发了备选模型容灾切换。',
    'model.started.binding': '实际选中的模型绑定标识（id@version）。',
    'model.started.model': '发往厂商接口的真实模型名称（如 deepseek-chat）。',
    'model.started.selectionReason': '选择该候选模型的原因（如首选、成本优先或容灾切换）。',
    'model.completed.invocationId': '与 model.started 配对的本次模型调用 ID。',
    'model.completed.stepId': '所属思考步骤 ID。',
    'model.completed.attempt': '当前尝试序号（从 1 开始）。',
    'model.completed.binding': '实际调用的模型绑定标识。',
    'model.completed.model': '实际调用的厂商模型名称。',
    'model.completed.selectionReason': '该次模型选择原因。',
    'model.completed.status': '本次模型调用状态（SUCCEEDED / FAILED / TIMED_OUT 等）。',
    'model.completed.errorCode': '模型调用失败时的错误码（成功时为 null）。',
    'model.completed.outputStarted': '失败或中断前是否已经开始输出内容；为 true 时平台不会静默切换备选模型重跑。',
    'model.completed.usage': '厂商返回的 Token 用量明细（inputTokens / outputTokens 等）；缺失时为 null。',
    'model.completed.cost': '按配置单价估算的本次费用；若用量不完整或未配单价则为 null（未知不等于 0）。',

    'tool.started.callId': '本次工具调用的唯一 ID，用于与 tool.completed 配对，也是业务写操作的幂等键。',
    'tool.started.toolId': '被调用的业务工具名称，对应后端 @Tool(name = ...)。',
    'tool.started.version': '被调用工具的版本号。',
    'tool.started.effect': '工具副作用级别：READ（只读）、WRITE（写操作）、DANGEROUS（高危操作）；前端可据此展示不同图标或提示。',
    'tool.completed.callId': '与 tool.started 配对的调用 ID。',
    'tool.completed.toolId': '完成的工具名称。',
    'tool.completed.status': '工具执行终态（SUCCEEDED / FAILED / REJECTED / UNKNOWN 等）；UNKNOWN 表示结果待核实，不可自动重放。',

    'knowledge.planned.retrievalId': '本次知识检索任务的唯一 ID，用于串联 knowledge.retrieved 与 knowledge.fused。',
    'knowledge.planned.mode': '知识路由模式：EAGER（回合前自动查）、ON_DEMAND（模型按需查）、AUTO（结合）。',
    'knowledge.planned.sources': '计划检索的知识库来源列表，前端可据此展示“正在检索：XX手册”。',
    'knowledge.retrieved.knowledgeId': '被检索的知识库 ID。',
    'knowledge.retrieved.knowledgeVersion': '被检索的知识库版本。',
    'knowledge.retrieved.count': '该知识库本次命中的片段数量。',
    'knowledge.retrieved.retrievalId': '所属知识检索任务 ID。',
    'knowledge.retrieved.status': '单源检索状态（成功、跳过或失败）。',
    'knowledge.retrieved.errorCode': '该知识源检索失败或被跳过时的错误码。',
    'knowledge.retrieved.selectionReason': '命中该知识库的路由原因（如关键词规则、标签匹配）。',
    'knowledge.fused.retrievalId': '所属知识检索任务 ID。',
    'knowledge.fused.count': '多来源融合重排后最终进入模型上下文的片段总数。',
    'knowledge.fused.rerank': '使用的重排策略（NONE 或 LEXICAL）。',
    'knowledge.fused.usage': '本次知识检索消耗的统计信息。',
    'citation.created.id': '候选引用 ID；调用预览接口 GET /runs/{runId}/citations/{id}/preview 时传入此值。',
    'citation.created.documentId': '命中的知识文档 ID。',
    'citation.created.title': '引用文档标题，用于前端展示来源名称。',
    'citation.created.source': '来源描述或路径标识。',
    'citation.created.knowledgeId': '所属知识库 ID。',
    'citation.created.knowledgeVersion': '所属知识库版本。',
    'citation.created.score': '原始检索相关度得分。',
    'citation.created.fusionScore': '多源融合重排后的综合得分。',
    'citation.created.chunkId': '命中的文档切片 ID。',
    'citation.created.sourceRef': '源文档定位信息（如页码、章节或外部标识）。',
    'citation.created.itemId': '关联的知识条目 ID。',
    'citation.created.retrievalId': '所属知识检索任务 ID。',
    'citation.created.metadata': '文档附带的扩展元数据（仅供展示，不作为权限依据）。',
    'citation.verified.references': '通过当前用户权限与真实性核验的引用清单，客户端应以核验后的列表为准渲染角标。',
    'reference.cited.items': '最终在回答正文中实际被引用的来源数组（含 kind、title、summary、previewAvailable）；前端据此渲染消息底部的“参考来源”列表，previewAvailable 为 true 时可点击调预览接口。',

    'ui.created.component': '要渲染的卡片组件标识（对应前端 defineAiComponent 的 name 或通用组件如 common.genui-form）。',
    'ui.created.version': '组件精确版本号；前端需按 component@version 精确匹配已注册组件，匹配不到时显示兜底文案。',
    'ui.created.props': '传给前端组件的已校验属性对象，直接作为组件 props 渲染。',
    'ui.created.inputRequestId': '仅阻塞式表单/问卷携带；前端在用户提交表单后，用此 ID 调用 POST /conversations/{id}/inputs/{inputRequestId}/answer 回传答案。',
    'confirmation.required.confirmationId': '本次审批请求唯一 ID；用户点击同意/拒绝后调用 POST /runs/{runId}/confirm 时必传。',
    'confirmation.required.toolId': '请求执行的高危工具名称，用于在确认弹窗中告知用户将要执行什么操作。',
    'confirmation.required.version': '目标工具版本号。',
    'confirmation.required.arguments': 'AI 计划传给该工具的具体参数，前端应在弹窗中清晰展示给用户核对。',
    'confirmation.required.argumentsHash': '参数摘要哈希，用于确保用户批准的参数与实际执行完全一致。',
    'confirmation.required.expiresAt': '审批过期时间戳（Unix 毫秒）；超过此时间未操作审批将自动失效，前端可据此展示倒计时。',

    'usage.updated.budgetUnits': '当前已消耗的字符预算单位。',
    'usage.updated.steps': '当前已执行的思考步数。',
    'usage.updated.toolCalls': '当前已调用的业务工具总次数。',
    'usage.updated.agentCalls': '当前已委派的子智能体调用次数。',
    'usage.updated.providerUsage': '累计的模型供应商 Token 用量汇总。',
    'usage.updated.cost': '累计估算费用对象（按币种统计；缺失单价或用量不完整时可能为未知）。',
    'usage.updated.scopeUsage': '按作用域细分的用量明细。',
    'usage.updated.modelInvocationIds': '已关联的模型调用 ID 列表，可用于排障追踪。',
    'usage.updated.citationIds': '已关联的引用 ID 列表。',
    'error.code': '机器可读错误码（如 QUOTA_EXCEEDED、MODEL_TIMED_OUT）；前端应按此码映射友好提示，详见公共错误码。',
    'error.message': '脱敏后的可读错误描述，可直接展示或记入前端诊断日志。',
    'error.retryable': '是否属于临时性错误；注意：即使为 true，也绝不能对写操作做静默自动重放，须由用户确认或先查询原任务状态。',
  }

  function applyFieldGuides(nodes, evName) {
    return nodes.map(n => {
      const key = `${evName}.${n.name}`
      const guide = FIELD_GUIDE[key] || FIELD_GUIDE[n.name]
      const updated = { ...n, ...(guide ? { description: guide } : {}) }
      if (updated.children) updated.children = applyFieldGuides(updated.children, evName)
      return updated
    })
  }

  const out = {}
  for (const ev of schema.properties.event.enum) {
    // 合并事件族的公共字段及单事件约束。依赖 data 内容的条件保留在完整 Schema 中。
    const rules = schema.allOf.filter(rule => {
      const condition = rule.if?.properties
      return !condition?.data && (condition?.event?.const === ev || condition?.event?.enum?.includes(ev))
    }).map(rule => rule.then.properties.data)
    if (!rules.length) throw new Error(`事件缺少数据定义：${ev}`)
    const dataSchema = rules.length === 1 ? rules[0] : {
      ...rules[0], properties: Object.assign({}, ...rules.map(rule => rule.properties)),
      required: [...new Set(rules.flatMap(rule => rule.required ?? []))],
    }

    let filteredSchema = dataSchema
    if (ev !== 'agent.started' && dataSchema.properties) {
      const props = {}
      for (const [k, v] of Object.entries(dataSchema.properties)) {
        if (!COMMON_AGENT_CTX.has(k)) props[k] = v
      }
      filteredSchema = {
        ...dataSchema,
        properties: props,
        required: (dataSchema.required || []).filter(k => !COMMON_AGENT_CTX.has(k)),
      }
    }

    const block = buildSchemaBlock(filteredSchema, schema, { contentType: 'application/json', scope: ev })
    if (block.nodes) block.nodes = applyFieldGuides(block.nodes, ev)
    block.schemaName = ev
    out[ev] = block
  }

  await writeFile(path.join(dataRoot, '事件协议.json'), JSON.stringify(out, null, 2) + '\n')
}
