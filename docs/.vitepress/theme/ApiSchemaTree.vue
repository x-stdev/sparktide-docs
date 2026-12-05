<script setup lang="ts">
import { computed, ref } from 'vue'
import ApiSchemaNode, { type SchemaFieldNode } from './ApiSchemaNode.vue'

export interface SchemaBlock {
  contentType?: string
  required?: boolean
  schemaName?: string
  summaryType?: string
  description?: string
  nodes?: SchemaFieldNode[]
  branches?: { label: string; nodes: SchemaFieldNode[] }[]
  example?: string
}

const props = defineProps<{
  schema: SchemaBlock
  title?: string
}>()

const view = ref<'fields' | 'example'>('fields')
const expandSignal = ref(0)
const collapseSignal = ref(0)
const copied = ref(false)

function escapeHtml(str: string) {
  return str.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const highlightedExample = computed(() => {
  const raw = props.schema.example
  if (!raw) return ''
  const escaped = escapeHtml(raw)
  return escaped.replace(
    /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      if (match.startsWith('"')) {
        if (match.endsWith(':')) {
          const key = match.slice(0, -1)
          return `<span class="jk">${key}</span><span class="jp">:</span>`
        }
        return `<span class="js">${match}</span>`
      }
      if (match === 'true' || match === 'false') return `<span class="jb">${match}</span>`
      if (match === 'null') return `<span class="jn">${match}</span>`
      return `<span class="jnum">${match}</span>`
    }
  )
})

async function copyExample() {
  if (!props.schema.example) return
  try {
    await navigator.clipboard.writeText(props.schema.example)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1500)
  } catch {
    // 忽略剪贴板权限受限
  }
}

const hasNested = computed(() => {
  const check = (list?: SchemaFieldNode[]) =>
    Boolean(list?.some(n => (n.children && n.children.length) || (n.branches && n.branches.length)))
  return check(props.schema.nodes) || Boolean(props.schema.branches?.some(b => check(b.nodes)))
})
</script>

<template>
  <div class="af-box">
    <div class="af-bar">
      <div class="af-bar-left">
        <span class="af-bar-title">{{ title || 'Body 参数' }}</span>
        <span v-if="schema.contentType" class="af-pill">{{ schema.contentType }}</span>
        <span v-if="schema.schemaName" class="af-schema-tag">{{ schema.schemaName }}</span>
        <span v-else-if="schema.summaryType" class="af-schema-tag">{{ schema.summaryType }}</span>
      </div>
      <div class="af-bar-right">
        <template v-if="view === 'fields' && hasNested">
          <button type="button" class="af-bar-btn" @click="expandSignal++">展开</button>
          <button type="button" class="af-bar-btn" @click="collapseSignal++">折叠</button>
        </template>
        <template v-if="view === 'example' && schema.example">
          <button type="button" class="af-bar-btn" @click="copyExample">{{ copied ? '已复制' : '复制' }}</button>
        </template>
        <div v-if="schema.example" class="af-switch">
          <button type="button" :class="{ active: view === 'fields' }" @click="view = 'fields'">字段</button>
          <button type="button" :class="{ active: view === 'example' }" @click="view = 'example'">示例 JSON</button>
        </div>
      </div>
    </div>

    <div v-if="view === 'fields'" class="af-body">
      <template v-if="schema.nodes && schema.nodes.length">
        <ApiSchemaNode
          v-for="(node, idx) in schema.nodes"
          :key="`${node.name}-${idx}`"
          :node="node"
          :depth="0"
          :expand-signal="expandSignal"
          :collapse-signal="collapseSignal"
        />
      </template>

      <template v-else-if="schema.branches && schema.branches.length">
        <div v-for="(branch, bIdx) in schema.branches" :key="bIdx" class="af-root-branch">
          <div class="af-root-branch-title">{{ branch.label }}</div>
          <ApiSchemaNode
            v-for="(node, idx) in branch.nodes"
            :key="`${branch.label}-${node.name}-${idx}`"
            :node="node"
            :depth="0"
            :expand-signal="expandSignal"
            :collapse-signal="collapseSignal"
          />
        </div>
      </template>

      <div v-else class="af-scalar">
        <span class="af-pill">{{ schema.summaryType || '无正文' }}</span>
        <span v-if="schema.description" class="af-scalar-desc">{{ schema.description }}</span>
      </div>
    </div>

    <pre v-else class="af-example"><code v-html="highlightedExample" /></pre>
  </div>
</template>

<style scoped>
.af-box {
  margin: 10px 0 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg);
  overflow: hidden;
}
.af-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.af-bar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.af-bar-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.af-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.af-schema-tag {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.af-bar-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.af-bar-btn {
  padding: 3px 9px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}
.af-bar-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.af-switch {
  display: inline-flex;
  padding: 2px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
}
.af-switch button {
  padding: 2px 9px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--vp-c-text-2);
  background: transparent;
  border: 0;
  cursor: pointer;
}
.af-switch button.active {
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-weight: 600;
}
.af-body {
  padding: 8px 6px 10px 14px;
}
.af-root-branch + .af-root-branch {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--vp-c-divider);
}
.af-root-branch-title {
  padding: 4px 16px;
  font-size: 12px;
  font-weight: 600;
  color: var(--st-accent);
}
.af-scalar {
  padding: 8px 16px;
  font-size: 13px;
  color: var(--vp-c-text-2);
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.af-example {
  margin: 0;
  padding: 14px 16px;
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  line-height: 1.7;
  overflow-x: auto;
  background: var(--vp-code-block-bg);
  color: var(--vp-c-text-2);
}
.af-example :deep(.jk) { color: #0550ae; }
.af-example :deep(.js) { color: #0a7d4f; }
.af-example :deep(.jnum) { color: #b45309; }
.af-example :deep(.jb) { color: #8250df; }
.af-example :deep(.jn) { color: #cf222e; }
.af-example :deep(.jp) { color: var(--vp-c-text-3); }
:global(.dark) .af-example :deep(.jk) { color: #79c0ff; }
:global(.dark) .af-example :deep(.js) { color: #7ee787; }
:global(.dark) .af-example :deep(.jnum) { color: #f2cc60; }
:global(.dark) .af-example :deep(.jb) { color: #d2a8ff; }
:global(.dark) .af-example :deep(.jn) { color: #ff7b72; }
</style>
