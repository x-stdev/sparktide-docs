---
title: 后端 SDK
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 后端 SDK

Java 17 的同一 Starter 支持 Spring Boot 3.5.7 与 4.0.8。宿主使用自己的 Boot BOM 提供 Spring MVC，Boot 3 使用 `spring-boot-starter-web`，Boot 4 使用 `spring-boot-starter-webmvc`。Java 8 / Boot 2.6.6 单独使用 `sdk-spring-boot2-starter`。

启澜后端 SDK 已公开发布至 **Maven Central**（坐标组 `fun.stdev.sparktide`，版本 `0.2.4-rc.1`，Java/Kotlin 包名保持 `dev.sparktide.sdk.*`）。它运行在你的业务服务进程内，负责**注解声明同步、挂载 `/api/ai` 聊天网关、以及在原有登录与权限链下安全执行工具与知识回调**。

> 首次集成请按步骤阅读 [后端接入](../开发接入/后端接入.md) 与 [身份与权限](../开发接入/身份与权限.md)；本页用于集中查阅全部 15 个模块、注解参数、配置键、注册生命周期 API 与错误边界。

---

## 1. 模块矩阵与快速选型

一个业务服务**只能引入 `sdk-java`（Java 17）或 `sdk-java8`（Java 8）其中一套核心**，切勿混用。Spring 工程直接引入对应 Starter 即可自动传递核心模块；模型适配器与扩展能力按需追加。

### 1.1 运行时与启动器

| 模块（`fun.stdev.sparktide`） | 适用环境 | 核心职责 | 详情 |
| --- | --- | --- | --- |
| `sdk-spring-boot-starter` | **Java 17 + Spring Boot 3.5.7 或 4.0.8**（Jakarta） | 默认推荐；自动扫描注解、挂载 `/api/ai`、管理注册生命周期（传递 `sdk-java`） | [核心与 Spring Boot](./SDK依赖/核心与SpringBoot.md) |
| `sdk-spring-boot2-starter` | **Java 8 + Spring Boot 2.6.6**（javax） | 兼容旧版 Spring Boot 2 工程，配置键与 Boot 3/4 完全一致（传递 `sdk-java8`） | [核心与 Spring Boot](./SDK依赖/核心与SpringBoot.md) |
| `sdk-kotlin` | **Java 17 + Kotlin**（2.3.20） | 提供协程挂起工具、Kotlin DSL、挂起权限判定与 `chatAs`（基于 `sdk-java`） | [核心与 Spring Boot](./SDK依赖/核心与SpringBoot.md) |
| `sdk-java` | **Java 17（非 Spring）** | 公开客户端 `PlatformClient` 与注解/上下文契约，无 Spring 时手动接入 | [核心与 Spring Boot](./SDK依赖/核心与SpringBoot.md) |
| `sdk-java8` | **Java 8（非 Spring）** | 与 `sdk-java` 同包名、同 API，字节码目标 Java 8 | [核心与 Spring Boot](./SDK依赖/核心与SpringBoot.md) |

### 1.2 模型适配器（按厂商按需引入）

| 模块（`fun.stdev.sparktide`） | 适用场景 | 详情 |
| --- | --- | --- |
| `sdk-model-openai-compatible` | 任意 OpenAI Chat Completions 兼容网关（自建网关/中转/国内兼容接口） | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-deepseek` | DeepSeek 官方接口预设 | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-openai` | OpenAI 官方 `api.openai.com` 预设 | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-ollama` | 本机或内网自建 Ollama（原生 `/api/chat`） | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-opencode-go` | OpenCode Go 兼容端点预设 | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-spi` | 模型注解与能力枚举（Starter 与核心已传递，一般无需单独引入） | [模型与适配器](./SDK依赖/模型与适配器.md) |
| `sdk-model-http` | 仅编写自定义 HTTP 供应商适配器时继承 `HttpModelAdapter` 使用 | [模型与适配器](./SDK依赖/模型与适配器.md) |

### 1.3 文档与查询扩展（可选）

| 模块（`fun.stdev.sparktide`） | 适用场景 | 详情 |
| --- | --- | --- |
| `sdk-document-pdf` | 让业务工具生成 PDF 成果（基于 PDFBox + JFreeChart，需自备中文字体） | [文档与 GraphQL 扩展](./SDK依赖/文档与GraphQL扩展.md) |
| `sdk-document-spi` | 自定义 `DocumentRenderer` 渲染器时使用（核心已传递） | [文档与 GraphQL 扩展](./SDK依赖/文档与GraphQL扩展.md) |
| `sdk-query-graphql` | Java 17 工程将只读 GraphQL Schema 直接暴露为 AI 工具 | [文档与 GraphQL 扩展](./SDK依赖/文档与GraphQL扩展.md) |

### 典型安装依赖（Java 17 + Spring Boot 3.5.7 或 4.0.8）

::: code-group

```kotlin [Gradle Kotlin DSL]
repositories {
    mavenCentral()
}

dependencies {
    implementation("fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1")
    implementation("fun.stdev.sparktide:sdk-model-openai-compatible:0.2.4-rc.1")
    // 宿主按自身 Boot BOM 提供 Spring MVC：Boot 3.5.7 用 spring-boot-starter-web，Boot 4.0.8 用 spring-boot-starter-webmvc
    implementation("org.springframework.boot:spring-boot-starter-web")
}
```

```groovy [Gradle Groovy DSL]
repositories {
    mavenCentral()
}

dependencies {
    implementation 'fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1'
    implementation 'fun.stdev.sparktide:sdk-model-openai-compatible:0.2.4-rc.1'
    // 宿主按自身 Boot BOM 提供 Spring MVC：Boot 3.5.7 用 spring-boot-starter-web，Boot 4.0.8 用 spring-boot-starter-webmvc
    implementation 'org.springframework.boot:spring-boot-starter-web'
}
```

```xml [Maven]
<dependency>
  <groupId>fun.stdev.sparktide</groupId>
  <artifactId>sdk-spring-boot-starter</artifactId>
  <version>0.2.4-rc.1</version>
</dependency>
<dependency>
  <groupId>fun.stdev.sparktide</groupId>
  <artifactId>sdk-model-openai-compatible</artifactId>
  <version>0.2.4-rc.1</version>
</dependency>
<!-- 宿主按自身 Boot BOM 提供 Spring MVC：Boot 3.5.7 用 spring-boot-starter-web，Boot 4.0.8 用 spring-boot-starter-webmvc -->
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-web</artifactId>
</dependency>
```

:::

---

## 2. 核心注解与上下文 API 速查

### 2.1 声明式注解一览

| 注解 | 标注位置 | 关键属性与默认值 | 用途 |
| --- | --- | --- | --- |
| `@AiProvider` | 继承自厂商 Provider 的类 | `baseUrl` / `endpoint`（互斥）、`apiKey`（支持 `${...}` 读取环境变量） | 声明模型服务地址与密钥来源，密钥绝不上传平台 |
| `@AiModel` | 继承自 `Provider.Model` 的类 | `name`、`model`（真实厂商模型 ID）、`provider`、`maxOutputTokens`、`streaming`、`toolCalling`、`structuredOutput`（能力默认 `Support.UNKNOWN`） | 声明具体模型及已验证的能力开关 |
| `@Agent` | 普通类（无需 `@Component`） | `name`、`instructions`、`model`、`tools`、`knowledge`、`defaultAgent`、`permissions`、`commonComponents`（默认 `true`）、`maxSteps`（默认 `8`）、`maxToolCalls`（默认 `8`）、`timeoutSeconds`（默认 `60`，上限 `60`） | 组装一个可发布的 AI 助手及安全护栏 |
| `@Tool` | Spring Bean 方法 | `name`、`description`、`effect`（`READ` / `COMPUTE` / `WRITE` / `DANGEROUS`）、`confirmation`（`NONE` / `REQUIRED`）、`permissions`、`roles`（默认 `USER`、`APP_ADMIN`） | 把业务方法安全开放给 AI 调用；写操作设 `confirmation = REQUIRED` |
| `@Knowledge` | Spring Bean 方法 | `name`、`description`、`topK`（默认 `3`） | 对接业务已有知识检索，过滤条件写在你的 Service 内 |
| `@RenderWith` | `@Tool` 方法 | `value`（卡片 ID）、`version`、`fallback`（默认「请查看文字结果。」） | 将工具返回的结构化数据交由前端对应业务卡片渲染 |

### 2.2 回调上下文与身份类型

在 `@Tool` 或 `@Knowledge` 方法的第二个参数注入上下文，即可直接读取当前登录用户、租户、幂等键与下游认证头：

| 类型 | 关键方法 / 字段 | 用途 |
| --- | --- | --- |
| `ToolContext` | `appId()`、`userId()`、`tenantId()`、`callId()`、`runId()`、`deadline()`、`trustedContext()`、`authentication()` | 工具回调上下文；**写操作务必把 `callId()` 作为幂等键** |
| `KnowledgeContext` | `userId()`、`tenantId()`、`appId()`、`trustedContext()` | 知识检索回调上下文，按当前用户/租户过滤文档权限 |
| `BusinessAuthentication` | `token()`（Bearer 令牌）、`header(name)`、`headers()`、`expiresAt()` | 仅在当次回调期间有效，用于透传登录态调用下游微服务，**切勿写入日志或返回值** |
| `BusinessPrincipalMapper` | `UserIdentity.of(subjectId)` / `UserIdentity.of(subjectId, tenantId)` | 注册为 Spring Bean，把自定义登录对象映射为启澜用户与租户（最长 128 字符） |

### 2.3 工具与身份透传示例

::: code-group

```java [Java]
@Component
public class EquipmentTools {
    public record QueryInput(String equipmentId) {}
    public record QueryOutput(String equipmentId, String state) {}

    @Tool(name = "equipment-status", description = "查询机组当前状态，只读")
    @RenderWith(value = "equipment.status", version = "1.0.0")
    public QueryOutput status(QueryInput input, ToolContext context) {
        // 透传当前用户登录态调用下游服务
        String bearer = context.authentication().token();
        return equipmentClient.getStatus(bearer, context.tenantId(), input.equipmentId());
    }

    @Tool(name = "restart-equipment",
          description = "重启机组服务，需用户点击确认",
          effect = AgentTool.Effect.DANGEROUS,
          confirmation = Confirmation.REQUIRED,
          permissions = {"equipment:restart"})
    public QueryOutput restart(QueryInput input, ToolContext context) {
        // 用 context.callId() 做业务幂等键，防止重复执行
        return equipmentService.restart(input.equipmentId(), context.callId());
    }
}
```

```kotlin [Kotlin]
@Component
class EquipmentTools {
    data class QueryInput(val equipmentId: String)
    data class QueryOutput(val equipmentId: String, val state: String)

    @Tool(name = "equipment-status", description = "查询机组当前状态，只读")
    @RenderWith(value = "equipment.status", version = "1.0.0")
    fun status(input: QueryInput, context: ToolContext): QueryOutput {
        val bearer = context.authentication().token()
        return equipmentClient.getStatus(bearer, context.tenantId(), input.equipmentId)
    }

    @Tool(name = "restart-equipment",
        description = "重启机组服务，需用户点击确认",
        effect = AgentTool.Effect.DANGEROUS,
        confirmation = Confirmation.REQUIRED,
        permissions = ["equipment:restart"])
    fun restart(input: QueryInput, context: ToolContext): QueryOutput =
        equipmentService.restart(input.equipmentId, context.callId())
}
```

:::

---

## 3. Spring Boot 核心配置项（`application.yml`）

只要配置了 `sparktide.application`，Starter 就会自动开启平台注册并挂载聊天网关（默认 `/api/ai`）。

| 配置键 | 默认值 | 说明 |
| --- | --- | --- |
| `sparktide.application` | 无（必填） | 业务应用标识；配置后自动启用 SDK |
| `sparktide.platform.url` | 无（必填） | 启澜平台地址（如 `http://127.0.0.1:9296`） |
| `sparktide.platform.credential` | 无（必填） | 平台应用接入密钥（仅放后端环境变量，绝不进前端） |
| `sparktide.http.path` | `/api/ai` | 暴露给业务前端的聊天接口路径前缀 |
| `sparktide.deployment.mode` | `PRODUCTION` | `DEVELOPMENT`（启动自动同步声明）或 `PRODUCTION`（启动仅校验已发布版本，不私自发布） |
| `sparktide.deployment.version` | `1.0.0` | 代码声明版本号；修改助手/工具定义发版时递增 |
| `sparktide.callbacks.url` | 无 | 启澜平台回调你业务服务的根地址；SDK 在它后面拼出权限、上下文与各能力的回调路径，含工具、知识、权限或上下文回调时必填 |
| `sparktide.callbacks.credential` | 无 | 回调鉴权密钥 |
| `sparktide.callbacks.secret-reference` | 无 | 平台侧登记的回调密钥引用名 |
| `sparktide.callbacks.ledger-directory` | 无 | 回调防重放本地账本目录（含写操作工具时必填） |
| `sparktide.callbacks.port` | 无 | 回调服务监听端口 |
| `sparktide.bind-address` | `127.0.0.1` | 回调监听网卡（跨机部署时需改为实际可达网卡） |
| `sparktide.chat.max-streams` | `32` | 单实例允许的最大并发 SSE 流数量（范围 `1 ~ 256`） |
| `sparktide.chat.stream-timeout-ms` | `650000` | 单条流式连接最长超时毫秒数（范围 `1000 ~ 900000`） |
| `sparktide.chat.request-timeout-ms` | `30000` | 普通聊天请求超时毫秒数（范围 `1000 ~ 300000`） |
| `sparktide.chat.security.allowed-origins` | 空 | 跨域前端白名单（填写完整 Origin，不支持通配符） |
| `sparktide.authentication.headers` | 7 个常用头 | 需要转发给下游回调的认证头白名单（默认含 `Authorization`、`Cookie`、`token` 等） |
| `sparktide.authentication.ttl-seconds` | `600` | 短期回调认证凭据有效期秒数（范围 `1 ~ 3600`） |

> **`sparktide.callbacks.url` 与 `SPARKTIDE_PUBLIC_BASE_URL`**：示例配置里的 `${SPARKTIDE_PUBLIC_BASE_URL:...}` 只是给你的 `callbacks.url` 取的环境变量占位名，**不是平台环境变量**，平台不读取它。这个值会拼出 `/permission`、`/context` 和各能力回调的路径，必须是平台所在网络可达的地址（跨机或容器部署不能写 `127.0.0.1`）。需要回调却缺失时启动失败，原文是 `Callback URL required`；注解式 Agent 另见 `Public callback base URL is required for annotated agents`。配置与排查细节见 [后端接入 · 回调根地址](../开发接入/后端接入.md#callback-base-url)。

---

## 4. 注册生命周期与生产发版（`SparkTideRegistration`）

Starter 自动注册了 `SparkTideRegistration` Bean，用于在运行期检查健康状态或在 CI/CD 中执行原子发版：

| 方法 | 返回值 / 作用 |
| --- | --- |
| `registrationReport()` | 获取最近一次代码声明与平台已发布版本的差异报告 |
| `publication()` | 获取最近一次成功发布的版本快照（未发布时为空） |
| `capabilitiesReady()` | 判断平台连接、声明发布状态与回调租约是否全部就绪 |
| `lastLeaseFailure()` | 最近一次回调续租失败的脱敏原因（正常时为 `null`） |
| `callbackPort()` | 当前回调实际监听端口（未启用回调或已停止时为 `-1`） |
| `release(reason)` | **生产发版入口**：将当前代码清单原子发布到平台并记录变更说明 |
| `refreshRegistration()` | 手动刷新只读差异报告（不会修改平台默认入口） |

> **多实例发版规范**：生产环境保持默认 `sparktide.deployment.mode=PRODUCTION`，避免多实例滚动重启时各自尝试修改线上版本；需要上线新版时，递增 `sparktide.deployment.version` 后由 CI 脚本或受控运维任务调用一次 `registration.release("发布说明")` 即可。

---

## 5. 非 Spring 客户端（`PlatformClient`）与网关错误边界

### 5.1 非 Spring 工程使用 `PlatformClient`

没有 Spring 容器时，可直接引入 `sdk-java`（或 `sdk-java8`）构造 `PlatformClient(URI base, String appId, Supplier<String> token)`：
- 使用应用凭证完成注册、发布和受控查询；
- 需要代表具体业务用户发起操作时，调用 `client.forUser(...)` 切换用户凭证并自动复用底层 HTTP 连接池；
- 写请求默认绝不自动重发。

### 5.2 聊天网关对外错误映射（`SdkHttpErrors`）

业务后端挂载的 `/api/ai` 网关会自动屏蔽底层堆栈与敏感细节，统一返回 `{"error":{"code":"...","message":"..."}}`：

| 异常来源 | HTTP 状态码 | `error.code` | 说明 |
| --- | --- | --- | --- |
| 平台 `PlatformException`（400–599） | 透传原状态码 | 透传原错误码 | 消息统一脱敏为 `SDK request could not be completed` |
| 非法参数或不可读 JSON | `400` | `INVALID_REQUEST` | 检查请求字段、类型或协议版本 |
| 未登录 / 查询串带 Token | `401` | `UNAUTHENTICATED` | 引导用户重新登录，禁止 URL 传令牌 |
| 无权限 / `appId` 越界 | `403` | `PERMISSION_DENIED` | 由原有权限框架或应用范围校验拒绝 |
| 非法跨域 `Origin` | `403` | `ORIGIN_REJECTED` | 将前端域名加入 `allowed-origins` |
| Cookie 写请求缺 CSRF | `403` | `CSRF_REQUIRED` | 补齐 CSRF 头或使用同源请求 |
| 追问修订号冲突 | `412` | `REVISION_MISMATCH` | 重新读取最新排队修订号后再提交 |
| 并发流连接数超限 | `429` | `QUOTA_EXCEEDED` | 达到 `sparktide.chat.max-streams` 上限 |
| 网关关闭或下游不可用 | `503` | `UPSTREAM_UNAVAILABLE` | 先查询原任务状态，不要盲目重试写操作 |

相关页面：[后端接入](../开发接入/后端接入.md) · [身份与权限](../开发接入/身份与权限.md) · [前端 SDK](./前端SDK.md) · [完整示例](../开发接入/完整示例.md)。
