<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createCommonComponents } from '@sparktide/ai-components/vue'
import '@sparktide/ai-components/style.css'

type Kind = 'genui' | 'form' | 'question' | 'icons'

const kinds: ReadonlyArray<{ id: Kind; label: string; contract: string }> = [
  { id: 'genui', label: '展示卡片', contract: 'common.genui' },
  { id: 'form', label: '调查表单', contract: 'common.genui-form' },
  { id: 'question', label: '追问问卷', contract: 'common.genui-question' },
  { id: 'icons', label: '图标集', contract: 'common.genui-icons' },
]

const specs: Record<Kind, Record<string, unknown>> = {
  genui: {
    title: '项目进度概览（演示数据）',
    items: [
      {
        type: 'grid',
        cols: 3,
        items: [
          { type: 'stat', label: '计划项目', value: '10' },
          { type: 'stat', label: '已完成', value: '7' },
          { type: 'stat', label: '待完成', value: '3' },
        ],
      },
      {
        type: 'chart',
        kind: 'bars',
        data: [
          { label: '计划', value: 10 },
          { label: '已完成', value: 7 },
          { label: '待完成', value: 3 },
        ],
      },
      {
        type: 'table',
        columns: ['项目', '状态'],
        rows: [
          ['一号项目', '已完成'],
          ['二号项目', '待跟进'],
        ],
      },
      { type: 'callout', content: '以上均为组件预览数据，不代表真实项目进度。' },
    ],
  },
  form: {
    title: '补充项目调查',
    items: [
      { type: 'text', content: '请补充你关注的项目，再继续分析。' },
      { type: 'input', id: 'project', label: '项目名称', placeholder: '请输入项目名称' },
      { type: 'select', id: 'priority', label: '优先级', options: ['高', '中', '低'] },
      { type: 'submit', label: '提交回答', action: 'answer', groups: ['project', 'priority'] },
    ],
  },
  question: {
    title: '下一步分析方向',
    items: [
      { type: 'radio', label: '你希望先看哪方面？', group: 'focus', options: ['项目进度', '安全风险', '整改情况'] },
      { type: 'submit', label: '确定', action: 'answer', groups: ['focus'] },
    ],
  },
  icons: {
    items: [
      {
        type: 'row',
        items: [
          { type: 'icon', name: 'CheckCircle', label: '已完成', tone: 'success' },
          { type: 'icon', name: 'Warning', label: '待跟进', tone: 'warning' },
          { type: 'icon', name: 'Info', label: '说明', tone: 'info' },
        ],
      },
    ],
  },
}

const activeKind = ref<Kind>('genui')
const appearance = ref<'light' | 'dark'>('light')
const submitted = ref('')

const components = computed(() =>
  createCommonComponents({
    include: ['genui', 'form', 'question', 'icons'],
    appearance: appearance.value,
    locale: 'zh',
    onSubmit: submission => {
      submitted.value = JSON.stringify(submission, null, 2)
    },
  }),
)

const activeComponent = computed(() => {
  const contract = kinds.find(item => item.id === activeKind.value)?.contract
  return components.value.find(item => item.name === contract && item.version === '3.0.0')
})
const activeSpec = computed(() => specs[activeKind.value])

watch(activeKind, () => {
  submitted.value = ''
})
watch(appearance, () => {
  submitted.value = ''
})
</script>

<template>
  <section class="sdk-preview" data-preview="components">
    <header class="sdk-preview-bar">
      <strong class="sdk-preview-tag">通用组件实时预览</strong>
      <span class="sdk-preview-note">内置演示数据，不连接业务后端</span>
      <label>
        外观
        <select v-model="appearance">
          <option value="light">浅色</option>
          <option value="dark">深色</option>
        </select>
      </label>
      <button type="button" class="sdk-preview-clear" @click="submitted = ''">
        清空提交回传
      </button>
    </header>
    <div class="sdk-preview-tabs" role="tablist" aria-label="通用组件合同">
      <button
        v-for="kind in kinds"
        :key="kind.id"
        type="button"
        role="tab"
        :aria-selected="activeKind === kind.id"
        :aria-pressed="activeKind === kind.id"
        @click="activeKind = kind.id"
      >
        {{ kind.label }}
      </button>
    </div>
    <div class="sdk-preview-stage">
      <div class="sdk-preview-component-card" :data-appearance="appearance">
        <component :is="activeComponent?.render" v-if="activeComponent" :spec="activeSpec" />
        <p v-else class="sdk-preview-loading">
          该合同暂未注册成功。
        </p>
      </div>
      <pre v-if="submitted" class="sdk-preview-json" aria-live="polite">提交回传：
{{ submitted }}</pre>
      <p v-else class="sdk-preview-hint">
        切换到「调查表单」或「追问问卷」并点击提交，可在这里看到 <code>onSubmit</code> 收到的结构化回传。
      </p>
    </div>
  </section>
</template>
