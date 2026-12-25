---
outline: [2, 4]
---

# Halo

Halo 是开源的内容管理系统，可用于搭建个人博客、知识库和站点。本教程使用 Docker Compose 部署 Halo 2 与 PostgreSQL 数据库。

## 部署前说明

### 基本信息

- 官方网站：https://www.halo.run/
- 项目地址：https://github.com/halo-dev/halo
- Halo 镜像：`halohub/halo:2.28.0`
- 数据库镜像：`postgres:19`
- Web 端口：`8090`
- 后台管理路径：`/console`
- 初始化路径：`/system/setup`

访问地址示例：`http://192.168.1.20:8090/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- Halo 使用外部 PostgreSQL 数据库保存内容，需要同时持久化 Halo 数据目录与数据库目录；
- 数据目录与数据库目录需要提前创建，首次启动后不要随意修改数据库密码或删除数据库目录。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/halo/halo2 /opt/docker/halo/db
```

- `/opt/docker/halo/halo2`：保存 Halo 配置、附件、主题和插件；
- `/opt/docker/halo/db`：保存 PostgreSQL 数据库文件。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/halo/docker-compose.yml`，内容如下：

```yaml
services:
  halo:
    image: halohub/halo:2.28.0
    container_name: halo
    restart: on-failure:3
    stop_grace_period: 120s
    depends_on:
      halodb:
        condition: service_healthy
    networks:
      - halo_network
    volumes:
      - /opt/docker/halo/halo2:/root/.halo2           # ☆ 按需：Halo 数据目录
    ports:
      - "8090:8090"                                   # ☆ 按需：Web 访问端口
    environment:
      - JVM_OPTS=-Xmx256m -Xms256m                    # ☆ 按需：JVM 内存参数
    command:
      - --spring.r2dbc.url=r2dbc:pool:postgresql://halodb/halo
      - --spring.r2dbc.username=halo
      - --spring.r2dbc.password=HaloDb_ChangeMe_2026  # ★ 需修改：数据库密码，与下方保持一致
      - --spring.sql.init.platform=postgresql
      - --halo.external-url=http://192.168.1.20:8090/ # ★ 需修改：改为实际访问地址
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8090/actuator/health/readiness"]
      interval: 30s
      timeout: 5s
      retries: 5
      start_period: 30s

  halodb:
    image: postgres:19
    container_name: halo-db
    restart: on-failure:3
    networks:
      - halo_network
    volumes:
      - /opt/docker/halo/db:/var/lib/postgresql      # ☆ 按需：数据库数据目录
    healthcheck:
      test: ["CMD", "pg_isready"]
      interval: 10s
      timeout: 5s
      retries: 5
    environment:
      - POSTGRES_USER=halo
      - POSTGRES_PASSWORD=HaloDb_ChangeMe_2026       # ★ 需修改：与 Halo 配置中的密码保持一致
      - POSTGRES_DB=halo
      - PGUSER=halo

networks:
  halo_network:
```

端口与目录说明：

- `8090:8090`：Halo 前台页面与 `/console` 管理后台端口；
- `/opt/docker/halo/halo2:/root/.halo2`：保存 Halo 配置、附件、主题和插件；
- `/opt/docker/halo/db:/var/lib/postgresql`：PostgreSQL 数据目录，PostgreSQL 18 及以上版本的挂载点为 `/var/lib/postgresql`，不要改为 `/var/lib/postgresql/data`；
- `--halo.external-url`：站点对外访问地址，必须改为实际使用的协议、IP 或域名及端口；
- 数据库密码在 Halo 的 `--spring.r2dbc.password` 与 PostgreSQL 的 `POSTGRES_PASSWORD` 中各出现一次，必须保持一致。

#### 1.3 启动服务

```bash
docker compose -f /opt/docker/halo/docker-compose.yml up -d
```

首次启动需要等待数据库初始化与 Halo 启动，可查看日志确认进度：

```bash
docker compose -f /opt/docker/halo/docker-compose.yml logs -f halo
```

### 2. 初始化与使用

#### 2.1 初始化站点

1. 浏览器访问 `http://192.168.1.20:8090/system/setup`，首次启动会进入 Halo 初始化页面（未初始化前直接访问 `/` 会返回未找到主题的提示，访问 `/console` 会跳转到登录页）；
2. 在初始化页面确认语言与外部访问地址，设置站点标题、管理员用户名、管理员邮箱和强密码，点击初始化；
3. 初始化完成后自动进入 `/console` 管理后台，可配置站点信息、主题、插件与文章；
4. 站点初始化完成后，前台访问 `http://192.168.1.20:8090/` 查看站点页面。

如果初始化中途被中断，再次访问 `/system/setup` 会回到初始化页面，并按已完成的步骤继续，无需清空数据目录。

#### 2.2 内容管理

- **文章与页面**：在控制台「文章」「页面」中创建和编辑内容；
- **附件**：上传的图片与附件保存在 `/opt/docker/halo/halo2` 对应目录中；
- **主题与插件**：在控制台「主题」「插件」中安装和管理，安装后的文件同样保存在持久化目录中。

### 3. 备份、更新与维护

备份时同时备份 `/opt/docker/halo/halo2` 与 `/opt/docker/halo/db`，并先停止数据库或使用数据库导出工具生成一致性备份。更新前完整备份两个目录，再执行：

```bash
docker compose -f /opt/docker/halo/docker-compose.yml pull
docker compose -f /opt/docker/halo/docker-compose.yml up -d
```

PostgreSQL 主版本升级时不能直接修改镜像版本，需先备份并通过 `pg_dump` / `pg_restore` 或 `pg_upgrade` 迁移数据。

## 相关链接

- 官方网站：https://www.halo.run/
- 官方文档：https://docs.halo.run/
- GitHub 仓库：https://github.com/halo-dev/halo
