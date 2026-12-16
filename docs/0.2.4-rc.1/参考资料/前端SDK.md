---
title: 前端 SDK
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
source:
  - sparktide-frontend-sdk/package.json
  - sparktide-frontend-sdk/src/ai-client.ts
  - sparktide-frontend-sdk/src/chat-store.ts
  - sparktide-frontend-sdk/src/client.ts
  - sparktide-frontend-sdk/packages/ui-basic/package.json
  - sparktide-frontend-sdk/packages/ui-dashboard/package.json
  - sparktide-frontend-sdk/packages/ai-components/package.json
---

# 前端 SDK

本次 **0.2.4-rc.1 本地预发布**的前端 SDK 四个包（作用域 `@sparktide/*`，版本均为 `0.2.4-rc.1`）以本地 tarball 形式发布，尚未上传到 npm registry。它运行在业务页面中，负责**复用现有登录态调用 `/api/ai` 网关、流式输出与断线续传、会话与历史分页、原位审批与问卷交互、业务卡片渲染以及引用来源预览**。

前端 SDK **不承担身份认证或数据权限判断**——当前用户能看哪些会话、调用哪些工具、预览哪份文档，始终由你的业务后端按原有登录和权限链裁决。

> 首次集成请按步骤阅读 [前端接入](../开发接入/前端接入.md) 与 [自定义界面](../开发接入/自定义界面.md)；本页用于集中查阅全部 4 个包、客户端配置、核心 API 分层、界面与组件契约、生命周期及错误边界。

---

## 1. 包矩阵与快速选型

四个包的版本必须完全一致（均为 `0.2.4-rc.1`）。`@sparktide/frontend-sdk` 可单独用于无框架页面或纯脚本调用；界面包与通用组件包均**精确 peer 依赖同版本核心**，React 与 Vue 的 peer 依赖均按项目实际使用的框架按需安装。

### 1.1 四个前端包

| 包名（`@sparktide/*@0.2.4-rc.1`） | 适用框架 | 核心职责 | 深度指南 |
| --- | --- | --- | --- |
| `@sparktide/frontend-sdk` | React 18/19、Vue 3.5+、Vue 2.6+、原生 JS | **必选核心**。业务客户端、SSE 流式读取、任务句柄、统一聊天状态、审批/问卷与自定义卡片契约；不含视觉组件和 CSS | [前端核心](./SDK依赖/前端核心.md) |
| `@sparktide/ui-basic` | React 18/19、Vue 3.5+、Vue 2.6+ | **标准办公/后台皮肤**。提供 14 个可组合聊天部件与浅色默认 `style.css`（`data-st-library="basic"`） | [聊天界面（基础 / 大屏）](./SDK依赖/基础界面.md) |
| `@sparktide/ui-dashboard` | React 18/19、Vue 3.5+、Vue 2.6+ | **数据大屏皮肤**。组件名、属性与基础界面完全一致，默认深海蓝+青色大屏外观（`data-st-library="dashboard"`） | [聊天界面（基础 / 大屏）](./SDK依赖/基础界面.md) |
| `@sparktide/ai-components` | React 18/19、Vue 3.5+、Vue 2.6+ | **可选通用展示库**。提供 4 组 `3.0.0` 合同与 52 种声明式节点（统计卡、表格、图表、流程图、3D、表单与问卷），内置引擎按需懒加载 | [通用展示组件](./SDK依赖/通用展示组件.md) |

### 1.2 核心包五个子路径入口

| 导入路径 | 主要导出 | 适用场景 |
| --- | --- | --- |
| `@sparktide/frontend-sdk` | `createClient`、`SparkTideError`、`ConversationMetadataError`、`defineAiComponent`、`s`、`exportComponentCatalog` 与全部业务类型 | 创建客户端、无框架调用、声明自定义业务卡片 |
| `@sparktide/frontend-sdk/react` | `SparkTideProvider`、`useChat`、`useChatComponents` | React 18 / 19 页面 |
| `@sparktide/frontend-sdk/vue` | `SparkTidePlugin`、`useChat`、`useChatComponents` | Vue 3.5+ 页面 |
| `@sparktide/frontend-sdk/vue2` | `SparkTidePlugin`、`createChatMixin`、`ChatMixinState` | Vue 2.6+ 页面；**独立适配，不会引入 Vue 3 运行时** |
| `@sparktide/frontend-sdk/platform` | `SparkTideClient`、运维协议、告警与追踪类型 | 仅用于受控平台运维控制台，**不用于业务聊天** |

### 1.3 版本与运行时要求

| 项目 | 约束说明 |
| --- | --- |
| 四包版本对齐 | 必须同为 `0.2.4-rc.1`；界面包与通用组件包精确 peer 依赖 `@sparktide/frontend-sdk@0.2.4-rc.1`，不可混用 `0.2.1` |
| React / React DOM | `>=18 <20`（可选 peer，仅 React 项目需要） |
| Vue | `^2.6.0 || ^3.5.0`（可选 peer，仅 Vue 项目需要） |
| 构建环境 Node 引擎 | `>=22 <23`（包 `engines` 声明） |
| 内置运行时依赖 | 核心自带 `eventsource-parser@4.1.3`；通用展示组件自带 `@a2ui/web_core@0.15.0` 与 `zod@3.25.76` |

### 1.4 典型安装（核心 + 标准办公界面）

::: code-group

```sh [npm]
npm install @sparktide/frontend-sdk@0.2.4-rc.1 @sparktide/ui-basic@0.2.4-rc.1
```

```sh [pnpm]
pnpm add @sparktide/frontend-sdk@0.2.4-rc.1 @sparktide/ui-basic@0.2.4-rc.1
```

```sh [Yarn]
yarn add @sparktide/frontend-sdk@0.2.4-rc.1 @sparktide/ui-basic@0.2.4-rc.1
```

:::

> **选型速记**：标准后台选 `ui-basic`，大屏项目选 `ui-dashboard`（**同一聊天面板只能引入其中一套 `style.css`，切勿叠加**）；需要 AI 直接画统计卡片、表格、图表、表单或问卷时，再追加 `@sparktide/ai-components@0.2.4-rc.1`；纯脚本或自定义原生页面只装 `@sparktide/frontend-sdk@0.2.4-rc.1` 即可。

---

## 2. 客户端配置与认证安全（`createClient`）

所有页面共用 `createClient(options)` 创建的 `AiClient` 实例。浏览器只连你自己的业务后端聊天网关（默认 `/api/ai`），不需要填写 `appId`、平台地址或平台管理密钥。

### 2.1 `ClientOptions` 核心参数

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `baseUrl` | 是 | 无 | 业务后端挂载的聊天网关前缀（通常为 `/api/ai`） |
| `auth` | 否 | 同源 `cookie` | 复用业务现有登录方式，支持 `cookie`、`bearer`、`headers` 三种模式 |
| `timeoutMs` | 否 | `30000` | 普通 HTTP 请求超时毫秒数；SSE 流式读取有独立协议超时（`650000` ms） |
| `fetch` | 否 | 全局 `fetch` | 自定义 HTTP 实现，用于测试或特殊运行时适配 |
| `traceparent` | 否 | 无 | 返回 W3C `traceparent` 的函数，仅用于诊断链路关联，不参与授权 |

### 2.2 三种认证模式（`auth`）

| `auth.type` | 必填项 | 默认行为与约束 | 典型场景 |
| --- | --- | --- | --- |
| `cookie` | 无 | `csrfHeader` 默认 `X-CSRF-TOKEN`，`credentials` 默认 `same-origin`，自动附带 `X-Requested-With`；可配异步 `csrfToken()` | Spring Session、同源 Cookie 登录 |
| `bearer` | `token()` | `credentials` 默认 `omit`；每次请求与 SSE 重连重新读取最新令牌，空白或含换行在本地直接拒绝 | JWT、OAuth2、OIDC |
| `headers` | `headers()` | `credentials` 默认 `omit`；不可覆盖协议头或私有 `X-SparkTide-Business-*` 头，不可含换行 | Shiro、自定义 Token 请求头 |

### 2.3 本地身份隔离（`identityKey`）与安全底线

- **`identityKey()` 只做本地隔离，不发给服务端**：返回一个非秘密字符串（如 `userId + tenantId + loginEpoch`）。切换账号、租户或注销时该值变化，SDK 会立刻清空旧任务、消息、卡片与来源缓存，迟到的网络响应无法污染新页面。
- **Token 续期不要改 `identityKey`**：只要当前人与租户没变，就保持原值；SDK 每次发请求和重连都会重新调用 `token()`。注销后返回 `null`，后续请求在本地按 `401` 拦截；未配置 `identityKey` 时，须在业务注销/切换流程中手动调用 `ai.reset()`。
- **`context` 严禁放凭据**：业务上下文只在发送瞬间做一次 JSON 快照，传给后端工具参考，不会当成权限依据，也不会进入消息正文。

完整配置写法与禁止覆盖的请求头清单见 [前端核心](./SDK依赖/前端核心.md)。

---

## 3. 核心 API 分层速查

前端核心按使用颗粒度分为三层：**领域 API（精细异步控制）**、**任务句柄 `RunHandle`（单次运行流式控制）**、**统一聊天状态 `ChatStore`（面向界面的一站式状态机）**。

### 3.1 `AiClient` 领域命名空间

| 命名空间 / 方法 | 核心能力 | 典型用途 |
| --- | --- | --- |
| `ai.chat.run(input)` | 发起一次对话任务并返回共享 `RunHandle` | 后台静默触发、按钮触发一次性任务 |
| `ai.runs.get(runId)` | 按任务 ID 取回当前用户有权访问的既有 `RunHandle` | 页面刷新后按任务 ID 恢复读取 |
| `ai.agents.resolve(name)` | 解析已发布智能体的精确 `{id, version}`（失败不回退默认） | 发送前校验助手版本 |
| `ai.conversations.*` | `create`、`list`、`get`、`messages`、`send`、`edit`、`archive`、`restore`、`rename`、`delete`、`getSummary`、`generateSummary`、`generateTitle`、`generateSuggestions`、`getMetadataOperation`、`answer`、`cancelInput` | 历史分页、归档管理、摘要/标题生成、问卷回答与修订重答 |
| `ai.citations.preview(runId, id)` | 每次向业务后端重新鉴权后读取知识片段或工具快照 | 点击回答角标查看可核验来源 |
| `ai.artifacts.download(runId, id)` | 携带当前登录态下载平台托管的文件成果（返回 `Blob`） | 下载 AI 生成的 PDF 报告 |
| `ai.followUps.*` | `capabilities`、`list`、`submit`、`update`、`remove`、`control`（`PAUSE` / `RESUME` / `STOP`） | 回答进行中排队追问（`QUEUE`）或即时引导（`STEER`） |
| `ai.registerComponents(pack, opts)` | 注册通用组件包或业务卡片数组（最多 64 个，启动/建面板前调用） | 声明当前页面支持的渲染卡片 |
| `ai.createChat(options)` | 创建无框架 `ChatStore` 状态对象 | 原生 JS 或自定义状态绑定 |
| `ai.reset()` / `ai.onReset(fn)` / `ai.dispose()` | 本地身份重置、监听重置代次、永久销毁客户端 | 登录切换与微前端/应用卸载 |

### 3.2 任务句柄（`RunHandle`）常用方法

| 方法 / 属性 | 作用 |
| --- | --- |
| `id` / `getState()` | 读取任务 ID 与不可变 `RunSnapshot`（含 `run`、`text`、`parts`、`pendingApprovals`、`citations`、`references`、`connection`、`error`） |
| `subscribe(fn)` / `observe()` | 订阅快照变化（按绘制帧合并增量）或引用计数观察；返回退订函数，不取消后台任务 |
| `on('event' \| 'textDelta', fn)` | 逐条监听原始 `AgentEvent` 或可靠文本增量 |
| `watch()` / `completed({signal})` | 幂等开启或续读事件流；`completed()` 等待终态返回 `Run` |
| `approve(id)` / `reject(id)` | 批准或拒绝高危写操作工具确认（写请求绝不自动重试） |
| `cancel()` / `disconnect()` | `cancel()` 显式请求服务端中止任务；`disconnect()` 仅断开本地监听并保留已接收内容 |

### 3.3 统一聊天状态（`ChatStore` / `useChat` / `createChatMixin`）

`ai.createChat`、React/Vue 3 的 `useChat`、Vue 2 的 `createChatMixin` 以及 `<ChatPanel />` 共用同一套 `ChatOptions`、只读状态快照 `ChatViewState` 和动作集 `ChatViewActions`：

| 分组 | 核心状态字段（`ChatViewState`） | 对应动作（`ChatViewActions`） |
| --- | --- | --- |
| **会话与分页** | `conversations`、`conversationId`、`messages`、`nextOffset`、`hasEarlierMessages`、`archivedConversations`、`viewingArchive`、`conversationArchived` | `refresh`、`selectConversation`、`newConversation`、`loadEarlierMessages`、`refreshArchived`、`viewArchive`、`archiveConversation`、`restoreConversation`、`renameConversation`、`deleteConversation` |
| **输入与运行** | `input`、`sending`、`loading`、`run`、`status`、`connection`、`canSend`、`canStop` | `setInput`、`send`、`stop`、`reconnect`、`editMessage` |
| **审批与问卷** | `pendingApprovals`、`pendingInput`、`inputAnswerUncertain`、`canEditMessages` | `approve`、`reject`、`answerInput`、`cancelInput` |
| **追问与引导** | `followUpCapabilities`、`followUps`、`followUpMode`、`followUpUncertain`、`canFollowUp` | `setFollowUpMode`、`enqueue`、`steer`、`updateFollowUp`、`removeFollowUp`、`pauseFollowUps`、`resumeFollowUps`、`recoverFollowUp`、`refreshFollowUps` |
| **摘要、来源与文件** | `summary`、`nextSuggestions`、`artifacts`、`citationPreview`、`error` | `loadSummary`、`generateSummary`、`generateTitle`、`previewCitation`、`dismissCitation`、`downloadArtifact`、`previewArtifact`、`openArtifactDownload`、`dismissError` |

> 界面动作返回 `void`（除 `answerInput`、`cancelInput`、`downloadArtifact`、`previewArtifact`、`openArtifactDownload` 返回 `Promise`），错误自动写入 `state.error` 并触发 `onError`。三框架详细代码见 [前端核心](./SDK依赖/前端核心.md)。

---

## 4. 界面包、自定义业务卡片与通用组件速查

### 4.1 界面包与 14 个可组合部件

`@sparktide/ui-basic` 与 `@sparktide/ui-dashboard` 在 `/react`、`/vue`、`/vue2` 子路径导出完全一致的 14 个组件，区别只在默认视觉令牌与 `style.css`：

- **容器与主题**：`ChatPanel`（别名 `Panel`）、`ChatSurface`、`ChatTheme`、`ThemePortal`
- **对话主体**：`ConversationList`、`MessageList`、`ChatInput`、`RunStatus`
- **审批与辅助**：`ApprovalList`、`FollowUpList`、`CitationPreview`、`SummaryPanel`、`ChatError`

全量属性、两套皮肤的默认色值、`--st-*` 主题变量（如 `--st-color-primary`、`--st-height`、`--st-content-max-width`）与插槽详见 [聊天界面（基础 / 大屏）](./SDK依赖/基础界面.md)。

### 4.2 自定义业务卡片（`defineAiComponent` + `s`）

当后端工具通过 `@RenderWith(value = "...", version = "1.0.0")` 返回结构化数据时，前端使用 `defineAiComponent` 与闭合 Schema 构造器 `s` 注册本地渲染器：

- `s` 支持 `string()`、`number()`、`integer()`、`boolean()`、`enum([...])`、`array(item)`、`object({...})`，链式支持 `.optional()`、`.describe()`、`.min()`、`.max()`，自动提供 TypeScript 类型推导与运行时闭合校验（拒绝未声明字段）。
- `ai.registerComponents(...)` 最多注册 **64 个**组件；名称或精确版本重复时直接抛错且不破坏已有注册。
- 数据不合法、版本未匹配或渲染抛错时，面板自动隔离故障并展示 `fallback` 纯文本，不拖垮整个会话。

### 4.3 通用展示组件（`@sparktide/ai-components`）

不想逐个手写统计卡、表格、图表或表单时，可直接引入 `@sparktide/ai-components@0.2.4-rc.1` 与 `@sparktide/ai-components/style.css`：

- 默认注册 `common.genui`（展示）、`common.genui-form`（表单）、`common.genui-question`（问卷）三组 `3.0.0` 合同；`common.genui-icons`（图标）需写入 `include` 按需启用。
- 内置 52 种节点，Mermaid、three.js、ECharts、图标集等引擎按需懒加载；Vite 工程一行接入 `@sparktide/ai-components/vite` 的 `genuiAssets()` 插件即可自动托管静态资产。
- 不含地图组件；后端 `@Agent` 默认 `commonComponents = true`。完整节点与部署说明见 [通用展示组件](./SDK依赖/通用展示组件.md)。

---

## 5. 生命周期、取消语义与错误边界 {#error-boundary}

### 5.1 生命周期与操作语义速查

| 场景 | 正确操作 | 实际行为与边界 |
| --- | --- | --- |
| 切换用户 / 租户 / 注销 | 让 `identityKey()` 变化，或调用 `ai.reset()` | 清空全部本地任务、消息、卡片与引用，旧句柄永久失效；**不取消平台后台任务** |
| 应用或微前端卸载 | 调用 `ai.dispose()` | 释放所有订阅与监听；之后任何调用抛 `CLIENT_DISPOSED` |
| 仅卸载聊天子视图 | 组件自动卸载或调用 `chat.disconnect()` | 只关闭本地事件读取，保留可重新挂载状态，不取消后台任务 |
| 用户点击停止回答 | `chat.stop()` 或 `task.cancel()` | 显式请求服务端取消任务；**不会回滚此前已执行的业务写操作** |
| 网络闪断恢复接收 | `chat.reconnect()` 或 `task.watch()` | 携带游标续读同一任务，绝不重发消息或重跑工具 |
| 写请求超时结果未确认 | 保留原幂等键，先读原任务状态 | SDK **绝不自动重发**消息、审批、问卷或追问写操作 |

### 5.2 `SparkTideError` 与本地错误码（`status === 0`）

所有 SDK 失败都会脱敏包装为 `SparkTideError`（含 `status`、`code`、`message`、`runId`、`traceId`、`retryable`），不含任何原始令牌。`status === 0` 表示本地或流式协议错误：

| `error.code` | 触发原因 | 建议处理 |
| --- | --- | --- |
| `CLIENT_RESET` | 登录身份已切换或调用了 `reset()` | 丢弃旧句柄，按新身份重新加载视图 |
| `CLIENT_DISPOSED` | 客户端实例已调用 `dispose()` | 重建新的 `AiClient`，不要继续使用旧实例 |
| `CLIENT_AUTH_INVALID` | 读取 `identityKey()` 时抛错 | 修正身份函数；不要循环重试 |
| `INVALID_EVENT` / `INVALID_RESPONSE` / `INVALID_STREAM` / `INVALID_PREVIEW` | 事件信封或响应报文不符合协议 | 核对前后端 SDK 与平台版本是否同为 `0.2.4-rc.1`，检查反向代理是否改写响应 |
| `EVENT_GAP` / `EVENT_TOO_LARGE` | 事件序号不连续，或单条事件超过 `1 MiB` | `EVENT_GAP` 从已确认游标重连；超限需检查服务端输出体积 |
| `STREAM_DISCONNECTED` / `STREAM_INTERRUPTED` | SSE 中断或恢复达到上限 | 调用 `reconnect()` 或查询任务终态，不要重发提问 |
| `OUTPUT_TOO_LARGE` | 单轮输出文本或消息片段数量超出保护上限 | 精简工具返回体积，避免单次输出过大 |
| `FOLLOW_UP_OUTCOME_UNKNOWN` / `FOLLOW_UP_UNSUPPORTED` | 追问结果未确认，或服务端未开放所选追问模式 | 结果未知时调用 `recoverFollowUp()` 同键恢复；模式不支持先读 `capabilities()` |
| `METADATA_WAIT_TIMED_OUT` / `METADATA_WAIT_CANCELLED` | 等待摘要或标题生成超时/中止（见 `ConversationMetadataError`） | 按 `operationId` / 原 `idempotencyKey` 恢复查询，不盲目重复触发模型 |
| `PREVIEW_DROPPED` / `PREVIEW_UNCOMMITTED` | 停止或断线时仍有临时预览未落库 | 提示用户刷新后以服务端已保存记录为准 |

### 5.3 业务聊天网关 HTTP 错误（`/api/ai`）

业务后端挂载的 `/api/ai` 网关统一返回脱敏信封 `{"error":{"code":"...","message":"..."}}`：

| HTTP 状态码 | `error.code` | 含义与排查方向 |
| --- | --- | --- |
| `400` | `INVALID_REQUEST` | 请求参数、消息长度或协议字段不合法 |
| `401` | `UNAUTHENTICATED` | 用户未登录、令牌过期，或违规把令牌拼在 URL 查询串里 |
| `403` | `PERMISSION_DENIED` | 当前用户无权访问该助手、会话或资源 |
| `403` | `ORIGIN_REJECTED` | 跨域请求 `Origin` 未加入后端 `sparktide.chat.security.allowed-origins` |
| `403` | `CSRF_REQUIRED` | Cookie 写请求缺少有效 CSRF 头 |
| `404` | `RESOURCE_NOT_FOUND` | 智能体名称拼写错误、尚未发布或接口当前未开放 |
| `412` | `REVISION_MISMATCH` | 跟进队列修订号过期，先刷新最新状态再提交 |
| `429` | `QUOTA_EXCEEDED` | 超出后端 `sparktide.chat.max-streams` 或平台并发/预算配额 |
| `503` | `UPSTREAM_UNAVAILABLE` | 平台或模型下游不可用；先核对原任务状态，切勿盲目重试写请求 |

完整 HTTP 与领域错误码见 [公共错误码](./公共错误码.md)。

相关页面：[前端接入](../开发接入/前端接入.md) · [自定义界面](../开发接入/自定义界面.md) · [完整示例](../开发接入/完整示例.md) · [后端 SDK](./后端SDK.md) · [事件协议](./事件协议.md) · [版本与兼容性](./版本与兼容性.md)。
