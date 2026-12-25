---
outline: [2, 4]
---

# Portainer

Portainer CE 是 Docker 的图形化管理面板，可用于管理容器、镜像、数据卷、网络和 Compose 堆栈。本教程使用 Docker Compose 部署 Portainer CE，并通过 HTTPS 访问管理界面。

## 部署前说明

### 基本信息

- 官方文档：https://docs.portainer.io/
- 项目地址：https://github.com/portainer/portainer
- 镜像：`portainer/portainer-ce:lts`
- Web 管理端口：`9443`（HTTPS）
- 可选 Edge 代理端口：`8000`

访问地址示例：`https://192.168.1.20:9443/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 容器需要挂载 `/var/run/docker.sock` 管理本机 Docker，挂载后容器具有与宿主机 Docker 等价的权限；
- 首次启动后需在 5 分钟内完成管理员初始化，否则 Portainer 会出于安全原因停止服务。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/portainer
```

`/opt/docker/portainer` 用于保存 Portainer 的数据库与配置。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/portainer/docker-compose.yml`，内容如下：

```yaml
services:
  portainer:
    image: portainer/portainer-ce:lts
    container_name: portainer
    restart: unless-stopped
    ports:
      - "9443:9443"                 # ☆ 按需：Web 管理端口，冲突时修改宿主机端口
      # - "8000:8000"               # ☆ 按需：仅使用 Edge 代理功能时取消注释
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /opt/docker/portainer:/data  # ☆ 按需：数据目录，可改为其他宿主机路径
```

端口与目录说明：

- `9443:9443`：Portainer Web 管理界面使用 HTTPS，浏览器访问时需使用 `https://`；
- `8000:8000`：Portainer Edge 代理隧道端口，仅在使用 Edge 代理时开放，未使用时无需映射；
- `/var/run/docker.sock:/var/run/docker.sock`：用于管理宿主机 Docker；
- `/opt/docker/portainer:/data`：保存 Portainer 数据库与配置，容器重建后数据不会丢失。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/portainer/docker-compose.yml up -d
```

查看容器状态：

```bash
docker compose -f /opt/docker/portainer/docker-compose.yml ps
```

### 2. 初始化与使用

#### 2.1 初始化管理员账号

浏览器访问 `https://192.168.1.20:9443/`，首次访问会显示自签名证书警告，确认继续访问后进入初始化页面：

1. 设置管理员用户名和强密码，点击创建管理员账号；
2. 初始化完成后进入 Portainer 管理界面；
3. 在「Environments」中确认本机 Docker 环境状态为可用，即可开始管理容器、镜像、数据卷和堆栈。

如果首次启动后超过 5 分钟未完成初始化，再次访问会提示实例因安全原因已超时。执行以下命令重启容器后重新访问，即可获得新的初始化窗口：

```bash
docker compose -f /opt/docker/portainer/docker-compose.yml restart portainer
```

如需关闭自签名证书警告并改用受信任证书，可在 Portainer 设置中上传证书，或在反向代理层统一配置 HTTPS。

#### 2.2 管理 Docker 资源

- **容器**：在「Containers」中查看、启动、停止、重启、删除容器，查看日志与控制台；
- **堆栈**：在「Stacks」中通过 Web 界面创建和管理 Docker Compose 堆栈；
- **镜像与数据卷**：在「Images」「Volumes」中管理镜像和数据卷；
- **网络**：在「Networks」中查看和创建 Docker 网络。

Portainer 的数据保存在 `/opt/docker/portainer`，删除或重建容器不会丢失管理员账号和配置。

### 3. 更新与维护

更新前先备份 `/opt/docker/portainer` 目录，再执行：

```bash
docker compose -f /opt/docker/portainer/docker-compose.yml pull
docker compose -f /opt/docker/portainer/docker-compose.yml up -d
```

查看日志：

```bash
docker compose -f /opt/docker/portainer/docker-compose.yml logs -f portainer
```

## 相关链接

- 官方文档：https://docs.portainer.io/
- GitHub 仓库：https://github.com/portainer/portainer
- 官方安装文档：https://docs.portainer.io/start/install-ce/server/docker/linux
