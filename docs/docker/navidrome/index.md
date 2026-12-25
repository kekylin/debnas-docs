---
outline: [2, 4]
---

# Navidrome

Navidrome 是开源的轻量级音乐服务器与流媒体播放器，兼容 Subsonic 协议，可通过浏览器或手机客户端播放音乐。本教程使用 Docker Compose 部署 Navidrome。

## 部署前说明

### 基本信息

- 官方网站：https://www.navidrome.org/
- 项目地址：https://github.com/navidrome/navidrome
- 镜像：`deluan/navidrome:latest`
- Web 端口：`4533`
- 数据目录：`/opt/docker/navidrome/data`
- 音乐目录：`/srv/music`

访问地址示例：`http://192.168.1.20:4533/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 准备音乐目录（例如 `/srv/music`），容器对音乐目录以只读方式挂载；
- 容器以宿主机 UID/GID `1000:1000` 运行，数据目录需要该用户具有读写权限。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录与音乐目录

```bash
mkdir -p /opt/docker/navidrome/data /srv/music
chown -R 1000:1000 /opt/docker/navidrome/data
```

- `/opt/docker/navidrome/data`：保存数据库、缓存和配置文件；
- `/srv/music`：音乐文件目录，按实际音乐目录修改。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/navidrome/docker-compose.yml`，内容如下：

```yaml
services:
  navidrome:
    image: deluan/navidrome:latest
    container_name: navidrome
    restart: unless-stopped
    user: "1000:1000"                                # ☆ 按需：需对数据目录有读写权限
    environment:
      - TZ=Asia/Shanghai                             # ☆ 按需：时区
      - ND_LOGLEVEL=info                             # ☆ 按需：日志级别
    ports:
      - "4533:4533"                                  # ☆ 按需：Web 访问端口
    volumes:
      - /opt/docker/navidrome/data:/data
      - /srv/music:/music:ro                         # ★ 需修改：改为实际音乐目录
```

端口与目录说明：

- `4533:4533`：Navidrome Web 界面与 Subsonic API 端口；
- `/data`：保存数据库 `navidrome.db`、缓存和配置文件；
- `/music`：音乐库目录，以只读方式挂载。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/navidrome/docker-compose.yml up -d
```

查看启动日志，确认音乐库扫描已开始：

```bash
docker compose -f /opt/docker/navidrome/docker-compose.yml logs -f navidrome
```

### 2. 初始化与使用

#### 2.1 创建管理员账号

浏览器访问 `http://192.168.1.20:4533/`，首次访问进入登录页，点击「Create Admin」创建管理员账号并设置强密码。

#### 2.2 浏览与播放音乐

- 登录后在「Albums」「Artists」「Songs」中浏览已扫描的音乐；
- 在「Settings → Players」中可配置客户端与转码参数；
- 手机端可使用支持 Subsonic 协议的客户端，填写服务器地址 `http://192.168.1.20:4533/` 并登录；
- 新增音乐后可在「Settings → Scan Media Library」中手动触发扫描。

### 3. 更新与维护

更新前备份 `/opt/docker/navidrome/data`，再执行：

```bash
docker compose -f /opt/docker/navidrome/docker-compose.yml pull
docker compose -f /opt/docker/navidrome/docker-compose.yml up -d
```

## 相关链接

- 官方网站：https://www.navidrome.org/
- 官方文档：https://www.navidrome.org/docs/
- GitHub 仓库：https://github.com/navidrome/navidrome
