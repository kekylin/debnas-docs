---
outline: [2, 4]
---

# FileBrowser

FileBrowser 是基于 Web 的文件管理工具，可在浏览器中浏览、上传、下载、编辑、分享和管理宿主机目录中的文件。原 `filebrowser/filebrowser` 项目已于 2026-09-01 归档，不再发布新版本和安全更新；本教程使用其社区维护分支 **FileBrowser Quantum** 的官方镜像部署。

## 部署前说明

### 基本信息

- 官方网站：https://filebrowserquantum.com/
- 项目地址：https://github.com/gtsteffaniak/filebrowser
- 原项目地址：https://github.com/filebrowser/filebrowser（已归档）
- 镜像：`ghcr.io/gtsteffaniak/filebrowser:stable`
- 宿主机 Web 端口：`8080`（映射容器 `80` 端口）
- 文件根目录：`/opt/docker/filebrowser/files`
- 数据目录：`/opt/docker/filebrowser/data`

访问地址示例：`http://192.168.1.20:8080/`

### 配置符号约定

- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 容器默认以 UID/GID `1000:1000` 运行，文件目录和数据目录需要提前设置属主；
- 启动前必须在数据目录中创建 `config.yaml`，并配置文件根目录；
- 首次启动会为 `admin` 用户生成随机密码并输出到容器日志，密码只显示一次，首次登录后需按提示修改密码。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录并设置权限

```bash
mkdir -p /opt/docker/filebrowser/files /opt/docker/filebrowser/data
```

创建 `/opt/docker/filebrowser/data/config.yaml`，内容如下：

```yaml
server:
  cacheDir: /home/filebrowser/data/tmp
  sources:
    - path: /folder                              # ☆ 按需：与 Compose 中的文件目录挂载目标保持一致
      config:
        defaultEnabled: true
```

设置目录属主：

```bash
chown -R 1000:1000 /opt/docker/filebrowser
```

- `/opt/docker/filebrowser/files`：FileBrowser 管理的文件根目录，可改为需要管理的宿主机目录；
- `/opt/docker/filebrowser/data`：保存配置文件 `config.yaml`、数据库 `database.sqlite` 与缓存；
- `sources`：配置 FileBrowser 可访问的容器内目录，`path` 必须与 Compose 中的挂载目标一致。

#### 1.2 编写 Docker Compose 配置

创建 `/opt/docker/filebrowser/docker-compose.yml`，内容如下：

```yaml
services:
  filebrowser:
    image: ghcr.io/gtsteffaniak/filebrowser:stable
    container_name: filebrowser
    restart: unless-stopped
    ports:
      - "8080:80"                                  # ☆ 按需：宿主机 Web 端口
    volumes:
      - /opt/docker/filebrowser/files:/folder      # ☆ 按需：改为需要管理的宿主机目录
      - /opt/docker/filebrowser/data:/home/filebrowser/data
```

端口与目录说明：

- `8080:80`：容器内 FileBrowser 监听 `80` 端口，映射到宿主机 `8080`；
- `/folder`：FileBrowser 的文件根目录，界面中看到的路径均相对于该目录；
- `/home/filebrowser/data`：保存配置文件和数据库。

#### 1.3 启动容器

```bash
docker compose -f /opt/docker/filebrowser/docker-compose.yml up -d
```

查看容器状态与首次登录密码：

```bash
docker compose -f /opt/docker/filebrowser/docker-compose.yml ps
docker compose -f /opt/docker/filebrowser/docker-compose.yml logs filebrowser | grep -i "initial admin password"
```

日志中会显示 `Generated initial admin password for user "admin"` 及对应的随机初始密码；该密码只显示一次，请立即记录。

### 2. 初始化与使用

#### 2.1 登录并修改密码

浏览器访问 `http://192.168.1.20:8080/`，使用用户名 `admin` 和日志中的随机密码登录。首次登录后按页面提示修改管理员密码。

如果遗漏初始密码，可以在停止容器后通过容器内的 `filebrowser user set` 命令重置管理员密码，无需清空用户数据：

```bash
docker compose -f /opt/docker/filebrowser/docker-compose.yml down
docker run --rm --entrypoint="./filebrowser" \
  -v /opt/docker/filebrowser/data:/home/filebrowser/data \
  ghcr.io/gtsteffaniak/filebrowser:stable \
  user set admin --password 'Recover_FbQ_7k2m_2026' \
  -c /home/filebrowser/data/config.yaml
docker compose -f /opt/docker/filebrowser/docker-compose.yml up -d
```

命令中的 `Recover_FbQ_7k2m_2026` 为示例密码，需替换为自行设置的新密码；执行后日志会输出 `successfully updated user: admin`。

#### 2.2 管理文件与用户

- **文件管理**：在文件列表中可以新建目录、上传、下载、重命名、删除、预览和编辑文件；
- **分享**：可为文件或目录创建分享链接，并设置有效期和密码；
- **用户管理**：管理员可以在设置中创建普通用户，并为每个用户指定可见目录范围和权限；
- **路径范围**：管理员用户的作用域路径使用容器内路径（如 `/folder`），不是宿主机路径。

### 3. 更新与维护

更新前备份 `/opt/docker/filebrowser/data`，再执行：

```bash
docker compose -f /opt/docker/filebrowser/docker-compose.yml pull
docker compose -f /opt/docker/filebrowser/docker-compose.yml up -d
```

## 相关链接

- 官方网站：https://filebrowserquantum.com/
- 项目地址：https://github.com/gtsteffaniak/filebrowser
- 原项目地址：https://github.com/filebrowser/filebrowser
