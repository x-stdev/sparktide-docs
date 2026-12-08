<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { usePreviewChat } from './preview-chat'

const props = defineProps<{ library: 'basic' | 'dashboard' | 'both' }>()
const surfaces = shallowRef<{ basic?: unknown; dashboard?: unknown }>({})
const skin = ref<'basic' | 'dashboard'>(props.library === 'dashboard' ? 'dashboard' : 'basic')
const loadError = ref('')
const { state, actions, appearance, density, width } = usePreviewChat()

const theme = computed(() => ({
  '--st-color-primary': skin.value === 'dashboard' ? '#37d5cc' : '#176cbd',
  '--st-height': '620px',
}))
const surface = computed(() =>
  props.library === 'both' ? surfaces.value[skin.value] : surfaces.value[props.library],
)

onMounted(async () => {
  const wanted: Array<'basic' | 'dashboard'> =
    props.library === 'both' ? ['basic', 'dashboard'] : [props.library]
  try {
    await Promise.all(
      wanted.map(async library => {
        if (library === 'dashboard') {
          const [module] = await Promise.all([
            import('@sparktide/ui-dashboard/vue'),
            import('@sparktide/ui-dashboard/style.css'),
          ])
          surfaces.value = { ...surfaces.value, dashboard: module.ChatSurface }
        } else {
          const [module] = await Promise.all([
            import('@sparktide/ui-basic/vue'),
            import('@sparktide/ui-basic/style.css'),
          ])
          surfaces.value = { ...surfaces.value, basic: module.ChatSurface }
        }
      }),
    )
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  }
})
</script>

<template>
  <section class="sdk-preview" :data-preview="library">
    <header class="sdk-preview-bar">
      <strong class="sdk-preview-tag">实时组件预览</strong>
      <span class="sdk-preview-note">内置演示数据，不连接业务后端</span>
      <label v-if="library === 'both'">
        皮肤
        <select v-model="skin">
          <option value="basic">基础办公</option>
          <option value="dashboard">大屏深色</option>
        </select>
      </label>
      <label>
        外观
        <select v-model="appearance">
          <option value="native">皮肤默认</option>
          <option value="light">浅色</option>
          <option value="dark">深色</option>
        </select>
      </label>
      <label>
        密度
        <select v-model="density">
          <option value="comfortable">舒适</option>
          <option value="compact">紧凑</option>
        </select>
      </label>
      <label class="sdk-preview-range">
        宽度
        <input v-model.number="width" type="range" min="360" max="960" step="20">
        <span>{{ width }}px</span>
      </label>
    </header>
    <div v-if="loadError" class="sdk-preview-error">
      组件预览加载失败：{{ loadError }}
    </div>
    <div v-else-if="!surface" class="sdk-preview-loading">
      正在加载界面组件…
    </div>
    <div v-else class="sdk-preview-stage" :class="`is-${skin}`">
      <component
        :is="surface"
        :state="state"
        :actions="actions"
        :appearance="appearance"
        :density="density"
        :theme="theme"
        label="启澜组件预览"
        assistant-label="工作助手"
        workspace-label="设备运营台"
        :suggestions="['汇总今天的设备告警', '查看 3 号机组运行状态']"
        :style="{ width: `${width}px`, maxWidth: '100%' }"
      />
    </div>
  </section>
</template>
