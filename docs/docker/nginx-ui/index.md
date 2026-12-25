---
outline: [2, 4]
---

# Nginx-UI

## 部署前说明

Nginx-UI 是 Nginx 的图形化管理面板，提供配置文件在线编辑、配置测试与重载、站点管理、证书管理、日志查看等功能。本教程使用 Nginx-UI 官方 Docker 镜像部署，镜像内同时包含 **Nginx** 和 **Nginx-UI** 两个服务，由容器内的 s6 统一启动并守护：容器 `80` 端口的请求会被反向代理到容器内 `127.0.0.1:9000` 上的 Nginx-UI 面板，容器 `443` 端口运行 Nginx 负责业务站点。

本教程适用于 Docker 部署方式；如需在 Debian 宿主机直接安装（apt）部署，请阅读[「Nginx 反向代理限制境外 IP 访问配置指南」](/guide/nginx-foreign-ip-block/)。

### 部署模式选择

安装分为两种模式，二者只能选择一种，请根据实际需求确定后按对应模式的章节操作：

- **模式一：常规模式（官方镜像）**：直接使用官方镜像 `uozi/nginx-ui:latest`，适用于仅需通过 Nginx-UI 管理 Nginx 配置、站点和证书，无需按地理位置限制访问的用户；操作步骤见[「模式一：常规模式（官方镜像）」](#模式一-常规模式-官方镜像)。
- **模式二：IP 限制模式（自定义镜像）**：在官方镜像基础上编译 GeoIP2 模块并配置 GeoLite2 数据库和访问控制规则，适用于需要限制境外 IP（或仅允许指定省份 IP）访问 NAS 服务的用户；操作步骤见[「模式二：IP 限制模式（自定义镜像）」](#模式二-ip-限制模式-自定义镜像)。

### 模式互斥与切换规则

::: warning 两种模式二选一，请勿混用

两种模式互不通用，**选择一种模式后，请只按该模式的步骤操作，不要混用另一种模式的步骤、镜像或配置**：

- 模式一（常规模式）使用官方镜像和默认 `nginx.conf`，官方镜像不包含 GeoIP2 模块；如果将模式二的 `nginx.conf` 或 `modules-enabled/geoip2.conf` 用于模式一，Nginx 会因无法加载 GeoIP2 模块或无法识别 `geoip2` 指令而启动失败；
- 模式二（IP 限制模式）使用自定义镜像 `nginx-ui-geoip2:latest`，不能跳过镜像构建和配置替换步骤直接套用模式一的结果；
- 如需切换模式，请先停止并删除当前容器（`docker compose -f /srv/nginx-ui/docker-compose.yml down` 或 `docker rm -f nginx-ui`），再按目标模式重新操作；从模式二切换到模式一时，还需清空或备份宿主机 `/srv/nginx-ui/nginx` 目录后让容器重新生成默认配置，避免残留的 `geoip2` 配置和模块加载文件导致 Nginx 启动失败。

:::

### 管理面板安全提示

::: warning 面板端口只在内网访问

Nginx-UI 能修改 Nginx 配置并控制服务器，是整套配置里权限最高的入口，而且面板默认是 HTTP 明文传输。请仅在内网访问管理面板，**严禁为宿主机面板端口（如 18080）配置公网端口转发**；需要远程管理时通过 VPN 访问，或在防火墙中仅允许内网地址访问，并设置管理员强密码、开启两步验证（2FA）。不使用时执行 `docker stop nginx-ui` 停止容器，需要时执行 `docker start nginx-ui` 启动。

:::

## 模式一：常规模式（官方镜像）

本节仅需安装并使用 Nginx-UI 管理 Nginx，按以下两个阶段共五步操作即可完成，无需编译 GeoIP2 模块，也无需下载 GeoLite2 数据库或替换 `nginx.conf`。

### 1. 部署准备

#### 1.1 创建数据目录

首次启动前 `/srv/nginx-ui/nginx` 必须是**空目录**，容器首次启动会将默认配置模板（包括 `conf.d/nginx-ui.conf` 和 `modules` 软链接）复制到该目录。如无法拉取官方镜像，请先为 Docker 配置镜像加速或代理。

在宿主机执行：
```bash
mkdir -p /srv/nginx-ui/nginx /srv/nginx-ui/nginx-ui /srv/nginx-ui/www
```

#### 1.2 编写 Docker Compose 配置

本教程默认使用 Docker Compose（`docker compose` 命令）部署，创建 `/srv/nginx-ui/docker-compose.yml`，内容如下：
```yaml
services:
  nginx-ui:
    image: uozi/nginx-ui:latest
    container_name: nginx-ui
    restart: always
    environment:
      - TZ=Asia/Shanghai
    volumes:
      - /srv/nginx-ui/nginx:/etc/nginx
      - /srv/nginx-ui/nginx-ui:/etc/nginx-ui
      - /srv/nginx-ui/www:/var/www
      - /var/run/docker.sock:/var/run/docker.sock
    ports:
      - "18080:80"
      - "31847:443"
```

端口和目录说明：

- `18080:80`：把容器 80 端口（Nginx-UI 面板）映射到宿主机 18080，浏览器访问 `http://<NAS的IP>:18080`；
- `31847:443`：把容器 443 端口（Nginx 业务站点）映射到宿主机 31847。31847 是示例端口，按实际需要修改；如果可以使用 443 端口，也可以改为 `443:443`；
- `/srv/nginx-ui/nginx:/etc/nginx`：保存 Nginx 配置、站点和证书（容器内对应 `/etc/nginx`）；
- `/srv/nginx-ui/nginx-ui:/etc/nginx-ui`：保存 Nginx-UI 配置、数据库和插件（容器内对应 `/etc/nginx-ui`）；
- `/srv/nginx-ui/www:/var/www`：用于放置静态文件，可选；
- `/var/run/docker.sock:/var/run/docker.sock`：官方镜像的安装自检要求挂载该 Docker 套接字，用于面板的容器相关功能。挂载该套接字相当于将宿主机 Docker 的控制权交给容器（等同于 root 权限）；如果不挂载，删除该行并在 `environment` 中添加 `- NGINX_UI_IGNORE_DOCKER_SOCKET=true`，同样可以通过安装自检。

::: details 使用 docker run 启动（点击展开）

不使用 Docker Compose 时，可以用下面的命令代替 1.2 节和 1.3 节（与 Docker Compose 方式二选一，不要重复执行）：

```bash
docker run -dit \
  --name=nginx-ui \
  --restart=always \
  -e TZ=Asia/Shanghai \
  -v /srv/nginx-ui/nginx:/etc/nginx \
  -v /srv/nginx-ui/nginx-ui:/etc/nginx-ui \
  -v /srv/nginx-ui/www:/var/www \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -p 18080:80 \
  -p 31847:443 \
  uozi/nginx-ui:latest
```

:::

#### 1.3 启动容器并获取安装密钥

1、启动容器：
```bash
docker compose -f /srv/nginx-ui/docker-compose.yml up -d
```

2、查看一次性安装密钥：
```bash
cat /srv/nginx-ui/nginx-ui/.install_secret
```
也可以执行 `docker exec nginx-ui cat /etc/nginx-ui/.install_secret` 查看；安装完成后密钥文件会被自动删除。

### 2. 初始化与使用

#### 2.1 初始化并登录 Nginx-UI

浏览器访问 `http://<NAS的IP>:18080/`，页面将自动跳转至安装页面：

1、输入 1.3 节获取的安装密钥，点击「验证密钥」；

2、等待系统自检完成，点击「下一步」。自检中的 HTTPS 提示仅用于提醒面板当前使用 HTTP，不影响继续安装；如果提示「不存在 Docker Socket」，请检查启动命令是否挂载了 Docker 套接字，或是否添加了 `NGINX_UI_IGNORE_DOCKER_SOCKET=true`；

3、填写邮箱、用户名、密码；「对所有用户强制启用 MFA」默认开启（推荐保持开启），点击「安装」；

4、安装完成后进入登录页，使用刚创建的账号登录面板。页面右上角的语言下拉框可切换为简体中文。

#### 2.2 使用 Nginx-UI 管理 Nginx

- **配置管理**：左侧菜单「配置管理」可打开 `nginx.conf` 或站点配置文件在线编辑，点击「检查」测试配置、点击「保存」保存；保存后自动重载 Nginx，无需手动重载。
- **网站管理**：左侧菜单「网站管理 → 站点列表」可添加或编辑站点，在站点编辑页打开「高级模式」可粘贴自定义 `server.conf`；保存后同样会自动测试并重载 Nginx。
- **证书管理**：左侧菜单「证书」可申请、上传或管理 SSL 证书；在站点编辑页也可以点击「更改证书」或「生成自签名证书」。
- **偏好设置**：左侧菜单「偏好设置」可切换界面语言、设置面板 HTTPS、下载 GeoLite 数据库等。
- 配置、站点和证书均保存在宿主机 `/srv/nginx-ui/nginx`、`/srv/nginx-ui/nginx-ui` 目录，容器重建后不会丢失。

模式一部署到此完成。如需使用按 IP 地理位置限制访问功能，请按「模式互斥与切换规则」的说明删除当前容器后，再按「模式二：IP 限制模式（自定义镜像）」重新操作。

## 模式二：IP 限制模式（自定义镜像）

除使用 Nginx-UI 管理 Nginx 外，如需**限制境外 IP 访问（或仅允许指定省份 IP 访问）**，请按本节步骤操作。IP 限制模式使用带 GeoIP2 模块的自定义镜像，并将 `nginx.conf` 替换为带访问控制规则的配置。如已按常规模式部署过，请先按「模式互斥与切换规则」的说明删除原容器，再从头执行本节步骤。

本节操作分为四个阶段：1. 部署准备（构建自定义镜像、创建数据目录、编写 Docker Compose 配置、启动容器并获取安装密钥）→ 2. 面板初始化与数据库（初始化并登录 Nginx-UI、下载 GeoLite2 数据库）→ 3. 访问控制配置（生成默认拒绝站点证书并配置模块加载、替换 `nginx.conf`、配置站点 `server.conf`）→ 4. 生效与验证（生效并验证、容器维护）。

完成后可达到以下效果：

- 通过 Nginx-UI 面板在线管理 Nginx 配置、站点和证书；
- 内网 IP 永远允许访问，且不计入限速；
- 默认宽松模式允许全部中国 IP（含港澳台）访问，拒绝国外 IP；
- 可切换严格模式，只允许指定省份的 IP 访问。

实现原理：`nginx.conf` 使用 GeoIP2 读取 GeoLite2-City 数据库，得到访问来源 IP 的国家代码和省份代码，再用 `map` 计算出阻断标志 `$block`；站点 `server.conf` 引用 `$block`，命中阻断规则时返回 `444` 直接断开连接。Nginx-UI 用于下载数据库、在线编辑并测试配置、管理站点和证书。

::: warning 开始前必读：家庭宽带的 443 端口限制

容器内的 Nginx 固定监听 443 端口，外网实际访问端口由 `docker-compose.yml` 的 `ports`（或 `docker run` 的 `-p`）映射决定，不需要修改配置文件里的端口。国内多数地区的家庭宽带限制入站 80、443 端口（部分运营商还会限制 8080、8443 等其他端口，或对入站 HTTP/TLS 流量做协议识别，具体以当地运营商为准），家庭宽带一般也无法通过备案解除限制。部署前先确认自己的公网环境，再决定宿主机映射端口：

- **有公网 IPv4**：在路由器上设置端口转发，将外网访问映射至 NAS 的宿主机映射端口即可。例如将端口映射设置为 `"31847:443"`（`docker run` 中为 `-p 31847:443`），路由器将外网端口转发至 NAS 的 31847，访问地址为 `https://你的域名:31847`；如可使用 443 端口，也可设置为 `"443:443"`（或 `-p 443:443`）。
- **只有公网 IPv6**：IPv6 每台设备均有独立公网地址，协议设计上不依赖 NAT，绝大多数家用路由器不提供类似 IPv4 的 IPv6 端口转发（无法像 IPv4 那样将外网端口映射至内网服务器）。通常做法是在路由器或光猫的 IPv6 防火墙中放行入站端口，直接放行至 NAS 自身的 IPv6 地址。建议使用 10000～65535 之间的高位端口，避开 443、8080、8443 等常用端口；例如设置端口映射 `"31847:443"`（或 `-p 31847:443`）并放行 NAS 的 31847 端口。
- **更换外网端口仅修改映射**：Docker 部署无需修改站点或 `nginx.conf` 中的监听端口，容器内始终监听 443；需要更换外网端口时，仅修改 `docker-compose.yml` 的 `ports`（或 `docker run` 的 `-p 宿主机端口:443`）、路由器或防火墙放行端口以及访问地址。
- **路由器防火墙要放行该端口**：华硕路由器的「IPv6 防火墙入站规则」、OpenWrt 的通信规则/流量规则等可以只放行指定的 IPv6 地址和端口；很多入门级路由器或运营商光猫只能整体开启/关闭 IPv6 防火墙，不能按端口放行，关闭防火墙会将该 IPv6 设备的全部端口暴露至公网，需自行评估风险。光猫拨号时规则需在光猫上设置，光猫不支持时通常需改为光猫桥接、由路由器拨号。
- **域名与地址**：IPv6 访问需为域名添加 AAAA 记录指向 NAS 的 IPv6 地址；运营商分配的前缀可能变化，建议配合 IPv6 DDNS（并尽量固定设备后缀）保持解析正确。
- **其他限制**：部分运营商会对家庭宽带的入站 HTTP/TLS 流量进行协议识别，更换端口后仍可能被拦截，是否可用需以实际测试结果为准。修改映射端口后，访问地址需包含端口号，例如 `https://你的域名:31847`；内网访问不受影响。

:::

**配置中的符号约定**：

- `★`（`# ★ 需修改`）：必须按你的实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整；
- `◆`（`# ◆ 只改这里`）：访问控制模式的切换开关，改这一处即可。

没有标注的内容保持原样。

### 1. 部署准备

#### 1.1 构建带 GeoIP2 模块的镜像

官方镜像内置的 Nginx 没有 GeoIP2 模块（自带的是旧版 GeoIP 模块，不能读取 `GeoLite2-City.mmdb`，直接配置 `geoip2` 会报 `unknown directive "geoip2"`），因此需要基于官方镜像编译一次 `ngx_http_geoip2_module`。

1、新建一个目录，把下面的内容保存为 `Dockerfile`：

::: details Dockerfile（点击展开）

```dockerfile
FROM uozi/nginx-ui:latest

ARG GEOIP2_VERSION=3.4

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        build-essential ca-certificates curl \
        libmaxminddb-dev libmaxminddb0 libpcre2-dev libssl-dev zlib1g-dev; \
    NGINX_VERSION="$(nginx -v 2>&1 | sed 's#^nginx version: nginx/##')"; \
    mkdir -p /tmp/build; cd /tmp/build; \
    curl -fsSL -o nginx.tar.gz "https://nginx.org/download/nginx-${NGINX_VERSION}.tar.gz"; \
    curl -fsSL -o geoip2.tar.gz "https://codeload.github.com/leev/ngx_http_geoip2_module/tar.gz/refs/tags/${GEOIP2_VERSION}"; \
    tar -xzf nginx.tar.gz; tar -xzf geoip2.tar.gz; \
    cd "nginx-${NGINX_VERSION}"; \
    ./configure --with-compat --add-dynamic-module="../ngx_http_geoip2_module-${GEOIP2_VERSION}"; \
    make modules; \
    cp objs/ngx_http_geoip2_module.so /usr/lib/nginx/modules/; \
    cd /; rm -rf /tmp/build; \
    apt-get purge -y build-essential libmaxminddb-dev libpcre2-dev libssl-dev zlib1g-dev; \
    apt-get autoremove -y; \
    apt-get install -y --no-install-recommends libmaxminddb0; \
    rm -rf /var/lib/apt/lists/*
```

:::

2、在同一目录执行构建命令（需要访问 Docker Hub 拉取官方镜像；无法直连时先为 Docker 配置镜像加速或代理）：
```bash
docker pull uozi/nginx-ui:latest
docker build -t nginx-ui-geoip2:latest .
```
Dockerfile 会自动读取基础镜像中的 Nginx 版本并编译对应版本的模块；以后官方镜像更新（Nginx 版本变化）时重新执行 `docker build` 即可。

#### 1.2 创建数据目录

首次启动前 `/srv/nginx-ui/nginx` 必须是**空目录**，容器首次启动会将默认配置模板（包括 `conf.d/nginx-ui.conf` 和 `modules` 软链接）复制到该目录。

在宿主机执行：
```bash
mkdir -p /srv/nginx-ui/nginx /srv/nginx-ui/nginx-ui /srv/nginx-ui/www
```

#### 1.3 编写 Docker Compose 配置

本教程默认使用 Docker Compose（`docker compose` 命令）部署，镜像使用 1.1 节构建的 `nginx-ui-geoip2:latest`。创建 `/srv/nginx-ui/docker-compose.yml`，内容如下：
```yaml
services:
  nginx-ui:
    image: nginx-ui-geoip2:latest
    container_name: nginx-ui
    restart: always
    environment:
      - TZ=Asia/Shanghai
    volumes:
      - /srv/nginx-ui/nginx:/etc/nginx
      - /srv/nginx-ui/nginx-ui:/etc/nginx-ui
      - /srv/nginx-ui/www:/var/www
      - /var/run/docker.sock:/var/run/docker.sock
    ports:
      - "18080:80"
      - "31847:443"
```

端口和目录说明：

- `18080:80`：把容器 80 端口（Nginx-UI 面板）映射到宿主机 18080，浏览器访问面板用 `http://<NAS的IP>:18080`；
- `31847:443`：把容器 443 端口（Nginx 业务站点）映射到宿主机 31847。31847 是示例外网端口，按「开始前必读」改为实际使用的端口；容器内的 Nginx 始终监听 443，**不需要修改配置文件里的监听端口**。如果可以使用 443 端口，也可以改为 `443:443`；宿主机端口被占用时更换其他高位端口；
- `/srv/nginx-ui/nginx:/etc/nginx`：保存 Nginx 配置、站点和证书（容器内对应 `/etc/nginx`）；
- `/srv/nginx-ui/nginx-ui:/etc/nginx-ui`：保存 Nginx-UI 配置、数据库和 GeoLite 数据库（容器内对应 `/etc/nginx-ui`）；
- `/srv/nginx-ui/www:/var/www`：用于放置静态文件，可选；
- `/var/run/docker.sock:/var/run/docker.sock`：官方镜像的安装自检要求挂载该 Docker 套接字，用于面板的容器相关功能。挂载该套接字相当于将宿主机 Docker 的控制权交给容器（等同于 root 权限）；如果不挂载，删除该行并在 `environment` 中添加 `- NGINX_UI_IGNORE_DOCKER_SOCKET=true`，同样可以通过安装自检。

::: details 使用 docker run 启动（点击展开）

不使用 Docker Compose 时，可以用下面的命令代替 1.3 节和 1.4 节（与 Docker Compose 方式二选一，不要重复执行）：

```bash
docker run -dit \
  --name=nginx-ui \
  --restart=always \
  -e TZ=Asia/Shanghai \
  -v /srv/nginx-ui/nginx:/etc/nginx \
  -v /srv/nginx-ui/nginx-ui:/etc/nginx-ui \
  -v /srv/nginx-ui/www:/var/www \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -p 18080:80 \
  -p 31847:443 \
  nginx-ui-geoip2:latest
```

:::

#### 1.4 启动容器并获取安装密钥

1、启动容器：
```bash
docker compose -f /srv/nginx-ui/docker-compose.yml up -d
```

2、查看一次性安装密钥：
```bash
cat /srv/nginx-ui/nginx-ui/.install_secret
```
也可以执行 `docker exec nginx-ui cat /etc/nginx-ui/.install_secret` 查看；安装完成后密钥文件会被自动删除。

### 2. 面板初始化与数据库

#### 2.1 初始化并登录 Nginx-UI

浏览器访问 `http://<NAS的IP>:18080/`，页面会自动跳转到安装页面：

1、输入 1.4 节获取的安装密钥，点击「验证密钥」；

2、等待系统自检完成，点击「下一步」。自检中的 HTTPS 提示只是提醒面板当前使用 HTTP，不影响继续安装；如果提示「不存在 Docker Socket」，请检查启动命令是否挂载了 Docker 套接字，或是否添加了 `NGINX_UI_IGNORE_DOCKER_SOCKET=true`；

3、填写邮箱、用户名、密码；「对所有用户强制启用 MFA」默认开启（推荐保持开启），点击「安装」；

4、安装完成后进入登录页，用刚创建的账号登录面板。页面右上角的语言下拉框可切换为简体中文。

#### 2.2 下载 GeoLite2 数据库

GeoLite2 是 MaxMind 提供的免费 IP 地址定位数据库，其中 GeoLite2-City 同时包含国家代码和省份（一级行政区）代码。新版 Nginx UI 可直接下载，无需注册 MaxMind 账号。

1、登录 Nginx UI，点击左侧菜单「偏好设置」，再点击偏好设置页左侧列表底部的「GeoLite」。

2、在「GeoLite2 数据库」区域点击「下载 GeoLite2 数据库」，等待下载和解压进度完成，页面显示「GeoLite2 数据库已安装」即下载成功。
![image](./nginx-foreign-ip-block001.png)
![image](./nginx-foreign-ip-block002.png)

数据库保存在宿主机 `/srv/nginx-ui/nginx-ui/GeoLite2-City.mmdb`，在容器内路径为 `/etc/nginx-ui/GeoLite2-City.mmdb`。

::: details 扩展说明：数据库文件位置与手动安装（点击展开）

下载的数据库文件位于与 `app.ini` 同目录的 `/etc/nginx-ui/GeoLite2-City.mmdb`，对应宿主机 `/srv/nginx-ui/nginx-ui/GeoLite2-City.mmdb`。如无法在线下载，也可手动将 `GeoLite2-City.mmdb` 放置到宿主机 `/srv/nginx-ui/nginx-ui/` 目录，面板同样可识别。

:::

3、确认数据库文件已经生成：
```bash
docker exec nginx-ui ls -lh /etc/nginx-ui/GeoLite2-City.mmdb
```
能看到大约 60 MiB 的 `GeoLite2-City.mmdb` 即可；后续替换 `nginx.conf` 时 `nginx -t` 通过也说明数据库可正常读取。

### 3. 访问控制配置

#### 3.1 生成默认拒绝站点证书并配置模块加载

`nginx.conf` 中有一个带 `default_server` 的默认拒绝站点（443 端口），它使用一张自签名证书完成握手；同时需要创建模块加载配置文件。在**宿主机**执行：
```bash
mkdir -p /srv/nginx-ui/nginx/ssl /srv/nginx-ui/nginx/modules-enabled
openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
  -keyout /srv/nginx-ui/nginx/ssl/self-signed.key \
  -out /srv/nginx-ui/nginx/ssl/self-signed.crt \
  -subj "/CN=self-signed"
echo 'load_module modules/ngx_http_geoip2_module.so;' > /srv/nginx-ui/nginx/modules-enabled/geoip2.conf
```

`/srv/nginx-ui/nginx` 挂载到容器 `/etc/nginx`，所以 `nginx.conf` 中默认拒绝站点的证书路径 `/etc/nginx/ssl/self-signed.crt` 和 `/etc/nginx/ssl/self-signed.key` 不需要改。`modules-enabled/geoip2.conf` 会被 `nginx.conf` 中的 `include /etc/nginx/modules-enabled/*.conf;` 加载，用来启用编译好的 GeoIP2 模块。缓存目录 `/var/cache/nginx/proxy` 由容器内 Nginx 启动时自动创建，不需要提前在宿主机创建。

**默认拒绝站点的作用**：未配置该站点时，当访问的域名未匹配任何 `server_name`（例如域名配置了泛解析，用户访问任意不存在的子域名，或直接通过服务器 IP 访问 HTTPS）时，Nginx 会将该请求交给该端口上的第一个 server 块（通常为某个业务站点）处理，请求将被直接转发至该服务。配置带 `default_server` 的默认拒绝站点后，所有未匹配到站名的请求均由该站点先使用自签名证书完成 TLS 握手，然后返回 444 直接断开连接，不会进入任何业务站点。同时可避免直接访问 IP 或通过随机域名扫描时暴露真实站点的证书、域名和页面，降低被探测及误路由至某个后台的风险。

该自签名证书仅用于默认拒绝站点完成握手，浏览器不会信任该证书；它仅用于接收未匹配任何业务域名的请求，不代表业务站点的证书。

#### 3.2 替换 nginx.conf 配置文件

1、在面板中操作前建议先在宿主机备份原配置：
```bash
cp /srv/nginx-ui/nginx/nginx.conf /srv/nginx-ui/nginx/nginx.conf.bak
```

2、用下面的 Docker 版配置替换 `nginx.conf`（宿主机路径 `/srv/nginx-ui/nginx/nginx.conf`，容器内路径 `/etc/nginx/nginx.conf`）。推荐在 Nginx UI 中操作：左侧菜单「配置管理」→ 打开 `nginx.conf` → 粘贴配置 → 点击「检查」测试配置 → 点击「保存」。**在 Nginx UI 中保存配置后，面板会自动重载 Nginx 使配置生效，不需要再手动执行重载命令**；只有直接在宿主机上编辑文件时，才需要按 4.1 节的命令重载。
![image](./nginx-foreign-ip-block003.png)

3、Docker 版配置已经按官方镜像做好以下固定适配（不需要再改，了解即可）：
- `user nginx;`：官方镜像默认以 `nginx` 用户运行 worker，镜像中代理临时目录 `/var/cache/nginx/proxy_temp` 也属于 `nginx` 用户；如果改成 `www-data`，较大的代理响应写临时文件时会报 `Permission denied`，表现为 Nginx UI 面板页面空白或资源加载不完整；
- `geoip2 /etc/nginx-ui/GeoLite2-City.mmdb`：读取容器内由 Nginx UI 下载的数据库；
- 默认拒绝站点同时监听 IPv4 和 IPv6 的 443 端口（`listen 443 ssl default_server;` 与 `listen [::]:443 ssl default_server;`）：Docker 端口映射（如 `-p 31847:443`）会把流量转发到容器的 IPv4 地址，而 Nginx 的 `listen [::]:443` 默认只接受 IPv6 连接，因此必须保留 IPv4 监听；
- 保留 `include /etc/nginx/conf.d/*.conf;`：官方镜像通过 `conf.d/nginx-ui.conf` 提供面板 80 端口的反向代理，删除它会导致 `http://<NAS的IP>:18080` 无法访问面板；
- 模块已经通过 `/etc/nginx/modules-enabled/geoip2.conf` 加载，`nginx.conf` 中保持 `include /etc/nginx/modules-enabled/*.conf;` 即可。

4、修改内网 IP 网段。配置中 `geo $is_lan` 的 `192.168.1.0/24` 是示例网段，请改成你的实际内网网段。内网 IP 永远允许访问，也不计入限速：
```nginx
    # 内网（永远允许）—— 仅信任实际网段，避免过度放行
    geo $is_lan {
        default 0;

        # 本机回环
        127.0.0.1/32 1;
        ::1/128      1;

        # 实际局域网段
        192.168.1.0/24 1;  # ★ 需修改：改为你的内网网段
    }
```

::: details 扩展说明：在 NAS 宿主机本机访问映射端口时的来源 IP（点击展开）

局域网中的其他设备通过宿主机映射端口访问时，容器看到的来源 IP 仍是设备原来的局域网 IP，`$is_lan` 按实际局域网网段填写即可。如果是在 NAS 宿主机本机通过映射端口访问，来源地址会显示为 Docker 网桥网关（默认 `172.17.0.1`）；如果希望 NAS 本机也被识别为内网，可以在 `nginx.conf` 的 `geo $is_lan` 中增加 Docker 网桥网段，例如默认 bridge 网络添加 `172.17.0.0/16 1;`（实际网段可用 `docker network inspect bridge` 查看，自定义网络按实际网段填写）。

:::

5、选择访问控制模式。`map "" $access_mode` 决定访问控制模式。**配置文件中 `default` 有多处，切换模式只改下面用 `########## ◆ 只改这里 ↓↓↓ ##########` 框起来的这一处 `default`，其余 `default` 一律不要动**：

- `default 0;`：宽松模式，全中国 IP（含港澳台）均可访问；
- `default 1;`：严格模式，非内网时只允许下方省份白名单中的 IP 访问。

严格模式下，在省份白名单 `map $geoip2_data_subdivisions_0_iso_code $is_allowed_province` 中按 `省份代码 1;` 的格式添加或注释省份即可，配置默认只开放了广东（`GD 1;`），常用省份代码见配置中的注释。在 Nginx UI 中修改并保存后会自动重载 Nginx 生效；如果在宿主机直接改文件，按 4.1 节的命令重载。

**限制来源 IP 的作用**：家庭 NAS 暴露至公网后，主要面临来自境外的自动化扫描和密码暴力破解。GeoIP 过滤在请求到达业务站点和后端之前即返回 444 断开连接，扫描器无法获取登录页、服务版本和报错信息，从而难以继续探测和爆破；该机制仅用于缩小暴露面，不能替代登录验证，各服务仍须启用强密码和两步验证。

6、完整 `nginx.conf` 配置参数：

::: details nginx.conf 完整配置（Docker 版，点击展开）

```nginx
user nginx;
worker_processes auto;
worker_rlimit_nofile 4096;

# 优雅关闭超时（避免 WebSocket 长连接阻塞 reload）
worker_shutdown_timeout 30s;

pid /run/nginx.pid;

error_log /var/log/nginx/error.log warn;

include /etc/nginx/modules-enabled/*.conf;

events {
    worker_connections 2048;
    multi_accept on;
}

http {
    charset utf-8;

    # =========================
    # 基础性能
    # =========================
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;

    keepalive_timeout 65s 20s;
    keepalive_requests 1000;

    client_header_timeout 10s;
    client_body_timeout 60s;
    send_timeout 60s;

    server_tokens off;
    log_not_found on;
    types_hash_max_size 2048;

    # =========================
    # 缓冲区控制（防大 header 注入 + 内存型 DoS）
    # =========================
    client_body_buffer_size 16k;
    client_header_buffer_size 2k;
    large_client_header_buffers 4 8k;

    # =========================
    # MIME
    # =========================
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # =========================
    # 上传限制（全局严格）
    # =========================
    client_max_body_size 16m;

    # =========================
    # 日志（使用 nginx 内置 combined 格式）
    # =========================
    access_log /var/log/nginx/access.log;

    # =========================
    # GeoIP2（必须 City）
    # =========================
    geoip2 /etc/nginx-ui/GeoLite2-City.mmdb {
        auto_reload 5m;
        $geoip2_data_country_code country iso_code;
        $geoip2_data_subdivisions_0_iso_code subdivisions 0 iso_code;
    }

    # =========================
    # 访问控制（核心）
    # =========================

    # ==========================================
    # 访问控制模式切换
    #
    # 改完在 Nginx-UI 中保存会自动重载生效；直接改文件时执行 docker exec nginx-ui nginx -t && docker exec nginx-ui nginx -s reload
    #
    #   default 0 → 宽松模式：全中国 IP 均可访问（含港澳台）
    #   default 1 → 严格模式：仅允许下方省份白名单中的 IP 访问
    #
    # 当前：宽松模式：全中国 IP 均可访问（含港澳台）
    #
    # 注意：本文件中有多处 default，切换模式只改下方
    # ◆ 框内的 default，其余 default 一律不要动。
    # ==========================================
    ########## ◆ 只改这里 ↓↓↓ ##########
    map "" $access_mode {
        default 0;    # ◆ 只改这个值：0 = 宽松模式，1 = 严格模式
    }
    ########## ◆ 只改这里 ↑↑↑ ##########

    # 内网（永远允许）—— 仅信任实际网段，避免过度放行
    geo $is_lan {
        default 0;

        # 本机回环
        127.0.0.1/32 1;
        ::1/128      1;

        # 实际局域网段
        192.168.1.0/24 1;  # ★ 需修改：改为你的内网网段
    }

    # 国家
    map $geoip2_data_country_code $is_cn {
        default 0;
        CN 1;
    }

    # ==========================================
    # 省份白名单（严格模式下生效）
    #
    # 格式：省份代码 1;   （注意：代码后跟一个空格，再跟 1 和分号）
    #
    # 添加省份：在下面照格式新增一行即可。例如开放北京：BJ 1;
    # 删除省份：在对应行前面加 # 注释掉即可。
    #
    # 改完在 Nginx-UI 中保存会自动重载生效；直接改文件时执行 docker exec nginx-ui nginx -t && docker exec nginx-ui nginx -s reload。
    #
    # 常用省份代码速查：
    #   GD = 广东    BJ = 北京    SH = 上海    ZJ = 浙江
    #   JS = 江苏    SC = 四川    FJ = 福建    SD = 山东
    #   HB = 湖北    HN = 湖南    CQ = 重庆    TJ = 天津
    # ==========================================
    map $geoip2_data_subdivisions_0_iso_code $is_allowed_province {
        default 0;
        GD 1;   # 广东  # ☆ 按需修改：增删省份（严格模式下生效）
    }

    # 最终访问判定
    map "$access_mode:$is_lan:$is_cn:$is_allowed_province" $allow_flag {
        default 0;

        # 内网永远允许
        ~^.:1:.* 1;

        # 模式0：中国IP模式（非内网时允许中国IP访问）
        ~^0:0:1:.* 1;

        # 模式1：指定省份模式（非内网时仅允许指定省份访问）
        ~^1:0:1:1 1;
    }

    # 转换为阻断标志
    map $allow_flag $block {
        1 0;
        0 1;
    }

    # =========================
    # 限速（供 server 使用）
    # =========================

    # 内网跳过限速（key 为空时 nginx 不计数）
    map $is_lan $limit_key {
        0 $binary_remote_addr;
        1 "";
    }

    # zone 定义（各 server.conf 按需引用）
    #   addr_limit  — 通用页面请求（10r/s）
    #   api_limit   — API 接口（30r/s），如 Immich / Vaultwarden API
    #   login_limit — 登录 / 认证端点（5r/m），防暴力破解
    limit_req_zone  $limit_key zone=addr_limit:10m  rate=10r/s;
    limit_req_zone  $limit_key zone=api_limit:10m   rate=30r/s;
    limit_req_zone  $limit_key zone=login_limit:10m rate=5r/m;
    limit_conn_zone $limit_key zone=conn_limit:10m;

    # 限速触发时返回 429 而非默认 503
    limit_req_status  429;
    limit_conn_status 429;
    limit_req_log_level  warn;
    limit_conn_log_level warn;

    # =========================
    # WebSocket
    # =========================
    map $http_upgrade $connection_upgrade {
        default upgrade;
        "" "";
    }

    # =========================
    # 安全头（精简有效版）
    # =========================
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "interest-cohort=(), camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Robots-Tag "noindex, nofollow, nosnippet, noarchive" always;

    # =========================
    # Gzip
    # =========================
    gzip on;
    gzip_min_length 1k;
    gzip_comp_level 5;
    # 注意：gzip_proxied any 对含 CSRF token 的 HTTPS 响应存在 BREACH 风险，
    # 如果业务涉及敏感 token 压缩传输，请在对应 location 关闭 gzip。
    gzip_proxied any;
    gzip_types text/plain text/css application/json application/javascript
               application/xml application/xml+rss application/atom+xml
               image/svg+xml font/opentype;
    gzip_vary on;

    # =========================
    # 反向代理全局默认（各 server.conf 可覆盖）
    # 注意：proxy_set_header 不在此设置，因为 Nginx 的继承规则
    # 会导致子级任意一条 proxy_set_header 覆盖父级全部定义。
    # 请在每个 server.conf 中显式声明所需的 proxy_set_header。
    # =========================
    proxy_http_version 1.1;
    proxy_connect_timeout 60s;
    proxy_send_timeout    60s;
    proxy_read_timeout    60s;
    proxy_buffering       on;
    proxy_buffer_size     4k;
    proxy_buffers         8 16k;
    proxy_busy_buffers_size 32k;
    proxy_request_buffering on;
    proxy_headers_hash_max_size    512;
    proxy_headers_hash_bucket_size 128;
    proxy_hide_header X-Powered-By;
    proxy_hide_header Server;
    proxy_hide_header X-AspNet-Version;

    # =========================
    # 代理缓存（可选，各 server.conf 按需启用）
    # 用法：proxy_cache proxy_cache; proxy_cache_valid 200 1h;
    # =========================
    proxy_cache_path /var/cache/nginx/proxy levels=1:2
                     keys_zone=proxy_cache:10m inactive=7d
                     max_size=1g use_temp_path=off;

    # =========================
    # SSL（TLS 1.2 + TLS 1.3，OpenSSL 3.5+）
    # =========================
    ssl_protocols TLSv1.2 TLSv1.3;

    # TLS 1.3 密码套件由 OpenSSL 自动管理，此处仅配置 TLS 1.2 使用的 ECDHE 套件
    ssl_ciphers 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';

    ssl_prefer_server_ciphers on;

    # X25519MLKEM768 是混合后量子密钥交换（经典 X25519 + ML-KEM-768），需要 OpenSSL 3.5 及以上（Debian 13+）；
    # 如果服务器上的 OpenSSL 低于 3.5，删除开头的 X25519MLKEM768: 即可
    ssl_ecdh_curve X25519MLKEM768:X25519:secp384r1:secp256r1;

    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 4h;
    ssl_session_tickets off;

    # =========================
    # 默认拒绝（443）
    # =========================
    server {
        # Docker 部署固定监听 443：外网端口由 docker run 的 -p 宿主机端口:443 决定
        listen 443 ssl default_server;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
        listen [::]:443 ssl default_server;  # 监听 IPv6
        http2 on;
        server_name _;

        ssl_certificate /etc/nginx/ssl/self-signed.crt;
        ssl_certificate_key /etc/nginx/ssl/self-signed.key;

        # 限速：防止扫描和暴力探测
        limit_conn conn_limit 10;
        limit_req zone=addr_limit burst=5 nodelay;

        # 拒绝所有未匹配请求
        return 444;
    }

    # =========================
    # 引入站点
    # =========================
    include /etc/nginx/conf.d/*.conf;
    include /etc/nginx/sites-enabled/*;
}

stream {
    include /etc/nginx/streams-enabled/*;
}
```

:::

::: details 扩展说明：限速区域、默认拒绝站点与端口说明（点击展开）

配置中还定义了 `addr_limit`（通用页面 10r/s）、`api_limit`（API 接口 30r/s）、`login_limit`（登录认证 5r/m）和 `conn_limit` 连接数四个限速区域，供各站点的 `server.conf` 按需引用；触发限速返回 429。Docker 版的默认拒绝站点同时监听 IPv4 和 IPv6 的 443 端口；容器内端口固定为 443，外网访问端口由启动容器时的 `-p 宿主机端口:443` 决定，不需要修改配置中的监听端口。

:::

#### 3.3 配置站点 server.conf

下面提供五个反向代理配置示例，请根据实际服务选择对应模板：

| 模板 | 适用服务 |
|---|---|
| 示例一：通用反向代理 | 任意普通 Web 服务（不确定选哪个就用这个） |
| 示例二：群晖 DSM | 群晖 DSM（HTTPS 5001 端口） |
| 示例三：Jellyfin | Jellyfin 流媒体 |
| 示例四：Vaultwarden | Vaultwarden 密码管理器 |
| 示例五：Immich | Immich 照片管理 |

1、在 Nginx UI 中添加或编辑站点：左侧「网站管理 → 站点列表」→ 点击右上角「添加」新建站点，或点击已有站点的「编辑」→ 打开右上角「高级模式」→ 粘贴对应模板并修改 → 点击「保存」。也可直接将配置保存为宿主机 `/srv/nginx-ui/nginx/sites-enabled/` 目录下的 `.conf` 文件（容器内路径 `/etc/nginx/sites-enabled/`）。
![image](./nginx-foreign-ip-block004.png)
![image](./nginx-foreign-ip-block005.png)

每个示例都通过 `if ($block)` 引用 `nginx.conf` 中的阻断标志：`$block` 为 `1`（非内网且不在允许范围）时直接返回 444 断开连接。Docker 版的五个示例都同时监听 IPv4 和 IPv6 的 443 端口（`listen 443 ssl;` 与 `listen [::]:443 ssl;`），必须保留 IPv4 监听；站点中的 `listen` 端口固定为 443，请勿修改为宿主机映射端口 31847；外网访问端口由 Docker Compose 的 `ports`（或 `docker run` 的 `-p 宿主机端口:443`）决定。

2、从下面五个示例中复制你需要的配置（点击展开）：

::: details 示例一：通用反向代理（app.example.com）

```nginx
server {
    listen 443 ssl;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
    listen [::]:443 ssl;  # 监听 IPv6
    http2 on;
    server_name app.example.com;  # ★ 需修改：改为你的域名

    # =========================
    # SSL 证书
    # =========================
    ssl_certificate /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
    ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径

    # =========================
    # 访问控制（引用 nginx.conf 中的 $block）
    # =========================
    if ($block) {
        return 444;
    }

    # =========================
    # 安全头（需要 CSP，必须重新声明全部安全头）
    # Nginx add_header 继承规则：子级任一 add_header 覆盖父级全部
    # =========================
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "interest-cohort=(), camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Robots-Tag "noindex, nofollow, nosnippet, noarchive" always;
    add_header Content-Security-Policy "default-src 'self' http: https: ws: wss: data: blob: 'unsafe-inline'; frame-ancestors 'self';" always;  # ☆ 按需：个别服务加 CSP 会异常，可删除本行

    # =========================
    # 上传限制
    # =========================
    client_max_body_size 16m;  # ☆ 按需修改：后端上传需求更大时调大，或设为 0 不限制

    # =========================
    # 限速
    # =========================
    limit_conn conn_limit 60;

    # =========================
    # ACME 证书验证
    # =========================
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:9180;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # 主代理（HTTP + WebSocket）
    # =========================
    location / {
        proxy_pass http://192.168.1.20:8080;  # ★ 需修改：改为你的后端服务地址

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```

:::

::: details 示例二：群晖 DSM 反向代理（dsm.example.com）

```nginx
server {
    listen 443 ssl;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
    listen [::]:443 ssl;  # 监听 IPv6
    http2 on;
    server_name dsm.example.com;  # ★ 需修改：改为你的域名

    # =========================
    # SSL 证书（Let's Encrypt）
    # =========================
    ssl_certificate /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
    ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径

    # =========================
    # 访问控制（引用 nginx.conf 中的 $block）
    # =========================
    if ($block) {
        return 444;
    }

    # =========================
    # 日志（combined 格式）
    # =========================
    # access_log /var/log/nginx/dsm_access.log combined;

    # =========================
    # DSM 文件管理需要无限制上传，覆盖全局 16m
    # =========================
    client_max_body_size 0;
    proxy_request_buffering off;

    # =========================
    # 限速（仅连接数限制，登录接口单独限速）
    # DSM 单页加载请求量大，不适用 addr_limit
    # =========================
    limit_conn conn_limit 150;

    # =========================
    # ACME 证书验证
    # =========================
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:9180;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # DSM 登录接口加强限速（防暴力破解）
    # =========================
    location /webman/login.cgi {
        limit_req zone=login_limit burst=3 nodelay;

        proxy_pass https://192.168.1.10:5001;  # ★ 需修改：改为 DSM 后端地址
        proxy_ssl_verify off;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # 主代理
    # =========================
    location / {
        proxy_pass https://192.168.1.10:5001;  # ★ 需修改：改为 DSM 后端地址

        # 后端 DSM 使用自签名证书，跳过验证
        proxy_ssl_verify off;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # DSM 长操作（文件复制/移动/解压等）需要更长超时
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}
```

:::

::: details 示例三：Jellyfin 反向代理（je.example.com）

```nginx
server {
    listen 443 ssl;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
    listen [::]:443 ssl;  # 监听 IPv6
    http2 on;
    server_name je.example.com;  # ★ 需修改：改为你的域名

    # =========================
    # SSL 证书（Let's Encrypt）
    # =========================
    ssl_certificate     /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
    ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径

    # =========================
    # 访问控制（引用 nginx.conf 中的 $block）
    # =========================
    if ($block) {
        return 444;
    }

    # =========================
    # 日志（combined 格式）
    # =========================
    # access_log /var/log/nginx/je_access.log combined;

    # =========================
    # 安全头（需要 CSP，必须重新声明全部安全头）
    # Nginx add_header 继承规则：子级任一 add_header 覆盖父级全部
    # =========================
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "interest-cohort=(), camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Robots-Tag "noindex, nofollow, nosnippet, noarchive" always;
    add_header Content-Security-Policy "default-src 'self' http: https: ws: wss: data: blob: 'unsafe-inline'; frame-ancestors 'self';" always;

    # =========================
    # 限速
    # =========================
    limit_conn conn_limit 150;

    # =========================
    # ACME 证书验证
    # =========================
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:9180;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # 主代理（流媒体 + WebSocket，适配 10.9.x+）
    # =========================
    location / {
        proxy_pass http://192.168.1.11:8096;  # ★ 需修改：改为 Jellyfin 后端地址

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Protocol $scheme;
        proxy_set_header X-Forwarded-Host $http_host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # 流媒体播放：关闭缓冲，避免卡顿
        proxy_buffering off;

        # 长时间播放需要更长超时
        proxy_read_timeout 3600s;
        proxy_send_timeout 600s;
    }
}
```

:::

::: details 示例四：Vaultwarden 反向代理（vw.example.com）

```nginx
# =========================
# Vaultwarden 后端连接池（长连接复用，减少握手开销）
# =========================
upstream vaultwarden_backend {
    zone vaultwarden_backend 64k;
    server 192.168.1.11:3380;  # ★ 需修改：改为 Vaultwarden 后端地址
    keepalive 2;
}

server {
    listen 443 ssl;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
    listen [::]:443 ssl;  # 监听 IPv6
    http2 on;
    server_name vw.example.com;  # ★ 需修改：改为你的域名

    # =========================
    # SSL 证书（Let's Encrypt）
    # =========================
    ssl_certificate /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
    ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径

    # =========================
    # 访问控制（引用 nginx.conf 中的 $block）
    # =========================
    if ($block) {
        return 444;
    }

    # =========================
    # 日志（combined 格式）
    # =========================
    # access_log /var/log/nginx/vw_access.log combined;

    # =========================
    # 安全头（Vaultwarden 需要严格 CSP，必须重新声明全部安全头）
    # =========================
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "same-origin" always;
    add_header Permissions-Policy "interest-cohort=(), camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Robots-Tag "noindex, nofollow, nosnippet, noarchive" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://haveibeenpwned.com; connect-src 'self' wss: https://api.pwnedpasswords.com; frame-ancestors 'none';" always;

    # =========================
    # 上传限制
    # 纯文字密码库的同步和导入体积很小，沿用 nginx.conf 全局的 16m 即可；
    # 如需使用附件或 Send 发送文件，再取消下面一行注释并按需调大（如 128m）
    # =========================
    # client_max_body_size 128m;  # ☆ 按需：使用附件或 Send 时取消注释并按需调大

    # =========================
    # 限速
    # =========================
    limit_conn conn_limit 30;

    # =========================
    # 密码管理器关闭 gzip，防范 BREACH 攻击
    # =========================
    gzip off;

    # =========================
    # ACME 证书验证
    # =========================
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:9180;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # 管理面板（额外限速 + 仅内网访问）
    # =========================
    location /admin {
        # 仅允许内网访问管理面板（与 geo $is_lan 保持一致）
        allow 127.0.0.1;
        allow ::1;
        allow 192.168.1.0/24;  # ★ 需修改：与 nginx.conf 的 $is_lan 网段保持一致
        deny all;

        limit_req zone=login_limit burst=3 nodelay;

        proxy_pass http://vaultwarden_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
    }

    # =========================
    # 登录 / 认证 API（防暴力破解）
    # =========================
    location /identity/connect/token {
        limit_req zone=login_limit burst=5 nodelay;

        proxy_pass http://vaultwarden_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
    }

    # =========================
    # API 接口
    # =========================
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;

        proxy_pass http://vaultwarden_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";

        # 密码库导入 / 附件上传等长时间操作
        proxy_read_timeout 300s;
    }

    # =========================
    # WebSocket（实时同步推送）
    # =========================
    location /notifications/hub {
        proxy_pass http://vaultwarden_backend;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        proxy_read_timeout 3600s;
    }

    # =========================
    # 主代理
    # =========================
    location / {
        proxy_pass http://vaultwarden_backend;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";

        # 密码库导入 / 附件上传等长时间操作
        proxy_read_timeout 300s;
    }
}
```

:::

::: details 示例五：Immich 反向代理（imm.example.com）

```nginx
server {
    listen 443 ssl;  # 监听 IPv4（Docker 端口映射转发到容器 IPv4，必须保留）
    listen [::]:443 ssl;  # 监听 IPv6
    http2 on;
    server_name imm.example.com;  # ★ 需修改：改为你的域名

    # =========================
    # SSL 证书（Let's Encrypt）
    # =========================
    ssl_certificate /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
    ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径

    # =========================
    # 访问控制（引用 nginx.conf 中的 $block）
    # =========================
    if ($block) {
        return 444;
    }

    # =========================
    # 日志（combined 格式）
    # =========================
    # access_log /var/log/nginx/imm_access.log combined;

    # =========================
    # Immich 照片上传 / 下载优化
    # =========================
    client_max_body_size 0;
    proxy_request_buffering off;
    client_body_buffer_size 1024k;   # 提升上传速度（Immich 官方建议）
    send_timeout 600s;               # 大文件下载响应超时
    proxy_redirect off;              # Immich 官方建议

    # =========================
    # 限速
    # =========================
    limit_conn conn_limit 150;

    # =========================
    # ACME 证书验证
    # =========================
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:9180;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # =========================
    # API 接口（含 WebSocket + 限速）
    # Immich Socket.IO WebSocket 默认路径 /api/socket.io/
    # 因此 /api/ location 必须支持 WebSocket 升级
    # =========================
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;

        proxy_pass http://192.168.1.11:2283;  # ★ 需修改：改为 Immich 后端地址
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # 大文件上传超时
        proxy_read_timeout 600s;
        proxy_send_timeout 600s;
    }

    # =========================
    # 静态资源缓存（Immich 管理面板 / 缩略图）
    # =========================
    location /_immich/ {
        proxy_pass http://192.168.1.11:2283;  # ★ 需修改：改为 Immich 后端地址
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_cache proxy_cache;
        proxy_cache_valid 200 30m;
        proxy_cache_key "$scheme$request_method$host$request_uri$is_args$args";
    }

    # =========================
    # 主代理
    # =========================
    location / {
        proxy_pass http://192.168.1.11:2283;  # ★ 需修改：改为 Immich 后端地址

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;

        # 大文件上传 / 下载：关闭缓冲，避免卡顿和磁盘临时文件写入
        proxy_buffering off;

        # 大文件上传需要更长超时
        proxy_read_timeout 600s;
        proxy_send_timeout 600s;
    }
}
```

:::

3、修改模板中用 `★` 标注的必改项（没有标注的内容照抄即可）：

- **域名**：把 `server_name` 改为你的域名：
```nginx
server_name dsm.example.com;  # ★ 需修改：改为你的域名
```
- **SSL 证书路径**：把 `ssl_certificate` 和 `ssl_certificate_key` 改为你的证书与私钥路径。也可以在 Nginx UI 的「网站管理 → 站点列表 → 编辑站点」中查看证书状态，点击「更改证书」替换证书，或点击「生成自签名证书」：
![image](./nginx-foreign-ip-block006.png)
```nginx
ssl_certificate /etc/nginx/ssl/*.example.com_example.com_EC256/fullchain.cer;  # ★ 需修改：改为你的证书路径
ssl_certificate_key /etc/nginx/ssl/*.example.com_example.com_EC256/private.key;  # ★ 需修改：改为你的私钥路径
```
  注意：证书路径为**容器内路径** `/etc/nginx/ssl/...`，实际文件位于宿主机 `/srv/nginx-ui/nginx/ssl/...`，在面板中生成或上传的证书也会保存在该目录，容器重建后不会丢失。3.1 节生成的自签名证书仅用于默认拒绝站点，**真实业务站点必须使用受浏览器信任的证书（如 Let's Encrypt）**，否则浏览器会显示证书警告，也无法防范中间人攻击。
- **后端服务地址**：把 `proxy_pass` 改为你的后端地址（示例四填写在 `upstream` 的 `server` 行）：
```nginx
# 示例一：通用反向代理
proxy_pass http://192.168.1.20:8080;
# 示例二：群晖 DSM（HTTPS，5001 端口）
proxy_pass https://192.168.1.10:5001;
# 示例三：Jellyfin
proxy_pass http://192.168.1.11:8096;
# 示例五：Immich（/api/、/_immich/、/ 三个 location 填同一个后端地址）
proxy_pass http://192.168.1.11:2283;
```
示例四的地址写在 `upstream vaultwarden_backend` 中：
```nginx
upstream vaultwarden_backend {
    zone vaultwarden_backend 64k;
    server 192.168.1.11:3380;  # ★ 需修改：改为 Vaultwarden 后端地址
    keepalive 2;
}
```

4、按需调整模板中用 `☆` 标注的可选项（未修改时不影响正常使用）：

- **外网访问端口**：站点中的 `listen` 保持 443，请勿修改；需要更换外网端口时，修改 Docker Compose 的 `ports`（或 `docker run` 的 `-p 宿主机端口:443`）和访问地址。
- **上传大小**：通用示例的 `client_max_body_size 16m;`，后端上传需求更大时可调大，或设为 `0` 不限制；如无大文件上传需求，保持 `16m` 即可。示例四（Vaultwarden）默认沿用全局 `16m`，只有需要启用附件或 Send 发文件时才取消注释并调大。
- **CSP**：示例一、示例三、示例四声明了 `Content-Security-Policy`，如对应服务页面显示异常，删除该 server 块中的 `Content-Security-Policy` 一行即可（这些示例重新声明了全部安全头，删除 CSP 不影响其余安全头）。示例二（群晖 DSM）启用 CSP 会导致页面异常，请勿添加；示例五（Immich）同样没有声明 CSP，直接继承全局安全头即可。
- **内网网段一致性**：示例四 `/admin` 的 `allow 192.168.1.0/24;` 中的网段要与 `nginx.conf` 中 `geo $is_lan` 的网段保持一致。

### 4. 生效与验证

#### 4.1 生效并验证

1、确认配置已生效。在 Nginx-UI 中保存 `nginx.conf` 或站点配置后，面板会自动测试并重载容器内的 Nginx，无需手动重载；如果直接在宿主机修改了 `/srv/nginx-ui/nginx/` 下的文件，执行下面的命令测试并重载：
```bash
docker exec nginx-ui nginx -t && docker exec nginx-ui nginx -s reload
```
如重载时提示找不到 `/run/nginx.pid`，执行 `docker restart nginx-ui` 重启容器即可生效。`nginx -t` 返回 `syntax is ok` 和 `test is successful` 即配置正确；Nginx UI 的配置编辑页和站点编辑页也会显示绿色的「配置文件测试成功」。

2、验证访问控制效果（访问地址使用宿主机映射端口，管理面板地址为 `http://<NAS的IP>:18080`）：
- 从内网或国内网络访问站点域名（如 `https://你的域名:31847`）：可正常访问；
- 从国外 IP（或境外代理）访问同一域名：连接被直接重置，浏览器提示无法访问，即命中 `$block` 后返回 444 的效果；
- 通过服务器 IP 或 NAS IP 直接访问 HTTPS：请求将进入默认拒绝站点并返回 444，属于预期行为，请使用 `server_name` 中配置的域名访问。

::: details 扩展说明：全部请求被 444 拒绝时的排查（点击展开）

如果所有请求都被 444 拒绝，依次检查：`nginx.conf` 中 `geo $is_lan` 的网段是否为你的内网网段；`$access_mode` 是否为当前期望的模式；宿主机 `/srv/nginx-ui/nginx-ui/GeoLite2-City.mmdb`（容器内 `/etc/nginx-ui/GeoLite2-City.mmdb`）是否存在；`docker exec nginx-ui nginx -t` 是否有报错。如从 NAS 宿主机本机访问被拒绝，请参考 3.2 节的扩展说明，将 Docker 网桥网段加入 `$is_lan`。

:::

#### 4.2 容器维护

- 查看容器状态和日志：`docker compose -f /srv/nginx-ui/docker-compose.yml ps`、`docker compose -f /srv/nginx-ui/docker-compose.yml logs -f`；
- 停止或启动容器：`docker compose -f /srv/nginx-ui/docker-compose.yml stop`、`docker compose -f /srv/nginx-ui/docker-compose.yml start`；删除容器：`docker compose -f /srv/nginx-ui/docker-compose.yml down`（使用 docker run 方式时对应 `docker stop nginx-ui`、`docker start nginx-ui`、`docker rm -f nginx-ui`）；
- 配置、证书、数据库均位于宿主机 `/srv/nginx-ui` 目录，删除容器后重新执行 `docker compose -f /srv/nginx-ui/docker-compose.yml up -d` 不会丢失数据；
- 官方镜像更新后，重新执行 `docker build -t nginx-ui-geoip2:latest .` 构建镜像（会按新镜像的 Nginx 版本重新编译 GeoIP2 模块），再执行 `docker compose -f /srv/nginx-ui/docker-compose.yml up -d --force-recreate` 重建容器。

## 安全说明（家用 NAS 必读）

家用 NAS 上通常存放照片、文档、密码库等隐私数据。教程中的配置项都有明确用意，建议上线前通读：

- **GeoIP2 访问控制（`$block` → 返回 444）**：作用是将绝大多数来自境外的自动扫描、漏洞探测和密码爆破拦截在业务站点之外。返回 444 直接断开连接且不返回页面内容，扫描器无法获取登录页、版本信息和报错信息，难以继续实施攻击。边界：该机制按 IP 归属地过滤，并非身份认证——使用海外代理或 VPN 的国内用户可能被误拦，攻击者也可能借助国内跳板绕过；各服务自身的强密码和两步验证仍必须启用。
- **默认拒绝站点（`default_server` + 自签名证书 + `return 444`）**：作用是接收所有未匹配任何业务域名的请求并直接断开，避免泛解析下的随机子域名、直接通过 IP 访问 HTTPS、伪造 Host 的扫描请求进入某个业务站点；同时避免探测过程中暴露真实站点的证书、域名和页面。未配置该站点时，Nginx 会将这些请求交给 443 端口上的第一个业务站点处理。自签名证书仅用于默认拒绝站点完成握手，真实业务站点必须使用受浏览器信任的证书（如 Let's Encrypt）。
- **TLS 参数（TLS 1.2/1.3、ECDHE-AES-GCM、X25519MLKEM768、关闭 session tickets）**：仅允许 TLS 1.2/1.3 和 ECDHE-AES-GCM，防止降级至旧协议和弱算法；ECDHE 提供前向保密；OpenSSL 3.5 及以上优先协商 X25519MLKEM768，在经典密钥交换基础上叠加抗量子的 ML-KEM-768；关闭 session tickets 可避免票据密钥管理带来的额外风险。OpenSSL 低于 3.5 时删除 `X25519MLKEM768:` 前缀，不得将协议降回 TLS 1.0/1.1。
- **安全响应头与限速**：HSTS 防止降级至明文入口；X-Frame-Options 和 CSP 防止页面被恶意网站嵌入；X-Content-Type-Options: nosniff 防止上传文件被解析为网页脚本执行；Referrer-Policy 防止泄露内部路径；Permissions-Policy 关闭页面不需要的浏览器能力；X-Robots-Tag: noindex 阻止搜索引擎收录私有页面。登录接口 `login_limit` 5r/m 延缓密码爆破，`api_limit`、`addr_limit` 和连接数限制防止脚本批量遍历接口或占满家庭宽带上行；内网通过 `$is_lan` 跳过限速。边界：限速无法抵御大流量 DDoS。
- **上传限制与内网白名单**：全局 `client_max_body_size 16m` 防止陌生请求通过超大上传写满磁盘；DSM 与 Immich 因业务需要放开上传，前提是这些服务自身具有登录认证且后端仅在内网可达。`$is_lan` 仅信任实际局域网网段，请勿设置为 `0.0.0.0/0`；内网中的其他设备会被视为内网来源放行，因此路由器和 Wi-Fi 密码也需妥善设置。
- **Nginx-UI 管理面板与 Docker 套接字**：Nginx-UI 可修改 Nginx 配置并控制服务器，权限等同于服务器管理入口，且默认使用 HTTP 明文传输。面板端口（`18080`）一旦暴露至公网或被弱密码攻破，攻击者无需利用漏洞即可关闭访问控制或将流量转发至内网，因此**严禁为面板端口配置公网端口转发**；仅在内网使用，并设置强密码、开启两步验证（2FA），不使用时执行 `docker stop nginx-ui`。启动配置中的 `/var/run/docker.sock` 挂载相当于将宿主机 Docker（进而整个宿主机）的控制权交给面板容器，本教程仅因官方镜像自检要求才挂载；如不需要容器管理功能，请移除该挂载并在 `environment` 中添加 `NGINX_UI_IGNORE_DOCKER_SOCKET=true`，同时确保面板仅在内网访问。

**以上措施不能替代的基础安全要求**：为 NAS 上每个服务设置强密码并开启两步验证（2FA）；关闭或重命名默认管理员账号；及时更新系统和应用；仅保留必需的端口转发；所有业务站点使用受信任的 HTTPS 证书；定期备份照片、文档和密码库等数据；定期查看 Nginx 访问日志，发现异常登录尝试及时处理。

至此全部配置已完成，境外 IP 将无法访问你的服务。  
教程为原创内容，转载请注明出处。
