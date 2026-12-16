---
title: 文档与 GraphQL 扩展
productVersion: "0.2.4-rc.1"
updated: "2026-12-16"
---

# 文档与 GraphQL 扩展

本页介绍后端 SDK 提供的两类可选业务扩展模块：**PDF 报告生成**（`sdk-document-pdf` / `sdk-document-spi`）与**只读 GraphQL 查询工具**（`sdk-query-graphql`）。

---

## 1. 业务工具生成 PDF 报告（`sdk-document-pdf`）

当你的业务场景需要让 AI 把查询分析结果直接导出成 PDF 文件并保存到**你自己的业务存储（对象存储 / 文件服务）**时，引入 `fun.stdev.sparktide:sdk-document-pdf:0.2.4-rc.1`（字节码目标 Java 8，兼容 Java 17 与 Java 8 核心）。

### 1.1 添加依赖

::: code-group

```kotlin [Gradle Kotlin DSL]
dependencies {
    implementation("fun.stdev.sparktide:sdk-document-pdf:0.2.4-rc.1")
}
```

```xml [Maven]
<dependency>
  <groupId>fun.stdev.sparktide</groupId>
  <artifactId>sdk-document-pdf</artifactId>
  <version>0.2.4-rc.1</version>
</dependency>
```

:::

### 1.2 核心组件与规格限制

| 组件 / 限制项 | 说明 |
| --- | --- |
| `PdfDocumentRenderer` | 内置 PDF 渲染器（基于 PDFBox + JFreeChart）；**构造时必须传入包含中文字形的 TrueType 字体字节**，SDK 不随包附带字体 |
| `DocumentStorage` | 由业务实现的存储接口，负责保存生成的 PDF 字节并返回业务 `downloadUrl` / `previewUrl`（元数据走 `storage = "business"`） |
| `DocumentImageResolver` | 可选；报告需插入业务图片时实现，用于按当前权限读取 PNG/JPEG 字节（SDK 不主动抓取任意外部 URL） |
| `DocumentGenerator.generate(report, owner)` | 串联渲染与存储；`DocumentOwner` 直接从 `ToolContext` 构造 |
| **内置安全上限** | 全文最多 `50,000` 字、最多 `150` 页、单文件不超过 `8 MiB`、单张图片不超过 `4 MiB`；每节最多 `6` 个图表（支持 `PIE`、`DONUT`、`BAR`、`HORIZONTAL_BAR`、`LINE`） |
| **自定义渲染器** | 若不使用内置 PDF 渲染器，只依赖核心传递的 `sdk-document-spi` 实现 `DocumentRenderer` 接口即可 |

> 当前仅支持导出 PDF，不支持直接生成 Word、Excel 或 PPT。

### 1.3 实战代码：把 PDF 导出封装为 AI 工具

::: code-group

```java [Java]
@Component
public class ReportTools {
    private final DocumentGenerator generator;

    public ReportTools(DocumentStorage storage,
                       @Value("${app.report.font-path}") Path fontPath) throws IOException {
        this.generator = new DocumentGenerator(
            new PdfDocumentRenderer(Files.readAllBytes(fontPath)),
            storage
        );
    }

    @Tool(
        name = "reports.pdf",
        effect = AgentTool.Effect.WRITE,
        permissions = {"report:create"},
        description = "仅当用户明确要求生成 PDF 报告时调用"
    )
    public DocumentResult createPdf(DocumentReport report, ToolContext context) {
        return generator.generate(report, new DocumentOwner(
            context.appId(), context.userId(), context.tenantId(),
            context.runId(), context.callId()
        ));
    }
}
```

```kotlin [Kotlin]
@Component
class ReportTools(
    storage: DocumentStorage,
    @Value("\${app.report.font-path}") fontPath: Path
) {
    private val generator = DocumentGenerator(
        PdfDocumentRenderer(Files.readAllBytes(fontPath)),
        storage
    )

    @Tool(
        name = "reports.pdf",
        effect = AgentTool.Effect.WRITE,
        permissions = ["report:create"],
        description = "仅当用户明确要求生成 PDF 报告时调用"
    )
    fun createPdf(report: DocumentReport, context: ToolContext): DocumentResult =
        generator.generate(report, DocumentOwner(
            context.appId(), context.userId(), context.tenantId(),
            context.runId(), context.callId()
        ))
}
```

:::

> 前端如何预览和下载业务自有存储生成的 PDF 文件，见 [自定义界面](../../开发接入/自定义界面.md)。

---

## 2. 只读 GraphQL 查询工具（`sdk-query-graphql`）

如果你的 Java 17 后端已有 GraphQL 查询层，想让 AI 直接按只读 Schema 灵活组合查数（同时 100% 沿用当前线程的登录态与 Service 数据权限），引入 `fun.stdev.sparktide:sdk-query-graphql:0.2.4-rc.1`（基于 GraphQL Java `26.0`，**仅支持 Java 17**，不可与 `sdk-java8` 混用）。

### 2.1 添加依赖

::: code-group

```kotlin [Gradle Kotlin DSL]
dependencies {
    implementation("fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1")
    implementation("fun.stdev.sparktide:sdk-query-graphql:0.2.4-rc.1")
}
```

```xml [Maven]
<dependency>
  <groupId>fun.stdev.sparktide</groupId>
  <artifactId>sdk-query-graphql</artifactId>
  <version>0.2.4-rc.1</version>
</dependency>
```

:::

### 2.2 安全边界与防失控机制

- **严格只读**：传入的 `GraphQLSchema` 不能包含 `mutation` 或 `subscription`。
- **同步执行保权**：resolver 在调用方当前线程同步执行，确保 Spring Security / Shiro 认证上下文不丢失；可用 `ReadOnlyGraphql.requireSynchronous(...)` 防止误返回异步 `CompletionStage`。
- **深度与复杂度封顶**：查询深度上限 `8`、复杂度上限 `2000`、查询文本最长 `16,000` 字符，超限直接拒绝，绝不静默截断。
- **截止时间透传**：`execute(input, context.deadline())` 直接绑定本次工具调用的绝对截止时间。
- **错误脱敏**：语法错误返回 `QUERY_INVALID`，数据查询异常返回 `DATA_UNAVAILABLE`（不泄露 SQL 或堆栈）；结果 `partial == true` 表示部分字段失败，不能当作完整结论。

### 2.3 实战代码

::: code-group

```java [Java]
@Component
public class GraphqlQueryTool {
    private final ReadOnlyGraphql graphql;

    public GraphqlQueryTool(GraphQLSchema readOnlySchema) {
        this.graphql = new ReadOnlyGraphql(readOnlySchema);
    }

    @Tool(name = "business-query", description = "按当前登录用户权限执行只读业务数据查询")
    public GraphqlQueryResult query(GraphqlQuery input, ToolContext context) {
        return graphql.execute(input, context.deadline());
    }
}
```

```kotlin [Kotlin]
@Component
class GraphqlQueryTool(readOnlySchema: GraphQLSchema) {
    private val graphql = ReadOnlyGraphql(readOnlySchema)

    @Tool(name = "business-query", description = "按当前登录用户权限执行只读业务数据查询")
    fun query(input: GraphqlQuery, context: ToolContext): GraphqlQueryResult =
        graphql.execute(input, context.deadline())
}
```

:::

返回参考总览：[后端 SDK](../后端SDK.md)。
