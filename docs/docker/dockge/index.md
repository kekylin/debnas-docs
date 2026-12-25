---
outline: [2, 4]
---

# Dockge

Dockge 是轻量级的 Docker Compose 堆栈管理面板，可在 Web 界面中创建、编辑、启动、停止和更新 Compose 项目，并查看容器日志与状态。本教程使用 Docker Compose 部署 Dockge。

## 部署前说明

### 基本信息

- 项目地址：https://github.com/louislam/dockge
- 镜像：`louislam/dockge:1`
- Web 管理端口：`5001`
- 堆栈目录：`/opt/stacks`
- 数据目录：`/opt/docker/dockge/data`

访问地址示例：`http://192.168.1.20:5001/`

### 配置符号约定

- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 容器需要挂载 `/var/run/docker.sock` 管理本机 Docker，挂载后容器具有与宿主机 Docker 等价的权限；
- 堆栈目录必须使用绝对路径，且宿主机路径与容器内路径保持一致。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录

```bash
mkdir -p /opt/docker/dockge/data /opt/stacks
```

`/opt/docker/dockge/data` 保存 Dockge 配置和账号数据，`/opt/stacks` 保存 Dockge 管理的 Compose 堆栈文件。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/dockge/docker-compose.yml`，内容如下：

```yaml
services:
  dockge:
    image: louislam/dockge:1
    container_name: dockge
    restart: unless-stopped
    ports:
      - "5001:5001"                         # ☆ 按需：Web 管理端口，冲突时修改宿主机端口
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /opt/docker/dockge/data:/app/data   # ☆ 按需：Dockge 数据目录
      - /opt/stacks:/opt/stacks             # ☆ 按需：堆栈目录，修改时宿主机与容器路径必须一致
    environment:
      - DOCKGE_STACKS_DIR=/opt/stacks       # ☆ 按需：与堆栈目录保持一致
```

端口与目录说明：

- `5001:5001`：Dockge Web 管理界面端口；
- `/var/run/docker.sock:/var/run/docker.sock`：用于管理宿主机 Docker 与 Compose 堆栈；
- `/opt/stacks:/opt/stacks` 与 `DOCKGE_STACKS_DIR=/opt/stacks`：Dockge 管理的堆栈文件目录，必须使用绝对路径，左右路径一致；
- `/opt/docker/dockge/data:/app/data`：保存 Dockge 账号和配置数据。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/dockge/docker-compose.yml up -d
```

查看容器状态：

```bash
docker compose -f /opt/docker/dockge/docker-compose.yml ps
```

### 2. 初始化与使用

#### 2.1 初始化管理员账号

浏览器访问 `http://192.168.1.20:5001/`，首次访问按页面提示创建管理员账号并登录。

#### 2.2 创建与管理堆栈

1. 点击「Compose」或「新建堆栈」，填写堆栈名称并粘贴 Compose 配置；
2. 保存后 Dockge 会在 `/opt/stacks/<堆栈名称>/` 下生成 `compose.yaml`，并可通过界面启动、停止、重启和更新该堆栈；
3. 在堆栈详情页可以查看容器状态、日志并进入容器终端。

已有的 Compose 项目需要将 Compose 文件放入 `/opt/stacks` 对应目录后，Dockge 才能识别并管理。

### 3. 更新与维护

更新前先备份 `/opt/docker/dockge/data` 和 `/opt/stacks` 目录，再执行：

```bash
docker compose -f /opt/docker/dockge/docker-compose.yml pull
docker compose -f /opt/docker/dockge/docker-compose.yml up -d
```

查看日志：

```bash
docker compose -f /opt/docker/dockge/docker-compose.yml logs -f dockge
```

## 相关链接

- GitHub 仓库：https://github.com/louislam/dockge
- 官方文档：https://github.com/louislam/dockge/wiki
