<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  method: string
  path: string
}>()

const copied = ref(false)

async function copyPath() {
  try {
    await navigator.clipboard.writeText(`${props.method.toUpperCase()} ${props.path}`)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1500)
  } catch {
    // 忽略剪贴板权限受限
  }
}

const methodClass = props.method.toLowerCase()
</script>

<template>
  <div class="api-endpoint">
    <span class="api-method" :class="`is-${methodClass}`">{{ method.toUpperCase() }}</span>
    <code class="api-path">{{ path }}</code>
    <button type="button" class="api-copy" @click="copyPath" :aria-label="copied ? '已复制' : '复制接口路径'">
      {{ copied ? '已复制' : '复制' }}
    </button>
  </div>
</template>

<style scoped>
.api-endpoint {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 16px;
  padding: 8px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  flex-wrap: wrap;
}
.api-method {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  padding: 2px 8px;
  border-radius: 5px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.4px;
}
.api-method.is-get { background: rgba(23, 108, 189, 0.12); color: #176cbd; }
.api-method.is-post { background: rgba(16, 152, 104, 0.14); color: #0e865b; }
.api-method.is-put, .api-method.is-patch { background: rgba(217, 119, 6, 0.14); color: #b45309; }
.api-method.is-delete { background: rgba(220, 38, 38, 0.12); color: #c81e1e; }
:global(.dark) .api-method.is-get { background: rgba(128, 196, 255, 0.16); color: #80c4ff; }
:global(.dark) .api-method.is-post { background: rgba(52, 211, 153, 0.16); color: #5eead4; }
:global(.dark) .api-method.is-put, :global(.dark) .api-method.is-patch { background: rgba(251, 191, 36, 0.16); color: #fcd34d; }
:global(.dark) .api-method.is-delete { background: rgba(248, 113, 113, 0.16); color: #fca5a5; }
.api-path {
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--vp-c-text-1);
  background: transparent;
  padding: 0;
  word-break: break-all;
}
.api-copy {
  margin-left: auto;
  padding: 2px 9px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 11.5px;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.api-copy:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
</style>
