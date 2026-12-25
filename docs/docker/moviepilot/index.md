---
outline: [2, 4]
---

# MoviePilot

MoviePilot 是影视自动化管理工具，可进行订阅追剧、媒体库整理、下载器联动和消息通知。本教程使用 Docker Compose 部署 MoviePilot V3。

## 部署前说明

### 基本信息

- 项目地址：https://github.com/jxxghp/MoviePilot
- 官方 Wiki：https://wiki.movie-pilot.org/
- 镜像：`jxxghp/moviepilot-v3:latest`
- Web 管理端口：`3000`
- API 端口：`3001`
- 媒体根目录：`/srv/media`
- 配置目录：`/opt/docker/moviepilot-v3/config`
- 浏览器内核缓存目录：`/opt/docker/moviepilot-v3/core`

访问地址示例：`http://192.168.1.20:3000/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 准备媒体与下载根目录（例如 `/srv/media`），媒体库与下载器目录建议放在同一根目录下以便使用硬链接；
- 容器以 `PUID`/`PGID` 指定的用户身份运行，媒体目录、配置目录与浏览器内核目录需要提前设置属主；
- 首次启动会下载约 200 MB 的 CloakBrowser 浏览器内核，下载完成后才会启动 Web 服务；网络无法访问下载源时会等待超时后继续启动，但依赖浏览器仿真的功能不可用；网络受限时可在 Compose 中配置代理环境变量。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /srv/media /opt/docker/moviepilot-v3/config /opt/docker/moviepilot-v3/core
chown -R 1000:1000 /opt/docker/moviepilot-v3
```

- `/srv/media`：媒体文件与下载文件的根目录，按实际存储位置修改；
- `/opt/docker/moviepilot-v3/config`：保存配置、数据库与日志；
- `/opt/docker/moviepilot-v3/core`：保存浏览器内核缓存，避免容器重建后重复下载。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/moviepilot-v3/docker-compose.yml`，内容如下：

```yaml
services:
  moviepilot:
    image: jxxghp/moviepilot-v3:latest
    container_name: moviepilot-v3
    hostname: moviepilot-v3
    restart: always
    stop_grace_period: 120s
    ports:
      - "3000:3000"                                  # ☆ 按需：Web 管理端口
      - "3001:3001"                                  # ☆ 按需：API 端口
    volumes:
      - /srv/media:/media                            # ★ 需修改：改为实际媒体与下载根目录
      - /opt/docker/moviepilot-v3/config:/config
      - /opt/docker/moviepilot-v3/core:/moviepilot/.cloakbrowser
    environment:
      - NGINX_PORT=3000                              # 容器内 Web 端口，不要修改
      - PORT=3001                                    # API 端口，应按需与下方端口映射保持一致
      - PUID=1000                                    # ☆ 按需：与宿主机目录属主一致
      - PGID=1000                                    # ☆ 按需：与宿主机目录属组一致
      - UMASK=022                                    # ☆ 按需：新建文件权限掩码
      - TZ=Asia/Shanghai                             # ☆ 按需：时区
      # - HTTPS_PROXY=http://192.168.1.10:7890       # ☆ 按需：下载浏览器内核与访问外网受限时配置代理
      # - NO_PROXY=localhost,127.0.0.1,192.168.0.0/16,172.16.0.0/12,10.0.0.0/8  # ☆ 按需：本地与内网地址不走代理
```

端口与目录说明：

- `3000:3000`：MoviePilot Web 管理界面，容器内端口由 `NGINX_PORT` 指定，不要修改；
- `3001:3001`：MoviePilot API 端口，与 `PORT` 保持一致；
- `/media`：媒体与下载根目录，下载器与媒体库应映射到该目录下的子目录；
- `/config`：保存配置、数据库与日志；
- `/moviepilot/.cloakbrowser`：浏览器内核缓存目录。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/moviepilot-v3/docker-compose.yml up -d
```

首次启动会先下载并校验 CloakBrowser 浏览器内核（约 200 MB），下载完成后才会初始化配置与数据库并启动 Web 与 API 服务，耗时取决于网络状况；可查看日志确认启动状态：

```bash
docker compose -f /opt/docker/moviepilot-v3/docker-compose.yml logs -f moviepilot
```

日志出现 `CloakBrowser 浏览器内核已就绪`、`Application startup complete` 与 `Uvicorn running on http://0.0.0.0:3001` 表示启动完成。浏览器内核下载失败时日志会提示 `CloakBrowser 浏览器内核安装失败，首次使用时将重试`，Web 服务仍会继续启动；如需使用站点模拟登录等浏览器功能，应配置可用代理或网络后重启容器重新下载。

### 2. 初始化与使用

#### 2.1 完成初始化

1. 浏览器访问 `http://192.168.1.20:3000/`，首次访问进入初始化页面；
2. 按页面提示设置管理员用户名、强密码和 API Key；
3. 完成初始化后登录管理界面，按需配置媒体库、下载器、站点索引与通知渠道。

#### 2.2 联动下载器与媒体库

- 在「设定 → 下载器」中添加 qBittorrent 或 Transmission 等下载器，使用容器网络内可达的服务地址；
- 下载目录与媒体库目录应位于同一个 `/media` 挂载根目录下，例如 `/media/downloads` 与 `/media/media`，以便硬链接整理；
- 在「设定 → 媒体库」中配置媒体库路径、分类规则与刮削来源，并配置消息通知与定时任务。

### 3. 更新与维护

更新前备份 `/opt/docker/moviepilot-v3/config`，再执行：

```bash
docker compose -f /opt/docker/moviepilot-v3/docker-compose.yml pull
docker compose -f /opt/docker/moviepilot-v3/docker-compose.yml up -d
```

## 相关链接

- GitHub 仓库：https://github.com/jxxghp/MoviePilot
- 官方 Wiki：https://wiki.movie-pilot.org/
- 安装指引：https://wiki.movie-pilot.org/zh/install
