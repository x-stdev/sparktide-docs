import { access, readFile } from 'node:fs/promises'
import path from 'node:path'

async function readIfExists(filePath) {
  try {
    await access(filePath)
    return await readFile(filePath, 'utf8')
  } catch {
    return null
  }
}

async function probePlatform(url) {
  const base = url.replace(/\/+$/, '')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const res = await fetch(`${base}/`, { method: 'GET', signal: controller.signal })
    clearTimeout(timer)
    return { reachable: true, status: res.status, url: base }
  } catch (err) {
    clearTimeout(timer)
    return { reachable: false, error: err?.name === 'AbortError' ? '连接超时 (3s)' : (err?.message || String(err)), url: base }
  }
}

export async function runDoctor({ dir = '.', platformUrl } = {}) {
  const targetDir = path.resolve(dir)
  const checks = []
  const detected = {
    dir: targetDir,
    backendBuildFiles: [],
    frontendPackageJson: false,
    configFiles: []
  }

  // 1. 扫描后端构建文件
  const backendFiles = ['build.gradle.kts', 'build.gradle', 'pom.xml']
  let combinedBackend = ''
  for (const name of backendFiles) {
    const content = await readIfExists(path.join(targetDir, name))
    if (content !== null) {
      detected.backendBuildFiles.push(name)
      combinedBackend += `\n${content}`
    }
  }

  if (combinedBackend) {
    if (/(?:['"]|<groupId>)dev\.sparktide(?:['":]|<\/groupId>)/.test(combinedBackend)) {
      checks.push({
        level: 'error',
        code: 'WRONG_MAVEN_GROUP_ID',
        message: '检测到错误的 Maven groupId `dev.sparktide`。',
        fix: '启澜 0.2.2 在 Maven Central 的 groupId 为 `fun.stdev.sparktide`（Java 代码包名仍为 `dev.sparktide.sdk.*`）。'
      })
    }

    const hasJava17 = /sdk-spring-boot-starter|sdk-java(?!8)|sdk-kotlin/.test(combinedBackend)
    const hasJava8 = /sdk-spring-boot2-starter|sdk-java8/.test(combinedBackend)
    if (hasJava17 && hasJava8) {
      checks.push({
        level: 'error',
        code: 'MIXED_JAVA8_JAVA17_SDK',
        message: '同时引入了 Java 17 线（sdk-java / sdk-spring-boot-starter / sdk-kotlin）与 Java 8 线（sdk-java8 / sdk-spring-boot2-starter）。',
        fix: '同一个业务进程只能保留一套核心依赖：Spring Boot 3 或 4 / Java 17 用 sdk-spring-boot-starter；Spring Boot 2.6.6 / Java 8 用 sdk-spring-boot2-starter。'
      })
    } else if (hasJava17 || hasJava8) {
      checks.push({
        level: 'ok',
        code: 'BACKEND_SDK_DETECTED',
        message: `检测到后端 SDK 依赖（${hasJava17 ? 'Java 17 / Spring Boot 3 或 4 线' : 'Java 8 / Spring Boot 2 线'}）。`
      })
      const hasAdapter = /sdk-model-(?:openai-compatible|openai|deepseek|ollama|opencode-go)/.test(combinedBackend)
      if (!hasAdapter) {
        checks.push({
          level: 'warn',
          code: 'MISSING_MODEL_ADAPTER',
          message: '未检测到具体模型供应商适配器依赖（如 sdk-model-openai-compatible）。',
          fix: 'Starter 不包含模型适配器，需按实际模型服务补充对应 fun.stdev.sparktide:sdk-model-*:0.2.2 依赖。'
        })
      }
    }

    if (/mavenLocal\s*\(\s*\)/.test(combinedBackend)) {
      checks.push({
        level: 'info',
        code: 'MAVEN_LOCAL_PRESENT',
        message: '构建文件中包含 mavenLocal()；0.2.2 已公开发布至 Maven Central，常规环境只需 mavenCentral()。'
      })
    }
  }

  // 2. 扫描 Spring 配置文件
  const configCandidates = [
    'src/main/resources/application.yml',
    'src/main/resources/application.yaml',
    'src/main/resources/application.properties',
    'application.yml',
    'application.properties'
  ]
  for (const rel of configCandidates) {
    const content = await readIfExists(path.join(targetDir, rel))
    if (content !== null) {
      detected.configFiles.push(rel)
      if (content.includes('18092')) {
        checks.push({
          level: 'warn',
          code: 'LEGACY_PLATFORM_PORT',
          message: `${rel} 中包含旧端口 18092。`,
          fix: '启澜 0.2.2 Docker 单容器默认端口已统一为 9296，请核对 sparktide.platform.base-url。'
        })
      }
    }
  }

  // 3. 扫描前端 package.json
  const pkgRaw = await readIfExists(path.join(targetDir, 'package.json'))
  if (pkgRaw !== null) {
    detected.frontendPackageJson = true
    try {
      const pkg = JSON.parse(pkgRaw)
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }
      const sparkDeps = Object.entries(allDeps).filter(([name]) => name.startsWith('@sparktide/'))
      if (sparkDeps.length) {
        const versions = new Set(sparkDeps.map(([, v]) => String(v).replace(/^[\^~]/, '')))
        if (versions.size > 1) {
          checks.push({
            level: 'warn',
            code: 'FRONTEND_VERSION_MISMATCH',
            message: `检测到多个不同版本的 @sparktide/* 包：${sparkDeps.map(([k, v]) => `${k}@${v}`).join(', ')}`,
            fix: '建议将所有 @sparktide/* 包对齐到同一版本（如 0.2.2）。'
          })
        } else {
          checks.push({
            level: 'ok',
            code: 'FRONTEND_SDK_DETECTED',
            message: `检测到前端 SDK 包：${sparkDeps.map(([k, v]) => `${k}@${v}`).join(', ')}`
          })
        }
      }
    } catch {
      checks.push({ level: 'warn', code: 'INVALID_PACKAGE_JSON', message: 'package.json 解析失败。' })
    }
  }

  // 4. 可选探测平台连通性
  if (platformUrl) {
    const probe = await probePlatform(platformUrl)
    if (probe.reachable) {
      checks.push({
        level: 'ok',
        code: 'PLATFORM_REACHABLE',
        message: `启澜平台地址 ${probe.url} 可达（HTTP ${probe.status}）。`
      })
    } else {
      checks.push({
        level: 'error',
        code: 'PLATFORM_UNREACHABLE',
        message: `启澜平台地址 ${probe.url} 不可达：${probe.error}`,
        fix: '请确认 Docker 容器已启动且端口映射为 9296（如 docker run -p 9296:9296 ghcr.io/x-stdev/sparktide-platform:0.2.2）。'
      })
    }
  }

  if (!checks.length) {
    checks.push({
      level: 'info',
      code: 'NO_SPARKTIDE_PROJECT_FILES',
      message: `在 ${targetDir} 未检测到启澜后端或前端接入配置。`,
      fix: '可使用 `sparktide-docs search 后端接入` 或 `sparktide-docs search 前端接入` 查看接入步骤。'
    })
  }

  const summary = {
    errors: checks.filter(c => c.level === 'error').length,
    warnings: checks.filter(c => c.level === 'warn').length,
    ok: checks.filter(c => c.level === 'ok').length
  }

  return { detected, summary, checks }
}

export function formatDoctorReport(report) {
  const icon = { ok: '[OK]', info: '[INFO]', warn: '[WARN]', error: '[ERROR]' }
  const lines = [
    `SparkTide 项目接入诊断 — ${report.detected.dir}`,
    `摘要：${report.summary.ok} 通过，${report.summary.warnings} 警告，${report.summary.errors} 错误`,
    ''
  ]
  for (const item of report.checks) {
    lines.push(`${icon[item.level] || '[INFO]'} [${item.code}] ${item.message}`)
    if (item.fix) lines.push(`       建议：${item.fix}`)
  }
  return lines.join('\n')
}
