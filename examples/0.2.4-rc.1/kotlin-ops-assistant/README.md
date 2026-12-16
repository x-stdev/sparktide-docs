# Kotlin 业务助手

与 `java-ops-assistant` 等价的类型化声明，使用 Kotlin 类、`data class` 和挂起工具。另外演示三件 Kotlin 扩展里的事情：挂起权限判定、可信上下文，以及 `PlatformClient.chatAs`。

依赖（均已发布至 Maven Central）：

- `fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1`
- `fun.stdev.sparktide:sdk-kotlin:0.2.4-rc.1`
- `fun.stdev.sparktide:sdk-model-openai-compatible:0.2.4-rc.1`

直接在本目录执行 `gradle compileKotlin` 即可编译。

`chatAs` 使用的演示账号对照来自环境变量 `OPS_USER_CREDENTIALS`（格式 `用户=凭据`，多项用逗号分隔），配置中不放真实凭据。实际业务系统请接入真实的登录认证。
