---
outline: [2, 4]
---

# Immich

Immich 是开源的相册与照片管理平台，支持照片和视频自动备份、浏览、相册管理、人脸识别与智能搜索。本教程使用 Docker Compose 部署 Immich 官方完整服务栈（Server、Machine Learning、PostgreSQL 与 Redis/Valkey）。

## 部署前说明

### 基本信息

- 官方网站：https://immich.app/
- 项目地址：https://github.com/immich-app/immich
- 官方文档：https://docs.immich.app/
- 镜像：
  - `ghcr.io/immich-app/immich-server:v4`
  - `ghcr.io/immich-app/immich-machine-learning:v4`
  - `ghcr.io/immich-app/postgres:19-vectorchord1.5.0`
  - `valkey/valkey:9`
- Web 端口：`2283`
- 照片存储目录：`/opt/docker/immich/library`
- 数据库目录：`/opt/docker/immich/postgres`

访问地址示例：`http://192.168.1.20:2283/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose，宿主机至少具备约 4 GB 可用内存（Machine Learning 与数据库运行时占用较高）；
- 需要准备照片存储目录与 PostgreSQL 数据目录，数据库目录必须位于本地磁盘，不要放在网络共享（NFS/SMB）上；
- 需要使用 Docker Compose v2（`docker compose` 命令），请勿使用已停止维护的 `docker-compose`。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/immich/library /opt/docker/immich/postgres /opt/docker/immich/cache
```

- `/opt/docker/immich/library`：保存上传的照片与视频；
- `/opt/docker/immich/postgres`：保存 PostgreSQL 数据库；
- `/opt/docker/immich/cache`：保存服务缓存，需使用较快磁盘。

#### 1.2 编写 `.env` 文件

创建 `/opt/docker/immich/.env`，内容如下：

```dotenv
# ☆ 按需：照片与视频存储目录
UPLOAD_LOCATION=/opt/docker/immich/library
# ☆ 按需：数据库数据目录，必须为本地磁盘
DB_DATA_LOCATION=/opt/docker/immich/postgres
# 镜像版本，保持与教程一致
IMMICH_VERSION=v4
# ★ 需修改：数据库密码，仅使用字母与数字
DB_PASSWORD=ImmichDbChangeMe2026
DB_USERNAME=postgres
DB_DATABASE_NAME=immich
# ☆ 按需：时区
TZ=Asia/Shanghai
```

`DB_PASSWORD` 仅支持字母与数字，不要包含特殊字符和空格；修改后无需在其他文件中再次修改。

#### 1.3 编写 Docker Compose 配置

创建 `/opt/docker/immich/docker-compose.yml`，内容如下：

```yaml
name: immich

services:
  immich-server:
    container_name: immich_server
    image: ghcr.io/immich-app/immich-server:${IMMICH_VERSION:-release}
    volumes:
      - ${UPLOAD_LOCATION}:/data
      - /opt/docker/immich/cache:/cache              # ☆ 按需：缓存目录
      - /etc/localtime:/etc/localtime:ro
    env_file:
      - .env
    ports:
      - "2283:2283"                                  # ☆ 按需：Web 访问端口
    depends_on:
      - redis
      - database
    restart: always
    healthcheck:
      disable: false

  immich-machine-learning:
    container_name: immich_machine_learning
    image: ghcr.io/immich-app/immich-machine-learning:${IMMICH_VERSION:-release}
    volumes:
      - model-cache:/cache
    env_file:
      - .env
    restart: always
    healthcheck:
      disable: false

  redis:
    container_name: immich_redis
    image: docker.io/valkey/valkey:9
    healthcheck:
      test: redis-cli ping | grep -q PONG || exit 1
    restart: always

  database:
    container_name: immich_postgres
    image: ghcr.io/immich-app/postgres:19-vectorchord1.5.0
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_USER: ${DB_USERNAME}
      POSTGRES_DB: ${DB_DATABASE_NAME}
      POSTGRES_INITDB_ARGS: '--data-checksums'
    volumes:
      - ${DB_DATA_LOCATION}:/var/lib/postgresql
    shm_size: 128mb
    restart: always
    healthcheck:
      disable: false

volumes:
  model-cache:
```

端口与目录说明：

- `2283:2283`：Immich Web 界面与 API 端口；
- `UPLOAD_LOCATION`：照片与视频存储目录，对应容器内 `/data`；
- `DB_DATA_LOCATION`：PostgreSQL 数据目录，对应容器内 `/var/lib/postgresql`；
- `model-cache`：Machine Learning 模型缓存数据卷，删除容器不会丢失模型缓存；
- `redis` 与 `database` 均未映射宿主机端口，仅在 Compose 内部网络可达。

::: details 扩展说明：硬件加速与数据库存储类型（点击展开）

- **Machine Learning 硬件加速**：官方提供 `armnn`、`cuda`、`rocm`、`openvino`、`rknn` 等硬件加速镜像标签，例如使用 Intel 核显可选用 `ghcr.io/immich-app/immich-machine-learning:${IMMICH_VERSION:-release}-openvino`，并需按官方文档挂载对应设备与配置。
- **视频转码硬件加速**：可在 Compose 中扩展官方 `hwaccel.transcoding.yml` 文件，启用 Intel QuickSync、NVIDIA NVENC/VAAPI 等硬件转码，具体配置参见官方文档。
- **数据库位于机械硬盘**：官方 Compose 默认对数据库做 SSD 优化，如数据库必须存放在机械硬盘，可在 `database` 环境变量中添加 `DB_STORAGE_TYPE: 'HDD'`。

:::

#### 1.4 启动服务

在 `/opt/docker/immich` 目录执行：

```bash
docker compose up -d
```

首次启动需要拉取镜像、初始化数据库并下载机器学习模型，耗时较长。查看全部服务状态与日志：

```bash
docker compose ps
docker compose logs -f immich-server
```

### 2. 初始化与使用

#### 2.1 创建管理员账号

1. 浏览器访问 `http://192.168.1.20:2283/`，首次访问会进入 Immich 欢迎页面；
2. 点击「Getting Started」注册首个账号，填写邮箱、名称与强密码；首个注册的账号自动成为管理员；
3. 注册完成后按向导完成主题、语言、服务器隐私与存储模板等初始选项，随后进入 Immich Web 界面；如需从已有 Immich 备份恢复，可在欢迎页面选择「Restore From Backup」。

#### 2.2 上传与备份照片

- 在「Upload」中上传照片和视频，或在移动端安装 Immich App 并配置服务器地址 `http://192.168.1.20:2283/` 进行自动备份；
- 在「Albums」中创建相册，在「Explore」中按时间、地点或人物浏览照片；
- 在「Administration → Jobs」中查看缩略图、人脸识别、OCR 与智能搜索等后台任务执行情况。

### 3. 备份、更新与维护

更新前必须完整备份 `.env`、照片目录与数据库（可使用 `docker compose exec database pg_dumpall --clean --if-exists --username=postgres > /opt/docker/immich/backup.sql`），并记录当前镜像版本。更新步骤：

```bash
cd /opt/docker/immich
docker compose pull
docker compose up -d
```

查看日志与停止服务：

```bash
docker compose logs -f immich-server
docker compose down
```

## 相关链接

- 官方网站：https://immich.app/
- 官方文档：https://docs.immich.app/
- GitHub 仓库：https://github.com/immich-app/immich
