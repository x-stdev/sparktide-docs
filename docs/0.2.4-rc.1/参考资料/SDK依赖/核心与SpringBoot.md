---
title: 核心与 Spring Boot
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 核心与 Spring Boot

Java 17 的同一 Starter 支持 Spring Boot 3.5.7 与 4.0.8。宿主使用自己的 Boot BOM 提供 Spring MVC，Boot 3 使用 `spring-boot-starter-web`，Boot 4 使用 `spring-boot-starter-webmvc`。Java 8 / Boot 2.6.6 单独使用 `sdk-spring-boot2-starter`。

本页涵盖后端 SDK 的运行时核心与框架集成模块，帮助你按现有 Java / Spring Boot / Kotlin 技术栈选对依赖、配好参数并跑通生产发版与协程调用。

> 所有模块均已发布至 **Maven Central**（`groupId: fun.stdev.sparktide`，版本 `0.2.4-rc.1`，Java/Kotlin 包名保持 `dev.sparktide.sdk.*`）。

---

## 1. 一张表选对核心与启动器

| 你的项目环境 | 应引入的坐标（`fun.stdev.sparktide`） | 自动传递的核心 | 关键注意点 |
| --- | --- | --- | --- |
| **Java 17 + Spring Boot 3.5.7 或 4.0.8**（默认推荐） | `sdk-spring-boot-starter:0.2.4-rc.1` | `sdk-java` | 不传递 Spring Boot 运行时；宿主通过自有 Boot BOM 提供 Spring MVC（Boot 3 用 `spring-boot-starter-web`，Boot 4 用 `spring-boot-starter-webmvc`） |
| **Java 8 + Spring Boot 2.6.6** | `sdk-spring-boot2-starter:0.2.4-rc.1` | `sdk-java8` | 基于 `javax.servlet`，配置键与 Boot 3/4 **完全一致**，字节码目标 Java 8（不支持 `sdk-kotlin` 与 `sdk-query-graphql`） |
| **Java 17 + Kotlin 协程项目** | 在 Boot 3/4 Starter 基础上追加 `sdk-kotlin:0.2.4-rc.1` | `sdk-java` + `kotlinx-coroutines-core:1.10.2` | 提供 `suspend` 工具、`chatAs` DSL 与挂起权限端口 |
| **无 Spring 工程（Java 17 / Java 8）** | `sdk-java:0.2.4-rc.1` 或 `sdk-java8:0.2.4-rc.1` | 仅核心客户端与注解 | 通过 `PlatformClient` 手动调用平台 API，不自动挂载聊天网关 |

> **切勿混用两套核心**：同一个业务进程只能有 `sdk-java` 或 `sdk-java8` 其中一套。模型适配器不包含在 Starter 内，需另行引入（见 [模型与适配器](./模型与适配器.md)）。

::: code-group

```kotlin [Gradle Kotlin DSL]
dependencies {
    // Java 17 + Spring Boot 3.5.7 或 4.0.8（Java 8 / Boot 2 换为 sdk-spring-boot2-starter）
    implementation("fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1")
    implementation("fun.stdev.sparktide:sdk-model-openai-compatible:0.2.4-rc.1")
    // Kotlin 协程项目按需追加：
    // implementation("fun.stdev.sparktide:sdk-kotlin:0.2.4-rc.1")
    // 宿主按自身 Boot BOM 提供 Spring MVC：Boot 3.5.7 用 spring-boot-starter-web，Boot 4.0.8 用 spring-boot-starter-webmvc
    implementation("org.springframework.boot:spring-boot-starter-web")
}
```

```groovy [Gradle Groovy DSL]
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

## 2. Spring Boot 自动装配与配置详解

在 `application.yml` 中配置了 `sparktide.application` 后，Starter 会自动开启注解扫描、平台注册和 `/api/ai` 聊天网关。

### 2.1 分组配置项与默认值

| 配置分组 | 核心键与默认范围 | 实践建议 |
| --- | --- | --- |
| **应用与平台连接** | `sparktide.application`、`sparktide.platform.url`、`sparktide.platform.credential` | 密钥通过环境变量注入，绝不提交代码库 |
| **部署模式** | `sparktide.deployment.mode`（默认 `PRODUCTION`）、`version`（默认 `1.0.0`） | 本地联调设为 `DEVELOPMENT` 自动同步；生产保持 `PRODUCTION` 仅启动校验 |
| **聊天网关** | `sparktide.http.path`（默认 `/api/ai`）、`sparktide.chat.max-streams`（默认 `32`，`1..256`）、`stream-timeout-ms`（默认 `650000`）、`request-timeout-ms`（默认 `30000`） | 按同时在线提问人数调整 `max-streams` |
| **回调通道** | `sparktide.callbacks.url`、`credential`、`secret-reference`、`ledger-directory`、`port`、`sparktide.bind-address`（默认 `127.0.0.1`） | 跨机器部署时修改 `bind-address` 并确保平台能访问 `callbacks.url` |
| **浏览器跨域** | `sparktide.chat.security.allowed-origins`（默认空）、`allow-credentials`（默认 `false`） | 优先同源反代；跨域时填写完整 Origin（禁止通配符） |
| **登录头透传** | `sparktide.authentication.headers`（默认 7 个常用头）、`ttl-seconds`（默认 `600`，`1..3600`） | 自定义登录头时记得把仍需用的 `Authorization`/`Cookie` 一并列出 |

> **避坑提醒**：`sparktide.application` 等新键与旧键（如 `sparktide.app-id`）不要同时配置成不同值，否则启动会直接报错。一个应用最多只允许注册一个 `PermissionProvider` 和一个 `AgentContextProvider` Bean。

---

## 3. 注册生命周期与生产 CI 发布（`SparkTideRegistration`）

Starter 自动暴露 `SparkTideRegistration` Bean，方便你在健康检查接口里观测状态，或在 CI/CD 流水线中执行原子发版：

| 方法 | 说明 |
| --- | --- |
| `registrationReport()` | 获取代码声明与平台当前版本的差异报告 |
| `publication()` | 获取最近一次发布的版本快照（未发布时为空） |
| `capabilitiesReady()` | 平台连通、声明已发布且回调租约均健康时返回 `true` |
| `lastLeaseFailure()` | 最近一次回调续租失败原因（正常时为 `null`） |
| `callbackPort()` | 当前回调实际监听端口（未开启回调时为 `-1`） |
| `release(reason)` | **生产发版入口**：原子发布当前代码版本并附带发布说明 |
| `refreshRegistration()` | 手动刷新只读差异报告（不会修改平台默认入口） |

### 生产环境发布示例（受控运维接口或 CI 脚本）

::: code-group

```java [Java]
@Service
public class ReleaseService {
    private final SparkTideRegistration registration;

    public ReleaseService(SparkTideRegistration registration) {
        this.registration = registration;
    }

    public void publishNewVersion(String reason) {
        if (!registration.capabilitiesReady()) {
            throw new IllegalStateException("启澜能力未就绪：" + registration.lastLeaseFailure());
        }
        registration.release(reason);
    }
}
```

```kotlin [Kotlin]
@Service
class ReleaseService(private val registration: SparkTideRegistration) {
    fun publishNewVersion(reason: String) {
        check(registration.capabilitiesReady()) {
            "启澜能力未就绪：${registration.lastLeaseFailure()}"
        }
        registration.release(reason)
    }
}
```

:::

---

## 4. 非 Spring 手动调用与 Kotlin 协程扩展

### 4.1 使用 `PlatformClient`（非 Spring 或后台主动触发对话）

`PlatformClient` 构造签名为 `(URI base, String appId, Supplier<String> token)`：
- 默认使用应用级凭证操作注册与发布；
- 需要代表已认证业务用户发起对话时，通过 `client.forUser(() -> userCredential)` 切换用户凭证并复用连接池；
- Kotlin 引入 `sdk-kotlin` 后，可直接使用更简洁的 `chatAs` 挂起 DSL：

::: code-group

```java [Java]
CompletionStage<Map<String, Object>> pending = client
    .forUser(() -> userCredential)
    .chat(ChatRequest.builder("查询 pump-01 状态")
        .agent("main", "1.0.0")
        .build());
```

```kotlin [Kotlin]
val receipt = client.chatAs(user, { userCredential }) {
    message("查询 pump-01 状态")
    agent("main", "1.0.0")
}
```

:::

> **取消语义**：取消 Kotlin 协程或 `CompletionStage` 只会停止本地等待，**不会**自动取消平台侧已在运行的任务。

### 4.2 Kotlin 挂起工具与挂起权限扩展

引入 `sdk-kotlin` 后，你可以直接在 `@Tool` 上写 `suspend fun` 调用协程版业务 Service；如果权限判定或上下文构造本身是异步 IO，可实现 `dev.sparktide.sdk.kotlin.PermissionProvider` 与 `AgentContextProvider` 并通过 `.asJavaProvider()` 桥接给核心。

- 如果在 Spring MVC 控制器里也使用了 `suspend` 方法，请额外引入 `org.jetbrains.kotlinx:kotlinx-coroutines-reactor:1.10.2`。
- `AgentContextProvider` 返回的 `TrustedContext` 键名不能覆盖保留字段 `appId`、`subjectId`、`tenantId`、`role`、`permissions`。

下一步：[模型与适配器](./模型与适配器.md) · [文档与 GraphQL 扩展](./文档与GraphQL扩展.md)。
