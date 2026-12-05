<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import versions from '../versions.json'

type FilterId = 'all' | 'runtime' | 'security' | 'console'
type LaneId = 'frontend' | 'backend' | 'platform' | 'console'

interface FlowNode {
  id: string
  stage: number
  lane: LaneId
  title: string
  badge?: string
  badgeTone?: 'required' | 'optional' | 'safe'
  groups: FilterId[]
  who: string
  what: string
  safety: string
  docLink: string
  docLabel: string
}

interface FlowEdge {
  id: string
  from: string
  to: string
  dashed?: boolean
  bidirectional?: boolean
  groups: FilterId[]
}

const { frontmatter } = useData()

const stages = [
  { id: 1, label: '① 一次开通' },
  { id: 2, label: '② 代码接入' },
  { id: 3, label: '③ 登录与准入' },
  { id: 4, label: '④ 调度与交付' },
  { id: 5, label: '⑤ 按需运维' }
]

const lanes: { id: LaneId; name: string; role: string }[] = [
  { id: 'frontend', name: '业务前端', role: '前端 SDK' },
  { id: 'backend', name: '业务后端', role: '后端 SDK' },
  { id: 'platform', name: '启澜平台', role: '调度与存储' },
  { id: 'console', name: '运维控制台', role: '按需打开' }
]

const nodes: FlowNode[] = [
  {
    id: 'c-onboard',
    stage: 1,
    lane: 'console',
    title: '开通应用拿密钥',
    badge: '首次必经',
    badgeTone: 'required',
    groups: ['all', 'console', 'security'],
    who: '平台管理员（一次性操作）',
    what: '在控制台「应用与接入」新建应用，一次性配齐应用密钥、业务登录授权与回调地址，拿到最小配置即可离开控制台。',
    safety: '应用密钥仅保存在业务后端环境变量，绝不暴露给浏览器前端。',
    docLink: '/控制台操作/应用与授权',
    docLabel: '应用与授权'
  },
  {
    id: 'f-mount',
    stage: 2,
    lane: 'frontend',
    title: '挂载 ChatPanel',
    badge: '代码接入',
    badgeTone: 'safe',
    groups: ['all', 'runtime'],
    who: 'React / Vue / TS 前端开发',
    what: '调用 createClient({ baseUrl: "/api/ai", auth }) 接入业务后端，一行放入现成 ChatPanel，或按需注册自定义业务卡片。',
    safety: '前端只连自家业务后端，绝不直连大模型或持有平台管理密钥。',
    docLink: '/开发接入/前端接入',
    docLabel: '前端接入'
  },
  {
    id: 'b-declare',
    stage: 2,
    lane: 'backend',
    title: '注解声明模型与工具',
    badge: '脱离控制台',
    badgeTone: 'safe',
    groups: ['all', 'runtime'],
    who: 'Java / Kotlin 后端开发',
    what: '用 @AiProvider、@AiModel、@Agent 声明模型与助手，在现有 Service 上加 @Tool / @Knowledge 暴露业务能力；开发启动或 CI 发版自动同步。',
    safety: '模型密钥和数据库连接留在你自己的服务端，不需要把业务代码搬进平台。',
    docLink: '/开发接入/后端接入',
    docLabel: '后端接入'
  },
  {
    id: 'p-snapshot',
    stage: 2,
    lane: 'platform',
    title: '冻结不可变版本',
    groups: ['all', 'runtime'],
    who: '启澜平台自动完成',
    what: '将本次发布的提示词、模型路由、工具清单固化为不可变版本快照，校验合规性；进行中的旧对话不受新版本影响。',
    safety: '发布前自动拦截不合规配置（例如超长超时或缺失依赖），避免带病上线。',
    docLink: '/能力指南/版本与发布',
    docLabel: '版本与发布'
  },
  {
    id: 'f-send',
    stage: 3,
    lane: 'frontend',
    title: '业务用户提问',
    groups: ['all', 'runtime', 'security'],
    who: '业务系统最终用户',
    what: '用户在原有系统页面直接向 AI 提问。前端 SDK 自动附带现有登录凭证，切换账号或退出登录时自动清空本地会话与历史。',
    safety: '支持账号切换自动隔离，防止上一位登录者的消息或迟到响应串屏。',
    docLink: '/开发接入/前端接入',
    docLabel: '前端接入'
  },
  {
    id: 'b-auth',
    stage: 3,
    lane: 'backend',
    title: '复用原登录与权限',
    badge: '安全防线',
    badgeTone: 'safe',
    groups: ['all', 'runtime', 'security'],
    who: '后端 SDK 自动拦截代理',
    what: '请求先经过你原有的 Spring Security / Shiro 登录认证链，识别当前员工与租户后安全转发给平台，无需重写权限体系。',
    safety: '浏览器传来的任何参数都不可冒充身份；用户改密或退出后旧会话立即失效。',
    docLink: '/开发接入/身份与权限',
    docLabel: '身份与权限'
  },
  {
    id: 'p-admit',
    stage: 3,
    lane: 'platform',
    title: '检查预算并建任务',
    groups: ['all', 'runtime', 'security'],
    who: '启澜平台自动完成',
    what: '校验应用月度预算配额，锁定当前生效版本，在 PostgreSQL 创建新对话任务并进入受控执行。',
    safety: '达到预算上限自动暂停受理新任务，防止异常循环导致费用失控。',
    docLink: '/能力指南/会话交互',
    docLabel: '会话交互'
  },
  {
    id: 'f-deliver',
    stage: 4,
    lane: 'frontend',
    title: '流式呈现与原位审批',
    badge: '业务闭环',
    badgeTone: 'safe',
    groups: ['all', 'runtime', 'security'],
    who: '业务前端 ChatPanel',
    what: '实时流畅输出正文、业务卡片和可核验的资料引用；涉及删除、修改状态等高危写操作时，在聊天窗内直接弹窗请用户确认。',
    safety: '审批与聊天正文全部留在业务端闭环，管理后台严禁旁路查看对话内容。',
    docLink: '/开发接入/自定义界面',
    docLabel: '自定义界面'
  },
  {
    id: 'b-tool',
    stage: 4,
    lane: 'backend',
    title: '重验权执行 Service',
    badge: '安全防线',
    badgeTone: 'safe',
    groups: ['all', 'runtime', 'security'],
    who: '现有业务后端服务',
    what: '每次工具或知识回调都会重新通过原有登录与权限校验，再调用现有 Service 返回实时数据、文档片段或 PDF 成果。',
    safety: '用户平时在系统里看不到的订单或文档，AI 也绝对查不到。',
    docLink: '/能力指南/业务工具',
    docLabel: '业务工具'
  },
  {
    id: 'p-loop',
    stage: 4,
    lane: 'platform',
    title: '调度模型与工具回调',
    groups: ['all', 'runtime'],
    who: '启澜平台自动驱动',
    what: '驱动多轮推理、上下文压缩、流式断线续传和费用统计；需要查改业务数据时向你的业务后端发起安全回调。',
    safety: '工具中途断连导致结果未确认时自动暂停重试，绝不盲目重复扣款或改数据。',
    docLink: '/能力指南/模型',
    docLabel: '模型能力'
  },
  {
    id: 'c-ops',
    stage: 5,
    lane: 'console',
    title: '排障、强停与核账',
    badge: '按需使用',
    badgeTone: 'optional',
    groups: ['all', 'console', 'security'],
    who: '运维或应用负责人（平时无需打开）',
    what: '仅当工具断连待核实、任务卡顿需强停或账单需人工核对时介入处理；支持一键回退至上一稳定版本。',
    safety: '后台只看进度、耗时与账单，不展示用户聊天正文，满足企业隐私合规。',
    docLink: '/控制台操作/运行与审批',
    docLabel: '控制台运维'
  }
]

const edges: FlowEdge[] = [
  { id: 'e-onboard-b', from: 'c-onboard', to: 'b-declare', dashed: true, groups: ['all', 'console'] },
  { id: 'e-onboard-f', from: 'c-onboard', to: 'f-mount', dashed: true, groups: ['all', 'console'] },
  { id: 'e-b-snap', from: 'b-declare', to: 'p-snapshot', groups: ['all', 'runtime'] },
  { id: 'e-f-send', from: 'f-mount', to: 'f-send', groups: ['all', 'runtime'] },
  { id: 'e-send-auth', from: 'f-send', to: 'b-auth', groups: ['all', 'runtime', 'security'] },
  { id: 'e-auth-admit', from: 'b-auth', to: 'p-admit', groups: ['all', 'runtime', 'security'] },
  { id: 'e-snap-admit', from: 'p-snapshot', to: 'p-admit', groups: ['all', 'runtime'] },
  { id: 'e-admit-loop', from: 'p-admit', to: 'p-loop', groups: ['all', 'runtime', 'security'] },
  { id: 'e-loop-tool', from: 'p-loop', to: 'b-tool', bidirectional: true, groups: ['all', 'runtime', 'security'] },
  { id: 'e-tool-deliver', from: 'b-tool', to: 'f-deliver', groups: ['all', 'runtime', 'security'] },
  { id: 'e-loop-ops', from: 'p-loop', to: 'c-ops', dashed: true, groups: ['all', 'console'] }
]

const filters: { id: FilterId; label: string }[] = [
  { id: 'all', label: '完整闭环' },
  { id: 'runtime', label: '日常业务链路' },
  { id: 'security', label: '安全防线' },
  { id: 'console', label: '控制台时机' }
]

const activeFilter = ref<FilterId>('all')
const selectedId = ref<string>('b-auth')
const hoveredId = ref<string | null>(null)

const gridRef = ref<HTMLElement | null>(null)
const nodeRefs = new Map<string, HTMLElement>()
const svgSize = ref({ w: 860, h: 320 })
const computedPaths = ref<{ id: string; d: string; dashed?: boolean; bidirectional?: boolean; groups: FilterId[]; from: string; to: string }[]>([])

function setNodeRef(id: string, el: unknown) {
  if (el instanceof HTMLElement) nodeRefs.set(id, el)
  else nodeRefs.delete(id)
}

const selectedNode = computed(() => nodes.find(n => n.id === selectedId.value) ?? nodes[0])
const focusId = computed(() => hoveredId.value || selectedId.value)

const relatedIds = computed(() => {
  const id = focusId.value
  const set = new Set<string>([id])
  for (const e of edges) {
    if (e.from === id) set.add(e.to)
    if (e.to === id) set.add(e.from)
  }
  return set
})

function nodesAt(lane: LaneId, stage: number) {
  return nodes.filter(n => n.lane === lane && n.stage === stage)
}

function isDimmed(node: FlowNode) {
  return activeFilter.value !== 'all' && !node.groups.includes(activeFilter.value)
}

function edgeState(edge: FlowEdge) {
  if (activeFilter.value !== 'all' && !edge.groups.includes(activeFilter.value)) return 'dimmed'
  if (edge.from === focusId.value || edge.to === focusId.value) return 'active'
  return 'normal'
}

function selectFilter(id: FilterId) {
  activeFilter.value = id
  const firstMatch = nodes.find(n => id === 'all' || n.groups.includes(id))
  if (firstMatch && !selectedNode.value.groups.includes(id)) {
    selectedId.value = firstMatch.id
  }
}

function resolveDoc(link: string) {
  const ver = frontmatter.value.productVersion || versions.current
  const [pathPart, hash] = link.split('#')
  return withBase(`/${ver}${pathPart}.html${hash ? '#' + hash : ''}`)
}

function updateEdges() {
  const container = gridRef.value
  if (!container) return
  const cRect = container.getBoundingClientRect()
  if (cRect.width === 0 || cRect.height === 0) return
  svgSize.value = { w: Math.ceil(cRect.width), h: Math.ceil(cRect.height) }

  const boxOf = (id: string) => {
    const el = nodeRefs.get(id)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return {
      left: r.left - cRect.left,
      right: r.right - cRect.left,
      top: r.top - cRect.top,
      bottom: r.bottom - cRect.top,
      cx: r.left - cRect.left + r.width / 2,
      cy: r.top - cRect.top + r.height / 2
    }
  }

  const list: typeof computedPaths.value = []
  for (const e of edges) {
    const a = boxOf(e.from)
    const b = boxOf(e.to)
    if (!a || !b) continue

    let d = ''
    const sameCol = Math.abs(a.cx - b.cx) < 20
    const sameRow = Math.abs(a.cy - b.cy) < 16

    if (sameRow) {
      // 同行向右直连
      const x1 = a.right + 2
      const x2 = b.left - 4
      d = `M ${x1} ${a.cy} L ${x2} ${b.cy}`
    } else if (sameCol) {
      // 同列上下直连
      if (b.cy > a.cy) {
        d = `M ${a.cx} ${a.bottom + 2} L ${b.cx} ${b.top - 4}`
      } else {
        d = `M ${a.cx} ${a.top - 2} L ${b.cx} ${b.bottom + 4}`
      }
    } else {
      // 跨列跨行：平滑三次贝塞尔曲线
      const x1 = a.right + 2
      const y1 = a.cy
      const x2 = b.left - 4
      const y2 = b.cy
      const mx = (x1 + x2) / 2
      d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
    }

    list.push({ ...e, d })
  }
  computedPaths.value = list
}

let ro: ResizeObserver | null = null
onMounted(async () => {
  await nextTick()
  updateEdges()
  if (typeof ResizeObserver !== 'undefined' && gridRef.value) {
    ro = new ResizeObserver(() => updateEdges())
    ro.observe(gridRef.value)
  }
  window.addEventListener('resize', updateEdges)
})

onBeforeUnmount(() => {
  ro?.disconnect()
  window.removeEventListener('resize', updateEdges)
})

watch(activeFilter, () => nextTick(updateEdges))
</script>

<template>
  <section class="st-flow" aria-label="启澜全链路工作原理图">
    <div class="st-flow-head">
      <div class="st-flow-title-wrap">
        <h3>启澜全链路协作图</h3>
        <span class="st-flow-hint">点击节点查看详情，箭头标示真实数据与控制流向</span>
      </div>
      <div class="st-flow-filters" role="tablist" aria-label="流程视角切换">
        <button
          v-for="f in filters"
          :key="f.id"
          type="button"
          role="tab"
          :aria-selected="activeFilter === f.id"
          :class="['st-flow-pill', { active: activeFilter === f.id }]"
          @click="selectFilter(f.id)"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <div class="st-flow-scroll">
      <div ref="gridRef" class="st-flow-grid">
        <div class="st-flow-corner">角色 \ 阶段</div>
        <div v-for="s in stages" :key="s.id" class="st-flow-stage">
          <strong>{{ s.label }}</strong>
        </div>

        <template v-for="lane in lanes" :key="lane.id">
          <div :class="['st-flow-lane', `lane-${lane.id}`]">
            <strong>{{ lane.name }}</strong>
            <span>{{ lane.role }}</span>
          </div>
          <div
            v-for="s in stages"
            :key="`${lane.id}-${s.id}`"
            :class="['st-flow-cell', `lane-${lane.id}`]"
          >
            <button
              v-for="node in nodesAt(lane.id, s.id)"
              :key="node.id"
              :ref="el => setNodeRef(node.id, el)"
              type="button"
              :class="[
                'st-flow-node',
                {
                  selected: selectedId === node.id,
                  related: selectedId !== node.id && relatedIds.has(node.id),
                  dimmed: isDimmed(node)
                }
              ]"
              @click="selectedId = node.id"
              @mouseenter="hoveredId = node.id"
              @mouseleave="hoveredId = null"
            >
              <span v-if="node.badge" :class="['st-node-badge', node.badgeTone]">{{ node.badge }}</span>
              <span class="st-node-title">{{ node.title }}</span>
            </button>
          </div>
        </template>

        <svg
          class="st-flow-svg"
          :width="svgSize.w"
          :height="svgSize.h"
          :viewBox="`0 0 ${svgSize.w} ${svgSize.h}`"
          aria-hidden="true"
        >
          <defs>
            <marker id="st-arrow-normal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" class="st-marker-normal" />
            </marker>
            <marker id="st-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" class="st-marker-active" />
            </marker>
            <marker id="st-arrow-dimmed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" class="st-marker-dimmed" />
            </marker>
          </defs>
          <path
            v-for="edge in computedPaths"
            :key="edge.id"
            :d="edge.d"
            fill="none"
            :class="['st-edge', `is-${edgeState(edge)}`, { 'is-dashed': edge.dashed }]"
            :marker-end="`url(#st-arrow-${edgeState(edge)})`"
            :marker-start="edge.bidirectional ? `url(#st-arrow-${edgeState(edge)})` : undefined"
          />
        </svg>
      </div>
    </div>

    <div class="st-flow-detail" aria-live="polite">
      <div class="st-flow-detail-top">
        <div class="st-detail-headline">
          <span class="st-detail-who">{{ selectedNode.who }}</span>
          <span class="st-detail-dot">·</span>
          <strong>{{ selectedNode.title }}</strong>
        </div>
        <a class="st-detail-link" :href="resolveDoc(selectedNode.docLink)">
          查看「{{ selectedNode.docLabel }}」 →
        </a>
      </div>
      <div class="st-flow-detail-body">
        <p><strong>职责：</strong>{{ selectedNode.what }}</p>
        <p><strong>安全边界：</strong>{{ selectedNode.safety }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.st-flow {
  margin: 18px 0 24px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg);
  overflow: hidden;
}

.st-flow button:focus-visible,
.st-flow a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.st-flow-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.st-flow-title-wrap {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.st-flow-head h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.st-flow-hint {
  font-size: 12px;
  color: var(--vp-c-text-3);
}

.st-flow-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.st-flow-pill {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
}

.st-flow-pill:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-text-1);
}

.st-flow-pill.active {
  background: var(--vp-c-brand-1);
  color: #ffffff;
  border-color: var(--vp-c-brand-1);
}

:global(.dark) .st-flow-pill.active {
  color: #0b1220;
}

.st-flow-scroll {
  overflow-x: auto;
  padding: 12px 14px;
}

.st-flow-grid {
  position: relative;
  display: grid;
  grid-template-columns: 98px repeat(5, minmax(126px, 1fr));
  gap: 16px 22px;
  min-width: 760px;
}

.st-flow-corner,
.st-flow-stage {
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  text-align: center;
}

.st-flow-corner {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  color: var(--vp-c-text-3);
}

.st-flow-stage strong {
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.st-flow-lane {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 8px 9px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
}

.st-flow-lane strong {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  line-height: 1.3;
}

.st-flow-lane span {
  margin-top: 2px;
  font-size: 10.5px;
  color: var(--vp-c-text-3);
}

.st-flow-lane.lane-console {
  border-style: dashed;
}

.st-flow-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 54px;
  position: relative;
  z-index: 2;
}

.st-flow-node {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  text-align: left;
  width: 100%;
  min-height: 52px;
  padding: 7px 10px;
  border-radius: 7px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  cursor: pointer;
  transition: border-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease, transform 140ms ease;
}

.st-flow-node:hover {
  border-color: var(--vp-c-brand-1);
}

.st-flow-node.selected {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  box-shadow: 0 0 0 1px var(--vp-c-brand-1);
}

.st-flow-node.related {
  border-color: var(--st-border-hover);
}

.st-flow-node.dimmed {
  opacity: 0.28;
}

.st-node-badge {
  display: inline-block;
  margin-bottom: 3px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.55;
}

.st-node-badge.required {
  background: var(--vp-c-text-1);
  color: var(--vp-c-bg);
}

.st-node-badge.safe {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.st-node-badge.optional {
  background: var(--vp-c-warning-soft);
  color: var(--vp-c-warning-1);
}

.st-node-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--vp-c-text-1);
}

/* SVG 流程连线层 */
.st-flow-svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  overflow: visible;
}

.st-edge {
  stroke-width: 1.6;
  transition: stroke 140ms ease, stroke-opacity 140ms ease, stroke-width 140ms ease;
}

.st-edge.is-normal {
  stroke: var(--vp-c-text-3);
  stroke-opacity: 0.55;
}

.st-edge.is-active {
  stroke: var(--vp-c-brand-1);
  stroke-opacity: 1;
  stroke-width: 2.1;
}

.st-edge.is-dimmed {
  stroke: var(--vp-c-divider);
  stroke-opacity: 0.25;
}

.st-edge.is-dashed {
  stroke-dasharray: 4 3;
}

.st-marker-normal {
  fill: var(--vp-c-text-3);
  fill-opacity: 0.7;
}

.st-marker-active {
  fill: var(--vp-c-brand-1);
}

.st-marker-dimmed {
  fill: var(--vp-c-divider);
  fill-opacity: 0.35;
}

.st-flow-detail {
  padding: 11px 16px 13px;
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.st-flow-detail-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.st-detail-headline {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13.5px;
  color: var(--vp-c-text-1);
}

.st-detail-who {
  font-size: 12px;
  color: var(--vp-c-brand-1);
  font-weight: 600;
}

.st-detail-dot {
  color: var(--vp-c-text-3);
}

.st-detail-link {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.st-detail-link:hover {
  text-decoration: underline;
}

.st-flow-detail-body {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.st-flow-detail-body p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.st-flow-detail-body strong {
  color: var(--vp-c-text-1);
  font-weight: 600;
}

@media (max-width: 720px) {
  .st-flow-detail-body {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
