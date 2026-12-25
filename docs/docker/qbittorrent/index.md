---
outline: [2, 4]
---

# qBittorrent

qBittorrent 是开源的 BitTorrent 下载客户端，本教程使用 LinuxServer 提供的 Docker 镜像部署 qBittorrent 并启用 Web 管理界面。

## 部署前说明

### 基本信息

- 官方网站：https://www.qbittorrent.org/
- 项目地址：https://github.com/qbittorrent/qBittorrent
- 镜像：`lscr.io/linuxserver/qbittorrent:latest`
- Web 端口：`8080`
- BT 连接端口：`6881`（TCP 与 UDP）
- 配置目录：`/opt/docker/qbittorrent/config`
- 下载目录：`/opt/docker/qbittorrent/downloads`

访问地址示例：`http://192.168.1.20:8080/`

### 配置符号约定

- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 容器以 `PUID`/`PGID` 指定的用户身份运行，配置目录和下载目录需要提前设置属主；
- 首次登录的用户名为 `admin`，临时密码在容器日志中输出；临时密码在每次重启且未修改密码时会重新生成，登录后必须立即修改。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/qbittorrent/config /opt/docker/qbittorrent/downloads
chown -R 1000:1000 /opt/docker/qbittorrent
```

- `/opt/docker/qbittorrent/config`：保存 qBittorrent 配置、种子状态与日志；
- `/opt/docker/qbittorrent/downloads`：下载文件保存目录，可改为实际下载目录。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/qbittorrent/docker-compose.yml`，内容如下：

```yaml
services:
  qbittorrent:
    image: lscr.io/linuxserver/qbittorrent:latest
    container_name: qbittorrent
    restart: unless-stopped
    environment:
      - PUID=1000                                    # ☆ 按需：与宿主机目录属主一致
      - PGID=1000                                    # ☆ 按需：与宿主机目录属组一致
      - TZ=Asia/Shanghai                             # ☆ 按需：时区
      - WEBUI_PORT=8080                              # ☆ 按需：修改 Web 端口时同步修改
      - TORRENTING_PORT=6881                         # ☆ 按需：修改 BT 端口时同步修改
    volumes:
      - /opt/docker/qbittorrent/config:/config
      - /opt/docker/qbittorrent/downloads:/downloads  # ☆ 按需：改为实际下载目录
    ports:
      - "8080:8080"                                  # ☆ 按需：Web 管理端口
      - "6881:6881"                                  # ☆ 按需：BT 连接端口 TCP
      - "6881:6881/udp"                              # ☆ 按需：BT 连接端口 UDP
```

端口与目录说明：

- `8080:8080`：Web 管理界面端口，修改时需将端口映射两侧与 `WEBUI_PORT` 改为同一个端口（例如 `8081:8081` 与 `WEBUI_PORT=8081`）；
- `6881:6881` 与 `6881:6881/udp`：BT 连接端口，需同时映射 TCP 与 UDP，修改时需同时修改端口映射和 `TORRENTING_PORT`；
- `/config`：保存配置与种子信息；
- `/downloads`：下载文件保存目录。

#### 1.3 启动容器并查看临时密码

```bash
docker compose -f /opt/docker/qbittorrent/docker-compose.yml up -d
docker compose -f /opt/docker/qbittorrent/docker-compose.yml logs qbittorrent | grep -i -E 'password|WebUI'
```

日志中会输出 `admin` 用户的临时密码，请记录该密码用于首次登录。

### 2. 初始化与使用

#### 2.1 登录并修改密码

1. 浏览器访问 `http://192.168.1.20:8080/`；
2. 使用用户名 `admin` 和日志中的临时密码登录；
3. 进入「Tools → Options → Web UI」，修改用户名和强密码，并点击保存。

#### 2.2 添加下载任务

- 点击工具栏「Add Torrent File」或「Add Torrent Link」添加种子或磁力链接；
- 在「Options → Downloads」中确认默认保存路径为 `/downloads`；
- 在「Options → Connection」中确认监听端口与 `TORRENTING_PORT` 一致。

### 3. 更新与维护

更新前备份 `/opt/docker/qbittorrent/config`，再执行：

```bash
docker compose -f /opt/docker/qbittorrent/docker-compose.yml pull
docker compose -f /opt/docker/qbittorrent/docker-compose.yml up -d
```

## 相关链接

- 官方网站：https://www.qbittorrent.org/
- LinuxServer 文档：https://docs.linuxserver.io/images/docker-qbittorrent/
- GitHub 仓库：https://github.com/qbittorrent/qBittorrent
