---
outline: [2, 4]
---

# Transmission

Transmission 是轻量级的 BitTorrent 下载客户端，本教程使用 LinuxServer 提供的 Docker 镜像部署 Transmission 并启用 Web 管理界面。

## 部署前说明

### 基本信息

- 官方网站：https://transmissionbt.com/
- 项目地址：https://github.com/transmission/transmission
- 镜像：`lscr.io/linuxserver/transmission:latest`
- Web 端口：`9091`
- BT 连接端口：`51413`（TCP 与 UDP）
- 配置目录：`/opt/docker/transmission/config`
- 下载目录：`/opt/docker/transmission/downloads`
- 下载完成目录：`/opt/docker/transmission/downloads/complete`
- 未完成目录：`/opt/docker/transmission/downloads/incomplete`
- 监视目录：`/opt/docker/transmission/watch`

访问地址示例：`http://192.168.1.20:9091/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 容器以 `PUID`/`PGID` 指定的用户身份运行，配置目录和下载目录需要提前设置属主；
- 必须设置 `USER` 与 `PASS` 环境变量以启用 Web 登录认证，否则任何能访问端口的人都可以操作下载器。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/transmission/config \
  /opt/docker/transmission/downloads/complete \
  /opt/docker/transmission/downloads/incomplete \
  /opt/docker/transmission/watch
chown -R 1000:1000 /opt/docker/transmission
```

- `/opt/docker/transmission/config`：保存 Transmission 配置与种子状态；
- `/opt/docker/transmission/downloads`：下载文件保存目录，其中 `complete` 保存已完成文件，`incomplete` 保存未完成文件；
- `/opt/docker/transmission/watch`：监视目录，放入 `.torrent` 文件后自动添加下载任务。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/transmission/docker-compose.yml`，内容如下：

```yaml
services:
  transmission:
    image: lscr.io/linuxserver/transmission:latest
    container_name: transmission
    restart: unless-stopped
    environment:
      - PUID=1000                                    # ☆ 按需：与宿主机目录属主一致
      - PGID=1000                                    # ☆ 按需：与宿主机目录属组一致
      - TZ=Asia/Shanghai                             # ☆ 按需：时区
      - USER=admin                                   # ★ 需修改：Web 登录用户名
      - PASS=Tr4nSm1ss10n_ChangeMe                   # ★ 需修改：Web 登录强密码
    volumes:
      - /opt/docker/transmission/config:/config
      - /opt/docker/transmission/downloads:/downloads  # ☆ 按需：改为实际下载目录
      - /opt/docker/transmission/watch:/watch          # ☆ 按需：监视目录
    ports:
      - "9091:9091"                                  # ☆ 按需：Web 管理端口
      - "51413:51413"                                # ☆ 按需：BT 连接端口 TCP
      - "51413:51413/udp"                            # ☆ 按需：BT 连接端口 UDP
```

端口与目录说明：

- `9091:9091`：Web 管理界面端口；
- `51413:51413` 与 `51413:51413/udp`：BT 连接端口，需同时映射 TCP 与 UDP；
- `/config`：保存 Transmission 配置；
- `/downloads`：下载文件保存目录，镜像默认将已完成文件保存到 `/downloads/complete`，未完成文件保存到 `/downloads/incomplete`；
- `/watch`：监视目录，放入 `.torrent` 文件即可自动添加任务。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/transmission/docker-compose.yml up -d
docker compose -f /opt/docker/transmission/docker-compose.yml ps
```

### 2. 初始化与使用

#### 2.1 登录 Web 界面

浏览器访问 `http://192.168.1.20:9091/`，使用 1.2 节配置的 `USER` 与 `PASS` 登录 Transmission Web 界面。

#### 2.2 添加下载任务

- 点击左上角打开文件按钮或「Add Torrent」添加 `.torrent` 文件或磁力链接；
- 在「Preferences → Downloading」中确认已完成文件保存目录为 `/downloads/complete`、未完成文件保存目录为 `/downloads/incomplete`；
- 将 `.torrent` 文件放入宿主机 `/opt/docker/transmission/watch` 目录，也会自动开始下载。

### 3. 更新与维护

更新前备份 `/opt/docker/transmission/config`，再执行：

```bash
docker compose -f /opt/docker/transmission/docker-compose.yml pull
docker compose -f /opt/docker/transmission/docker-compose.yml up -d
```

## 相关链接

- 官方网站：https://transmissionbt.com/
- LinuxServer 文档：https://docs.linuxserver.io/images/docker-transmission/
- GitHub 仓库：https://github.com/transmission/transmission
