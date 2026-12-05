<script setup lang="ts">
import { computed, ref } from 'vue'
import ApiSchemaTree, { type SchemaBlock } from './ApiSchemaTree.vue'

export interface ApiErrorItem {
  code: string
  trigger: string
  handling: string
}

export interface ApiResponseItem {
  status: string
  label: string
  tone: 'success' | 'warn' | 'error'
  description: string
  schemas?: SchemaBlock[]
  errors?: ApiErrorItem[]
}

const props = defineProps<{
  items: ApiResponseItem[]
  note?: string
}>()

const defaultIndex = computed(() => {
  const ok = props.items.findIndex(item => item.tone === 'success')
  return ok >= 0 ? ok : 0
})

const activeIndex = ref(defaultIndex.value)
const current = computed(() => props.items[activeIndex.value] || props.items[0])
</script>

<template>
  <div v-if="items && items.length" class="api-responses">
    <div class="api-resp-tabs" role="tablist" aria-label="HTTP 响应状态码">
      <button
        v-for="(item, idx) in items"
        :key="item.status"
        type="button"
        role="tab"
        class="api-resp-tab"
        :class="[`is-${item.tone}`, { 'is-active': idx === activeIndex }]"
        :title="item.label ? `${item.status} ${item.label}` : item.status"
        :aria-selected="idx === activeIndex"
        @click="activeIndex = idx"
      >
        <span class="api-resp-dot" />
        <span class="api-resp-code">{{ item.status }}</span>
      </button>
    </div>

    <div v-if="current" class="api-resp-panel" role="tabpanel">
      <p v-if="current.description || current.label" class="api-resp-desc">
        <strong v-if="current.label" class="api-resp-status-title">{{ current.status }} {{ current.label }}</strong>
        <span v-if="current.description">{{ current.description }}</span>
      </p>

      <div v-if="current.errors && current.errors.length" class="api-resp-errors">
        <div class="api-resp-errors-title">常见错误码与处理建议</div>
        <div v-for="(err, idx) in current.errors" :key="`${err.code}-${idx}`" class="api-err-card">
          <div class="api-err-code"><code>{{ err.code }}</code></div>
          <div class="api-err-detail">
            <div class="api-err-line"><strong>触发条件：</strong>{{ err.trigger }}</div>
            <div class="api-err-line"><strong>处理建议：</strong>{{ err.handling }}</div>
          </div>
        </div>
      </div>

      <template v-if="current.schemas && current.schemas.length">
        <ApiSchemaTree v-for="(schema, idx) in current.schemas" :key="idx" :schema="schema" title="返回数据" />
      </template>
      <div v-else class="api-resp-empty">无响应正文</div>

      <p v-if="note && current.tone !== 'success'" class="api-resp-note">{{ note }}</p>
    </div>
  </div>
</template>

<style scoped>
.api-responses {
  margin: 12px 0 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 9px;
  background: var(--vp-c-bg);
  overflow: hidden;
}
.api-resp-tabs {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 2px;
  padding: 0 10px;
  background: var(--vp-c-bg-soft);
  border-bottom: 1px solid var(--vp-c-divider);
  overflow-x: auto;
  scrollbar-width: none;
}
.api-resp-tabs::-webkit-scrollbar {
  display: none;
}
.api-resp-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  white-space: nowrap;
  padding: 9px 11px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}
.api-resp-tab:hover {
  color: var(--vp-c-text-1);
}
.api-resp-tab.is-active {
  color: var(--vp-c-text-1);
  font-weight: 600;
  border-bottom-color: var(--vp-c-brand-1);
}
.api-resp-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.api-resp-tab.is-success .api-resp-dot { background: #10b981; }
.api-resp-tab.is-warn .api-resp-dot { background: #f59e0b; }
.api-resp-tab.is-error .api-resp-dot { background: #ef4444; }
.api-resp-code {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
}
.api-resp-panel {
  padding: 14px 16px;
}
.api-resp-desc {
  margin: 0 0 12px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--vp-c-text-1);
}
.api-resp-status-title {
  margin-right: 8px;
  font-weight: 600;
}
.api-resp-errors {
  margin: 0 0 14px;
  padding: 10px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 7px;
  background: var(--vp-c-bg-soft);
}
.api-resp-errors-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  margin-bottom: 8px;
}
.api-err-card {
  display: grid;
  grid-template-columns: minmax(150px, auto) minmax(0, 1fr);
  gap: 8px 14px;
  padding: 8px 0;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 13px;
  line-height: 1.65;
}
.api-err-card:first-of-type {
  border-top: 0;
  padding-top: 2px;
}
.api-err-code code {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  color: #b45309;
  background: rgba(217, 119, 6, 0.12);
  padding: 2px 7px;
  border-radius: 4px;
}
:global(.dark) .api-err-code code {
  color: #fcd34d;
  background: rgba(251, 191, 36, 0.16);
}
.api-err-line {
  color: var(--vp-c-text-2);
}
.api-err-line strong {
  color: var(--vp-c-text-1);
}
.api-resp-empty {
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  font-size: 13px;
  color: var(--vp-c-text-3);
}
.api-resp-note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
@media (max-width: 767px) {
  .api-err-card {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
