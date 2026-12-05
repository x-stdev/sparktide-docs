---
title: Docker 部署
productVersion: "0.2.0"
updated: "2026-12-04"
---

# Docker 部署

启澜 `0.2.0` 官方提供**开箱即用的单镜像**（已整合平台服务、运维控制台与内置 PostgreSQL 17），同时支持一键切换到企业外部 PostgreSQL 17。

## 1. 选择官方镜像标签（`linux/amd64`）

| 镜像地址 | 内置组件 | 适用场景 |
| --- | --- | --- |
| `ghcr.io/x-stdev/sparktide-platform:0.2.0` | 平台服务 + 控制台 + 内置 PostgreSQL 17 | **默认推荐**：日常对话、业务工具、内联/远程知识库 |
| `ghcr.io/x-stdev/sparktide-platform:0.2.0-parser` | 以上全部 + Java 17 文档解析引擎 | 需要上传解析 PDF / Word / Excel / PPT / 图片知识文件时选用 |

> 稳定版同时提供 `:latest` 与 `:latest-parser` 标签；生产环境建议固定具体版本号 `0.2.0` 或 `0.2.0-parser`。

---

## 2. 方式一：单镜像快速启动（内置 PostgreSQL 17，推荐）

不传 `SPARKTIDE_NODE_DATABASE_URL` 时，容器自动启用内置 PostgreSQL 17（仅通过容器内 Unix socket 本地通信，不暴露 5432 端口，也无需设置数据库密码）。**首次挂载空卷会自动完成数据库初始化和建表**。

### 直接用 `docker run` 启动

::: code-group

```bash [Linux / macOS]
read -s -p "SPARKTIDE_ADMIN_TOKEN: " SPARKTIDE_ADMIN_TOKEN; echo
export SPARKTIDE_ADMIN_TOKEN
export SPARKTIDE_ALLOWED_ORIGINS="https://api.example.com"

docker run -d --name sparktide --restart unless-stopped --stop-timeout 75 \
  -p 127.0.0.1:9296:9296 \
  -v sparktide-pgdata:/var/lib/sparktide/pgdata \
  -e SPARKTIDE_ADMIN_TOKEN \
  -e SPARKTIDE_ALLOWED_ORIGINS \
  ghcr.io/x-stdev/sparktide-platform:0.2.0

unset SPARKTIDE_ADMIN_TOKEN
```

```powershell [Windows PowerShell]
$env:SPARKTIDE_ADMIN_TOKEN = Read-Host 'SPARKTIDE_ADMIN_TOKEN'
$env:SPARKTIDE_ALLOWED_ORIGINS = 'https://api.example.com'

docker run -d --name sparktide --restart unless-stopped --stop-timeout 75 `
  -p 127.0.0.1:9296:9296 `
  -v sparktide-pgdata:/var/lib/sparktide/pgdata `
  -e SPARKTIDE_ADMIN_TOKEN `
  -e SPARKTIDE_ALLOWED_ORIGINS `
  ghcr.io/x-stdev/sparktide-platform:0.2.0

Remove-Item Env:SPARKTIDE_ADMIN_TOKEN
```

:::

### 或使用 Docker Compose 编排

在部署目录新建 `compose.yaml`：

```yaml
name: sparktide

services:
  main:
    image: ghcr.io/x-stdev/sparktide-platform:0.2.0
    # 需要上传解析 PDF / Office 文档时，把上方镜像改为：
    # image: ghcr.io/x-stdev/sparktide-platform:0.2.0-parser
    restart: unless-stopped
    stop_grace_period: 75s
    ports:
      - "127.0.0.1:${SPARKTIDE_NODE_HOST_PORT:-9296}:9296"
    environment:
      # 未设置时使用内置 PostgreSQL 17；传入完整连接串则自动切换外置数据库
      SPARKTIDE_NODE_DATABASE_URL:
      SPARKTIDE_NODE_PORT: "9296"
      SPARKTIDE_NODE_BIND: "0.0.0.0"
      SPARKTIDE_NODE_CONSOLE_ENABLED: "true"
      SPARKTIDE_ADMIN_TOKEN: ${SPARKTIDE_ADMIN_TOKEN:?请设置平台管理员令牌}
      SPARKTIDE_ALLOWED_ORIGINS: ${SPARKTIDE_ALLOWED_ORIGINS:-}
      SPARKTIDE_ALLOW_HTTP: ${SPARKTIDE_ALLOW_HTTP:-false}
    volumes:
      - sparktide-pgdata:/var/lib/sparktide/pgdata
    logging:
      driver: json-file
      options:
        max-size: "50m"
        max-file: "5"

  initialize:
    image: ghcr.io/x-stdev/sparktide-platform:0.2.0
    profiles: ["setup"]
    restart: "no"
    stop_grace_period: 75s
    command: ["node", "dist/apps/server/src/cli/initialize-database.js"]
    environment:
      SPARKTIDE_NODE_DATABASE_URL:
      SPARKTIDE_ALLOW_DATABASE_INITIALIZATION: "true"
    volumes:
      - sparktide-pgdata:/var/lib/sparktide/pgdata

volumes:
  sparktide-pgdata:
```

启动服务并验证就绪：

```bash
export SPARKTIDE_ADMIN_TOKEN="<高强度随机管理令牌>"
docker compose up -d main
curl -fsS http://127.0.0.1:9296/actuator/health/readiness
```

期望返回包含 `"status":"UP"` 的 JSON。此时浏览器访问 `http://127.0.0.1:9296/console/` 即可用管理员令牌登录控制台。

---

## 3. 方式二：连接外部 PostgreSQL 17

如果你已有独立的企业 PostgreSQL 17 数据库，只需显式传入 `SPARKTIDE_NODE_DATABASE_URL`——容器会自动跳过内置 PostgreSQL 且不会写入内置卷。

1. 首次使用外部库时，先执行一次性建表初始化：

```bash
export SPARKTIDE_NODE_DATABASE_URL="postgres://<用户>:<已编码口令>@<主机>:5432/<库名>"
docker run --rm \
  -e SPARKTIDE_NODE_DATABASE_URL \
  -e SPARKTIDE_ALLOW_DATABASE_INITIALIZATION=true \
  ghcr.io/x-stdev/sparktide-platform:0.2.0 \
  node dist/apps/server/src/cli/initialize-database.js
```

2. 初始化成功后启动主服务（外置模式无需挂载内置数据卷）：

```bash
export SPARKTIDE_ADMIN_TOKEN="<高强度随机管理令牌>"
docker run -d --name sparktide --restart unless-stopped --stop-timeout 75 \
  -p 127.0.0.1:9296:9296 \
  -e SPARKTIDE_ADMIN_TOKEN \
  -e SPARKTIDE_NODE_DATABASE_URL \
  -e SPARKTIDE_ALLOWED_ORIGINS="https://api.example.com" \
  ghcr.io/x-stdev/sparktide-platform:0.2.0
```

> 如果 `SPARKTIDE_NODE_DATABASE_URL` 已定义但值为空字符串，容器会按配置错误拒绝启动，防止误写入内置库。

---

## 4. 升级维护与运行安全要点

| 项目 | 说明 |
| --- | --- |
| **已有卷升级表结构** | 已有数据卷再次启动时，普通启动绝不会隐式修改表结构；版本升级需先停主服务（`docker compose stop -t 75 main`），再运行 `docker compose --profile setup run --rm initialize`，确认完成后再 `docker compose up -d main` |
| **停机宽限期** | 建议保留 `75s`（`--stop-timeout 75`），用于覆盖应用请求排空与内置 PostgreSQL 安全停库 |
| **数据卷隔离** | 挂载数据时只挂 `/var/lib/sparktide/pgdata`；不要把旧版独立 `postgres:17` 的根数据目录直接挂给内置模式（入口会保护性拒绝覆写，请继续用外置连接） |
| **权限与端口** | 容器内以最小权限降权运行（内置 PG 为 `postgres` UID `999`，应用服务为 `sparktide` UID `10001`）；宿主机仅映射 `127.0.0.1:9296`，对外统一经反向代理提供 HTTPS |
| **单实例约束** | 同一数据库只允许运行一个 `main` 实例，切勿调大副本数 |

下一步：[网络与认证](./网络与认证.md) · [应用与授权](../控制台操作/应用与授权.md)。
