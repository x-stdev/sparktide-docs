import { onBeforeUnmount, ref, type Ref } from 'vue'
import type {
  ChatMessage,
  ChatViewActions,
  ChatViewState,
  Citation,
  ConversationSummary,
  FollowUpInput,
  FollowUpState,
  MessagePart,
} from '@sparktide/frontend-sdk'

const demoNow = Date.UTC(2026, 11, 8, 8, 0, 0)

const citation: Citation = {
  id: 'cit-preview-1',
  agentCallId: 'call-preview-1',
  knowledgeId: 'equipment-handbook',
  knowledgeVersion: '1.0.0',
  documentId: 'doc-equipment-3',
  chunkId: 'chunk-18',
  title: '《设备运维手册》· 第 3 章',
  sourceRef: { type: 'DOCUMENT', id: 'doc-equipment-3', version: '1.0.0', page: 18 },
}

const conversations: ConversationSummary[] = [
  { id: 'c1', title: '设备运行状态巡检', createdAt: demoNow - 3_600_000, updatedAt: demoNow - 60_000, messageCount: 2 },
  { id: 'c2', title: '本周告警汇总', createdAt: demoNow - 86_400_000, updatedAt: demoNow - 7_200_000, messageCount: 2 },
  { id: 'c3', title: '检修计划确认', createdAt: demoNow - 172_800_000, updatedAt: demoNow - 90_000_000, messageCount: 2 },
]

function textPart(text: string, messageId: string): MessagePart {
  return { type: 'text', text, messageId }
}

function userMessage(id: string, content: string): ChatMessage {
  return {
    id,
    role: 'user',
    content,
    createdAt: demoNow - 60_000,
    parts: [textPart(content, id)],
  }
}

function assistantMessage(id: string, content: string): ChatMessage {
  return {
    id,
    role: 'assistant',
    content,
    runId: 'run-preview-1',
    status: 'SUCCEEDED',
    createdAt: demoNow - 55_000,
    completedAt: demoNow - 50_000,
    parts: [textPart(content, id)],
  }
}

const conversationMessages: Record<string, readonly ChatMessage[]> = {
  c1: [
    userMessage('m-user-1', '3 号机组现在运行状态怎么样？'),
    {
      id: 'm-assistant-1',
      role: 'assistant',
      content: '3 号机组当前运行平稳，负荷 78%，冷却水温正常。',
      runId: 'run-preview-1',
      status: 'SUCCEEDED',
      createdAt: demoNow - 55_000,
      completedAt: demoNow - 50_000,
      parts: [
        textPart('3 号机组当前运行平稳，负荷 78%，冷却水温正常。', 'm-assistant-1'),
        { type: 'tool', callId: 'call-preview-1', toolId: 'equipment-status', status: 'SUCCEEDED', effect: 'READ' },
        { type: 'citation', citation },
      ],
    },
  ],
  c2: [
    userMessage('m-user-3', '汇总一下本周的告警。'),
    assistantMessage('m-assistant-3', '本周共记录 6 条告警：设备高温 3 条、通讯中断 2 条、门禁异常 1 条，均已处理或转入跟踪。'),
  ],
  c3: [
    userMessage('m-user-4', '下周的检修计划确认了吗？'),
    assistantMessage('m-assistant-4', '下周计划已确认：周一 3 号机组例行检修，周三 1 号机组轴承更换，均已在工单系统中锁定窗口。'),
  ],
}

function emptyFollowUps(): FollowUpState {
  return {
    protocolVersion: '1.0',
    conversationId: 'c1',
    revision: 1,
    paused: false,
    pauseReason: null,
    activeRunId: null,
    items: [],
  }
}

export function createPreviewState(): ChatViewState {
  return {
    messages: [...conversationMessages.c1],
    conversations: [...conversations],
    conversationId: 'c1',
    nextOffset: null,
    loading: false,
    sending: false,
    run: null,
    status: 'SUCCEEDED',
    connection: 'connected',
    pendingApprovals: [{ confirmationId: 'approval-preview-1', title: '重启 3 号机组' }],
    pendingActions: [],
    canSend: true,
    canStop: false,
    pendingInput: null,
    inputAnswerUncertain: false,
    nextSuggestions: [
      { title: '查看告警详情', prompt: '查看今天所有告警的详细信息和处理建议' },
      { title: '生成巡检摘要', prompt: '把今天的巡检结果整理成一份摘要' },
    ],
    nextSuggestionsLoading: false,
    nextSuggestionsError: null,
    error: null,
    followUpCapabilities: { protocolVersion: '1.0', modes: ['QUEUE', 'STEER'], maxItems: 32 },
    followUps: emptyFollowUps(),
    followUpsLoading: false,
    followUpReadError: null,
    followUpMode: 'QUEUE',
    followUpUncertain: false,
    canFollowUp: true,
    citationPreview: null,
    summary: null,
    artifacts: [],
    archivedConversations: [],
    archivedNextOffset: null,
    viewingArchive: false,
    conversationArchived: false,
    input: '帮我看看今天的告警趋势',
  }
}

function summaryFor(conversationId: string) {
  return {
    protocolVersion: '1.0' as const,
    conversationId,
    content: '演示摘要：已完成设备运行状态确认，记录了 2 条待跟进告警，并建议优先处理高温告警。',
    generatedAt: demoNow,
    sourceHash: 'a'.repeat(64),
    messageCount: 2,
    scope: 'RECENT_WINDOW_WITH_DIGEST' as const,
    stale: false,
  }
}

export function createPreviewActions(state: Ref<ChatViewState>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const patch = (next: Partial<ChatViewState>) => {
    state.value = { ...state.value, ...next }
  }
  const append = (message: ChatMessage) => {
    patch({ messages: [...state.value.messages, message] })
  }
  const patchFollowUps = (work: (current: FollowUpState) => FollowUpState) => {
    patch({ followUps: work(state.value.followUps ?? emptyFollowUps()) })
  }

  const actions: ChatViewActions = {
    setInput(input) {
      patch({ input, canSend: Boolean(input.trim()) })
    },
    send(text) {
      const value = (text ?? state.value.input).trim()
      if (!value) return
      clearTimeout(timer)
      patch({
        messages: [...state.value.messages, userMessage(`m-user-${Date.now()}`, value)],
        input: '',
        canSend: false,
        sending: true,
        canStop: true,
        status: 'RUNNING',
        nextSuggestions: [],
      })
      timer = setTimeout(() => {
        patch({
          messages: [
            ...state.value.messages,
            assistantMessage(
              `m-assistant-${Date.now()}`,
              `这是组件预览的模拟回复：已收到“${value}”。真实页面会把消息提交给业务后端，并在这里接收流式结果。`,
            ),
          ],
          sending: false,
          canStop: false,
          canSend: true,
          status: 'SUCCEEDED',
          nextSuggestions: [{ title: '继续追问', prompt: '继续说明这个结果' }],
        })
      }, 700)
    },
    stop() {
      clearTimeout(timer)
      patch({ sending: false, canStop: false, canSend: true, status: 'CANCELLED' })
      append(assistantMessage(`m-assistant-${Date.now()}`, '已停止本轮组件预览演示。'))
    },
    refresh() {},
    selectConversation(id) {
      patch({
        conversationId: id,
        messages: [...(conversationMessages[id] ?? [])],
        summary: null,
        citationPreview: null,
        conversationArchived: false,
      })
    },
    newConversation() {
      patch({
        conversationId: null,
        messages: [],
        input: '',
        canSend: false,
        summary: null,
        citationPreview: null,
        conversationArchived: false,
      })
    },
    loadEarlierMessages() {},
    editMessage(id, content) {
      patch({
        messages: state.value.messages.map(message =>
          message.id === id
            ? {
                ...message,
                content,
                parts: message.parts.map(part => (part.type === 'text' ? { ...part, text: content } : part)),
              }
            : message,
        ),
      })
    },
    answerInput() {
      patch({ pendingInput: null, inputAnswerUncertain: false })
      append(assistantMessage(`m-assistant-${Date.now()}`, '演示已收到结构化回答；真实页面会交给业务后端处理。'))
      return Promise.resolve()
    },
    cancelInput() {
      patch({ pendingInput: null, inputAnswerUncertain: false })
      return Promise.resolve()
    },
    approve(id) {
      const title = state.value.pendingApprovals.find(item => String(item.confirmationId) === id)?.title
      patch({ pendingApprovals: state.value.pendingApprovals.filter(item => String(item.confirmationId) !== id) })
      append(assistantMessage(`m-assistant-${Date.now()}`, `演示已批准“${String(title ?? id)}”；真实页面会由平台执行这次写操作。`))
    },
    reject(id) {
      const title = state.value.pendingApprovals.find(item => String(item.confirmationId) === id)?.title
      patch({ pendingApprovals: state.value.pendingApprovals.filter(item => String(item.confirmationId) !== id) })
      append(assistantMessage(`m-assistant-${Date.now()}`, `演示已拒绝“${String(title ?? id)}”。`))
    },
    reconnect() {
      patch({ connection: 'connected' })
    },
    previewCitation() {
      patch({
        citationPreview: {
          ...citation,
          content: '演示引用片段：同一 PostgreSQL 上只启动一个执行器，第二个进程会在取得锁失败后退出。',
          scope: 'RETRIEVED_EXCERPT',
        },
      })
    },
    dismissCitation() {
      patch({ citationPreview: null })
    },
    dismissError() {
      patch({ error: null })
    },
    loadSummary() {
      patch({ summary: summaryFor(state.value.conversationId ?? 'c1') })
    },
    generateSummary() {
      patch({ summary: summaryFor(state.value.conversationId ?? 'c1') })
    },
    generateTitle() {
      const id = state.value.conversationId
      if (!id) return
      patch({
        conversations: state.value.conversations.map(item =>
          item.id === id ? { ...item, title: '设备巡检与告警跟进', updatedAt: Date.now() } : item,
        ),
      })
    },
    refreshArchived() {},
    viewArchive(value) {
      patch({ viewingArchive: value })
    },
    archiveConversation(id = state.value.conversationId ?? '') {
      const item = state.value.conversations.find(row => row.id === id)
      if (!item) return
      patch({
        conversations: state.value.conversations.filter(row => row.id !== id),
        archivedConversations: [{ ...item, archivedAt: Date.now() }, ...state.value.archivedConversations],
        ...(id === state.value.conversationId
          ? { conversationId: null, messages: [], summary: null, citationPreview: null }
          : {}),
      })
    },
    restoreConversation(id) {
      const item = state.value.archivedConversations.find(row => row.id === id)
      if (!item) return
      patch({
        archivedConversations: state.value.archivedConversations.filter(row => row.id !== id),
        conversations: [{ ...item, archivedAt: null }, ...state.value.conversations],
        conversationArchived: false,
        viewingArchive: false,
      })
    },
    renameConversation(title, id = state.value.conversationId ?? undefined) {
      if (!id) return
      patch({
        conversations: state.value.conversations.map(item =>
          item.id === id ? { ...item, title, updatedAt: Date.now() } : item,
        ),
      })
    },
    deleteConversation(id = state.value.conversationId ?? undefined) {
      if (!id) return
      patch({
        conversations: state.value.conversations.filter(item => item.id !== id),
        archivedConversations: state.value.archivedConversations.filter(item => item.id !== id),
        ...(id === state.value.conversationId
          ? { conversationId: null, messages: [], summary: null, citationPreview: null }
          : {}),
      })
    },
    setFollowUpMode(mode) {
      patch({ followUpMode: mode })
    },
    refreshFollowUps() {},
    enqueue(text) {
      const value = (text ?? state.value.input).trim()
      if (!value) return
      patchFollowUps(current => {
        const revision = current.revision + 1
        const item: FollowUpInput = {
          id: `follow-up-${revision}`,
          protocolVersion: '1.0',
          conversationId: state.value.conversationId ?? 'c1',
          mode: 'QUEUE',
          message: value,
          runId: null,
          status: 'ACCEPTED',
          revision,
          position: current.items.length,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          appliedAfterSequence: null,
          errorCode: null,
        }
        return { ...current, revision, items: [...current.items, item] }
      })
      patch({ input: '', canSend: false, canFollowUp: false })
    },
    steer(text) {
      const value = (text ?? state.value.input).trim()
      if (!value) return
      patchFollowUps(current => {
        const revision = current.revision + 1
        const item: FollowUpInput = {
          id: `follow-up-${revision}`,
          protocolVersion: '1.0',
          conversationId: state.value.conversationId ?? 'c1',
          mode: 'STEER',
          message: value,
          runId: 'run-preview-1',
          status: 'APPLIED',
          revision,
          position: current.items.length,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          appliedAfterSequence: 12,
          errorCode: null,
        }
        return { ...current, revision, items: [...current.items, item] }
      })
      patch({ input: '', canSend: false })
    },
    recoverFollowUp() {
      patch({ followUpUncertain: false })
    },
    updateFollowUp(id, change) {
      patchFollowUps(current => ({
        ...current,
        items: current.items.map(item =>
          item.id === id ? { ...item, message: change.message ?? item.message, updatedAt: Date.now() } : item,
        ),
      }))
    },
    removeFollowUp(id) {
      patchFollowUps(current => ({ ...current, items: current.items.filter(item => item.id !== id) }))
    },
    pauseFollowUps() {
      patchFollowUps(current => ({ ...current, paused: true, pauseReason: '用户暂停演示队列' }))
    },
    resumeFollowUps() {
      patchFollowUps(current => ({ ...current, paused: false, pauseReason: null }))
    },
    downloadArtifact() {
      return Promise.reject(new Error('组件预览不提供真实文件下载。'))
    },
    previewArtifact() {
      return Promise.resolve()
    },
    openArtifactDownload() {
      return Promise.resolve()
    },
  }

  const dispose = () => clearTimeout(timer)
  return { actions, dispose }
}

export function usePreviewChat() {
  const state = ref<ChatViewState>(createPreviewState())
  const { actions, dispose } = createPreviewActions(state)
  const appearance = ref<'native' | 'light' | 'dark'>('native')
  const density = ref<'comfortable' | 'compact'>('comfortable')
  const width = ref(860)
  onBeforeUnmount(dispose)
  return { state, actions, appearance, density, width }
}
