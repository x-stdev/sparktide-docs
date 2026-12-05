<script setup lang="ts">
import { computed, ref, watch } from 'vue'

export interface SchemaFieldNode {
  name: string
  type: string
  refName?: string
  required?: boolean
  description?: string
  constraints?: string[]
  children?: SchemaFieldNode[]
  branches?: { label: string; nodes: SchemaFieldNode[] }[]
}

const props = defineProps<{
  node: SchemaFieldNode
  depth: number
  expandSignal?: number
  collapseSignal?: number
}>()

const hasNested = Boolean((props.node.children && props.node.children.length) || (props.node.branches && props.node.branches.length))
const open = ref(props.depth < 1)

// 短说明放同行（Apifox 风格），长说明或容器对象说明放次行
const inlineDesc = computed(() => Boolean(props.node.description && !hasNested && props.node.description.length <= 28))

const parsedConstraints = computed(() =>
  (props.node.constraints || []).map(raw => {
    const idx = raw.indexOf(':')
    if (idx > 0) {
      return { key: raw.slice(0, idx + 1), val: raw.slice(idx + 1).trim() }
    }
    return { key: '', val: raw }
  })
)

watch(() => props.expandSignal, () => {
  if (hasNested) open.value = true
})
watch(() => props.collapseSignal, () => {
  if (hasNested) open.value = false
})
</script>

<template>
  <div class="af-node" :class="{ 'is-child': depth > 0, 'is-expandable': hasNested }">
    <div class="af-row" @click="hasNested ? (open = !open) : undefined">
      <div class="af-main">
        <div class="af-line-top">
          <span v-if="hasNested" class="af-caret" :class="{ 'is-open': open }">▸</span>
          <code class="af-name">{{ node.name }}</code>
          <span class="af-type">{{ node.type }}</span>
          <span v-if="node.refName" class="af-ref">({{ node.refName }})</span>
          <span v-if="inlineDesc" class="af-desc-inline">{{ node.description }}</span>
        </div>

        <p v-if="node.description && !inlineDesc" class="af-desc-block">{{ node.description }}</p>

        <div v-if="parsedConstraints.length" class="af-meta-line">
          <span v-for="(c, idx) in parsedConstraints" :key="idx" class="af-meta-item">
            <span v-if="c.key" class="af-meta-key">{{ c.key }}</span>
            <code class="af-meta-val">{{ c.val }}</code>
          </span>
        </div>
      </div>

      <div class="af-req">
        <span v-if="node.required" class="af-req-yes">必需</span>
        <span v-else class="af-req-no">可选</span>
      </div>
    </div>

    <div v-if="hasNested && open" class="af-children">
      <template v-if="node.children && node.children.length">
        <ApiSchemaNode
          v-for="(child, idx) in node.children"
          :key="`${child.name}-${idx}`"
          :node="child"
          :depth="depth + 1"
          :expand-signal="expandSignal"
          :collapse-signal="collapseSignal"
        />
      </template>

      <template v-if="node.branches && node.branches.length">
        <div v-for="(branch, bIdx) in node.branches" :key="bIdx" class="af-branch">
          <div class="af-branch-label">{{ branch.label }}</div>
          <ApiSchemaNode
            v-for="(child, idx) in branch.nodes"
            :key="`${branch.label}-${child.name}-${idx}`"
            :node="child"
            :depth="depth + 1"
            :expand-signal="expandSignal"
            :collapse-signal="collapseSignal"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.af-node {
  position: relative;
}
.af-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 16px;
  border-radius: 6px;
  transition: background-color 0.12s ease;
}
.af-node.is-expandable > .af-row {
  cursor: pointer;
}
.af-node.is-expandable > .af-row:hover {
  background: var(--vp-c-bg-soft);
}
.af-main {
  min-width: 0;
  flex: 1 1 auto;
}
.af-line-top {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 8px;
  line-height: 1.6;
}
.af-caret {
  display: inline-block;
  margin-left: -14px;
  margin-right: -2px;
  width: 12px;
  font-size: 10px;
  color: var(--vp-c-text-3);
  transition: transform 0.14s ease, color 0.14s ease;
  flex-shrink: 0;
}
.af-caret.is-open {
  transform: rotate(90deg);
}
.af-node.is-expandable > .af-row:hover .af-caret {
  color: var(--vp-c-text-1);
}
.af-name {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 5px;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-weight: 600;
  color: #176cbd;
  background: rgba(23, 108, 189, 0.1);
  line-height: 1.45;
}
:global(.dark) .af-name {
  color: #6cb6ff;
  background: rgba(56, 139, 253, 0.15);
}
.af-type {
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.af-ref {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  color: var(--vp-c-text-3);
}
.af-desc-inline {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.af-desc-block {
  margin: 5px 0 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}
.af-meta-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  margin-top: 6px;
  font-size: 12.5px;
}
.af-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.af-meta-key {
  color: var(--vp-c-text-3);
}
.af-meta-val {
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 1.45;
  word-break: break-all;
}
.af-req {
  flex-shrink: 0;
  font-size: 12.5px;
  line-height: 1.6;
  padding-top: 1px;
}
.af-req-yes {
  color: #e8891c;
  font-weight: 500;
}
:global(.dark) .af-req-yes {
  color: #f59e0b;
}
.af-req-no {
  color: var(--vp-c-text-3);
}

/* Apifox 风格 L 形圆角树形连接线 */
.af-children {
  position: relative;
  margin: 2px 0 4px 26px;
  padding-left: 16px;
}
.af-children::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 18px;
  left: 0;
  width: 1px;
  background: var(--vp-c-divider);
}
.af-children > .af-node::before {
  content: '';
  position: absolute;
  top: 0;
  left: -16px;
  width: 14px;
  height: 19px;
  border-left: 1px solid var(--vp-c-divider);
  border-bottom: 1px solid var(--vp-c-divider);
  border-bottom-left-radius: 6px;
  pointer-events: none;
}
.af-children > .af-node > .af-row {
  padding: 6px 16px 6px 8px;
}
.af-branch {
  margin: 4px 0;
}
.af-branch-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--st-accent);
  padding: 4px 8px;
}
</style>
