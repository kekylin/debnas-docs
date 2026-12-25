---
outline: [2, 4]
---

# Jellyfin

Jellyfin 是开源的媒体服务器，可在浏览器、电视、手机等设备上管理和播放电影、剧集、音乐与照片。本教程使用 Docker Compose 部署 Jellyfin，并配置中文字体与可选的刮削代理。

## 部署前说明

### 基本信息

- 官方网站：https://jellyfin.org/
- 项目地址：https://github.com/jellyfin/jellyfin
- 镜像：`jellyfin/jellyfin:latest`
- Web 端口：`8096`
- 可选客户端发现端口：`7359/udp`

访问地址示例：`http://192.168.1.20:8096/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 准备媒体目录（例如 `/srv/media`），容器以只读方式挂载，避免媒体文件被误删改；
- 容器默认使用 host 网络模式，宿主机 `8096` 端口需要保持空闲；
- 容器以宿主机 UID/GID `1000:1000` 运行，配置目录、缓存目录、字体目录与媒体目录需要至少对应用户具有读写或读取权限；
- 面向中文用户，启动服务前必须准备中文字体、替换镜像内置的 DejaVu 字体并配置后备字体，避免中文封面、标题和字幕显示方块，使用 Windows 自带的 `SIMYOU.TTF`；
- 需要访问外网元数据源刮削或下载插件时，可选择性配置代理。

## 部署步骤

### 1. 部署准备

#### 1.1 创建数据目录与媒体目录

```bash
mkdir -p /opt/docker/jellyfin/config \
  /opt/docker/jellyfin/cache \
  /opt/docker/jellyfin/fallback_fonts \
  /opt/docker/jellyfin/dejavu_fonts \
  /srv/media
chown -R 1000:1000 /opt/docker/jellyfin
```

- `/opt/docker/jellyfin/config`：保存 Jellyfin 配置、数据库和元数据；
- `/opt/docker/jellyfin/cache`：保存转码和图片缓存；
- `/opt/docker/jellyfin/fallback_fonts`：保存浏览器端 ASS 字幕后备字体；
- `/opt/docker/jellyfin/dejavu_fonts`：保存按固定名称重命名后的中文字体，用于替换镜像内置 DejaVu 字体；
- `/srv/media`：媒体文件根目录，按实际影音目录修改。

#### 1.2 准备中文字体

**1. 上传字体文件**

将 Windows 的 `C:\Windows\Fonts\SIMYOU.TTF` 上传到宿主机 `/opt/docker/jellyfin/` 目录。

**2. 复制字体并重命名（必须）**

面向中文用户必须执行本步骤，用于替换 DejaVu 字体和配置后备字体，避免中文封面、标题和字幕显示方块。

执行以下命令，会自动将 `SIMYOU.TTF` 复制 6 份并重命名为 DejaVu 固定名称，同时将原始 `SIMYOU.TTF` 移动到后备字体目录使用：

```bash
for f in DejaVuSans.ttf DejaVuSans-Bold.ttf DejaVuSansMono.ttf DejaVuSansMono-Bold.ttf DejaVuSerif.ttf DejaVuSerif-Bold.ttf; do
  cp /opt/docker/jellyfin/SIMYOU.TTF "/opt/docker/jellyfin/dejavu_fonts/$f"
done
mv /opt/docker/jellyfin/SIMYOU.TTF /opt/docker/jellyfin/fallback_fonts/
```

说明：命令会生成以下 6 个固定文件名（Linux 区分大小写，扩展名必须为小写 `.ttf`，不能使用任意名称）：`DejaVuSans.ttf`、`DejaVuSans-Bold.ttf`、`DejaVuSansMono.ttf`、`DejaVuSansMono-Bold.ttf`、`DejaVuSerif.ttf`、`DejaVuSerif-Bold.ttf`。后备字体无需重命名，支持 `.ttf`、`.otf`、`.woff`、`.woff2`，不支持 `.ttc`，全部字体总大小不能超过 20 MB。

如果容器已经启动，修改字体后执行 `docker compose -f /opt/docker/jellyfin/docker-compose.yml restart jellyfin` 使字体生效。

#### 1.3 编写 Docker Compose 配置

创建 `/opt/docker/jellyfin/docker-compose.yml`，内容如下：

```yaml
services:
  jellyfin:
    image: jellyfin/jellyfin:latest
    container_name: jellyfin
    restart: unless-stopped
    network_mode: host                              # 直接使用宿主机网络，无需 ports 端口映射
    user: "1000:1000"                                # ☆ 按需：与宿主机目录属主保持一致
    environment:
      - TZ=Asia/Shanghai                             # ☆ 按需：时区
      # - HTTP_PROXY=http://192.168.1.10:10809       # ☆ 按需：刮削元数据或下载插件受限时配置 HTTP 代理
      # - HTTPS_PROXY=http://192.168.1.10:10809      # ☆ 按需：刮削元数据或下载插件受限时配置 HTTPS 代理
      # - NO_PROXY=localhost,127.0.0.1,192.168.1.0/24  # ☆ 按需：本地与内网地址不走代理
    volumes:
      - /opt/docker/jellyfin/config:/config
      - /opt/docker/jellyfin/cache:/cache
      - /opt/docker/jellyfin/fallback_fonts:/fallback_fonts:ro        # ★ 必须配置：放入 SIMYOU.TTF 字体
      - /opt/docker/jellyfin/dejavu_fonts:/usr/share/fonts/truetype/dejavu:ro  # ★ 必须配置：放入重命名后的中文字体
      - /srv/media:/media:ro                         # ★ 需修改：改为实际媒体目录
    # group_add:
    #   - "992"                                      # ☆ 按需：启用核显转码时改为宿主机 render 组 GID
    # devices:
    #   - /dev/dri/renderD128:/dev/dri/renderD128    # ☆ 按需：Intel/AMD 核显硬件转码
```

端口与目录说明：

- `network_mode: host`：容器直接使用宿主机网络，无需配置 `ports` 端口映射；Jellyfin Web 界面监听宿主机 `8096` 端口，客户端自动发现使用 `7359/udp`；
- `/config`：保存用户、媒体库、插件和元数据等配置；
- `/cache`：保存转码缓存与图片缓存；
- `/fallback_fonts`：浏览器端后备字体目录，以只读方式挂载，放入 `SIMYOU.TTF` 并在 Jellyfin 管理后台启用后备字体、填写该容器内路径；
- `/usr/share/fonts/truetype/dejavu`：镜像内置的 DejaVu 字体目录，必须替换为按固定文件名重命名后的中文字体，否则中文封面、标题和字幕可能显示方块；
- `/media`：媒体文件目录，以只读方式挂载；
- `HTTP_PROXY`、`HTTPS_PROXY`、`NO_PROXY`：Jellyfin 访问外网元数据源、下载图片和插件时使用的代理环境变量；仅在网络受限时取消注释并填写实际代理地址；
- `group_add` 与 `devices`：Intel/AMD 核显硬件转码所需配置，不使用硬件转码时保持注释即可。

::: details 扩展说明：硬件转码与多目录挂载（点击展开）

- **Intel/AMD 核显转码**：在宿主机执行 `getent group render` 查看 `render` 组 GID（例如 `992`，不同系统可能不同），取消 `group_add` 与 `devices` 中对应行的注释并填入实际 GID 与渲染设备路径；启动后在「控制台 → 播放 → 转码」中选择对应的硬件加速方式。使用非 root 用户运行容器时必须加入 `render` 组才能访问渲染设备。
- **多个媒体目录**：可以增加多个卷映射，例如 `- /srv/media1:/media1:ro`、`- /srv/media2:/media2:ro`，在媒体库中将路径分别指向 `/media1`、`/media2`；也可以把多个子目录挂载到 `/media` 下，例如 `/srv/movies:/media/movies:ro`、`/srv/tv:/media/tv:ro`。
- **NVIDIA 显卡转码**：需要额外配置 NVIDIA Container Toolkit 与 `deploy.resources.reservations.devices`，参见 Jellyfin 官方硬件加速文档。

:::

#### 1.4 配置刮削代理（可选）

当 Jellyfin 无法访问 TMDB 等元数据源、封面下载缓慢或插件安装失败时，可以在 `docker-compose.yml` 中取消 `HTTP_PROXY`、`HTTPS_PROXY`、`NO_PROXY` 三行的注释，并将示例地址 `http://192.168.1.10:10809` 替换为实际可用的代理地址：

- `NO_PROXY` 应保留 `localhost`、`127.0.0.1` 以及局域网网段（例如 `192.168.1.0/24`），避免访问本地服务时错误地经过代理；
- 如果当前网络可以直接访问元数据源，保持这三行处于注释状态即可，无需配置代理；
- 修改环境变量后需要重新执行 `docker compose up -d` 使容器配置生效。

#### 1.5 启动容器

启动前确认 1.2 节中的中文字体已经准备完成，然后执行：

```bash
docker compose -f /opt/docker/jellyfin/docker-compose.yml up -d
```

查看容器状态：

```bash
docker compose -f /opt/docker/jellyfin/docker-compose.yml ps
```

### 2. 初始化与使用

#### 2.1 完成初始设置

1. 浏览器访问 `http://192.168.1.20:8096/`；
2. 按向导选择语言，创建管理员账号并设置强密码；
3. 进入管理后台，在「控制台 → 媒体库」中添加媒体库，类型选择电影、剧集或其他对应类型，文件夹选择容器内路径（如 `/media` 或 `/media1`）；
4. 保存后等待扫描完成，在首页即可浏览和播放媒体。

#### 2.2 启用中文字体与验证元数据刮削

1. 进入管理后台「控制台 → 播放」，找到后备字体（Fallback Fonts）相关设置，启用后备字体，并将后备字体文件夹路径填写为容器内路径 `/fallback_fonts`，保存设置；
2. 进入「控制台 → 媒体库」，将媒体库的元数据语言和首选下载语言设置为中文（如 `zh-CN`、Chinese Simplified），并确认刮削器已启用；
3. 如果日志中出现元数据源连接超时、无法获取图片或插件下载失败，且宿主机网络无法直接访问外网，按 1.4 节配置 HTTP/HTTPS 代理后重新启动容器；代理配置正确后重新刷新元数据。

::: tip 仅在字体未生效时执行
完成 1.2 节字体替换后，如果封面、标题或字幕中的中文仍显示为方块，再执行以下操作；字体正常生效时无需操作：

```bash
docker compose -f /opt/docker/jellyfin/docker-compose.yml stop jellyfin
rm -rf /opt/docker/jellyfin/cache/fontconfig
docker compose -f /opt/docker/jellyfin/docker-compose.yml start jellyfin
```

重新启动后对媒体库执行「刷新元数据」，重新生成封面与元数据图片。
:::

#### 2.3 客户端访问

安装 Jellyfin 手机、电视或桌面客户端后，输入服务器地址 `http://192.168.1.20:8096/` 并使用管理员创建的账号登录。

### 3. 更新与维护

更新前备份 `/opt/docker/jellyfin/config`，如需保留字体也一并备份 `/opt/docker/jellyfin/fallback_fonts` 与 `/opt/docker/jellyfin/dejavu_fonts`，再执行：

```bash
docker compose -f /opt/docker/jellyfin/docker-compose.yml pull
docker compose -f /opt/docker/jellyfin/docker-compose.yml up -d
```

查看日志：

```bash
docker compose -f /opt/docker/jellyfin/docker-compose.yml logs -f jellyfin
```

## 相关链接

- 官方网站：https://jellyfin.org/
- 官方文档：https://jellyfin.org/docs/
- 容器安装文档：https://jellyfin.org/docs/general/installation/container
- GitHub 仓库：https://github.com/jellyfin/jellyfin
