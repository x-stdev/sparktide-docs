# 0.2.4-rc.1 公开示例

这些目录是启澜 `0.2.4-rc.1` 的独立示例应用，只包含业务侧源码和标准构建文件，不包含凭据或构建缓存。

制品版本固定为 `0.2.4-rc.1`。后端坐标组为 `fun.stdev.sparktide`（已发布至 Maven Central），前端包为 `@sparktide/frontend-sdk`、`@sparktide/ui-basic`、`@sparktide/ui-dashboard`、`@sparktide/ai-components`（已发布至 npm registry）。示例构建文件直接声明公网坐标，按标准 Gradle / npm 流程安装与构建即可。

解压后可直接进入对应子目录构建与运行。

## 目录

| 目录 | 覆盖的用途 |
| --- | --- |
| [java-ops-assistant](./java-ops-assistant/) | Java 17、Spring Boot 4：Provider、模型、只读工具、需确认的写工具、按租户过滤的知识、主体映射 |
| [kotlin-ops-assistant](./kotlin-ops-assistant/) | 与上一目录等价的 Kotlin 声明，另含挂起工具、权限、可信上下文和 `chatAs` |
| [core-client](./core-client/) | 无界面的 TypeScript 与 JavaScript 客户端：`createClient`、`createChat`、`chat.run`、跟进提交 |
| [react-chat](./react-chat/) | React：`ChatPanel`、`useChat`、业务卡片、通用组件、跟进；大屏组件在 `dashboard.tsx` |
| [vue3-chat](./vue3-chat/) | Vue 3：插件、`ChatPanel`、`useChat`、业务卡片、通用组件 |
| [vue2-chat](./vue2-chat/) | Vue 2：插件、`ChatPanel`、`createChatMixin`、业务卡片、通用组件 |

示例中的机组、工单和账号对照均为演示用模拟数据，实际业务接入请替换为真实服务与登录认证。
