---
name: sparktide-models
description: 为启澜 SparkTide 0.2.5 配置模型供应商、模型声明与 HTTP 传输，编写 Java/Kotlin 的 OpenAI 兼容、OpenAI、DeepSeek、Ollama 或 OpenCode Go 适配代码。
metadata:
  product: SparkTide
  product-version: "0.2.5"
  status: released
---

# 启澜模型配置

本 Skill 只针对 **启澜 SDK 0.2.5 实际暴露的配置**。不要把模型厂商最新 API 的全部参数套到启澜注解上，也不要把 Chat Completions 适配器说成 Responses 适配器。

## 按任务读取

- 全部厂商适配器选型、`@AiProvider` / `@AiModel` / `@Agent` 全字段、Java/Kotlin 实战代码及 HTTP 超时并发调优：[模型与适配器](references/模型与适配器.md)。

这些是包内版本快照，可以离线读取。没有具体参数时，先检查用户已安装制品的公开类型，不能根据名称编造字段。

## 配置规则

1. 确认服务类型、实际可用模型标识、身份凭据来源与网络地址。凭据值不需要用户粘贴到聊天；使用宿主配置或环境变量引用。
2. `baseUrl` 是协议根，`endpoint` 是完整请求地址，二者互斥。`apiKey`、`apiKeyEnv` 和程序化密钥来源只保留一种。完整参数表要列出全部字段；可运行主示例只组合兼容字段，替代方式单独示例。
3. 模型类的 `provider` 指向自定义 Provider，避免 Java 静态嵌套类仍关联默认提供方。`@AiModel.model` 不解析配置占位符；应填用户账号真实存在的标识。
4. `Support.UNKNOWN` 不等于支持。模型能力、上下文窗口和计费单价须由用户配置及验证证据确定，不按模型名字猜。演示值必须明确标注，不能冒充厂商规格。
5. Provider 的组织、项目头和密钥属于连接配置，不能混进模型正文或智能体提示词。HTTP 传输参数不等同于运行预算；字段默认值按所选 SDK 类型解释。
6. 写完整 imports、构造/覆写签名和参数注释。用户用 Java 就交付 Java，用 Kotlin 就交付 Kotlin；制作公共教程时保持二者对照。Kotlin 中宿主 `${...}` 引用要写成 `\${...}`。

先使用配套制品编译，检查互斥字段和占位符行为。只有在用户授权实际调用且有测试环境时才做模型探测，说明可能产生模型费用。网络超时或结果未知不代表没有发生调用，不擅自重试产生新费用。

## 推断展示

先核对实际路由和流式字段。参考[推断状态与公开摘要](references/推断状态与公开摘要.md)。额外文本发布由业务后台决定，启用前核对会话留存和读取权限。
