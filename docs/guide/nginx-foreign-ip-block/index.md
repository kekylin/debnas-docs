---
outline: [2, 4]
---

# Nginx 反向代理限制境外 IP 访问配置指南

## 配置前说明

### 适用范围与部署方式

本教程按顺序完成以下操作：安装 Nginx 与 GeoIP2 模块 → 安装 Nginx UI 管理面板 → 下载 GeoLite2 数据库 → 生成自签名证书 → 替换 `nginx.conf` → 添加站点 `server.conf` → 生效并验证。按步骤操作即可完成配置。

完成后可达到以下效果：

- 内网 IP 永远允许访问，且不计入限速；
- 默认宽松模式允许全部中国 IP（含港澳台）访问，拒绝国外 IP；
- 可切换严格模式，只允许指定省份的 IP 访问。

实现原理：`nginx.conf` 使用 GeoIP2 读取 GeoLite2-City 数据库，得到访问来源 IP 的国家代码和省份代码，再用 `map` 计算出阻断标志 `$block`；站点 `server.conf` 引用 `$block`，命中阻断规则时返回 `444` 直接断开连接。管理面板 Nginx UI 用于下载数据库、在线编辑并测试配置、管理站点和证书。

本教程适用于在 Debian 宿主机直接安装（apt）的方式；使用 Docker 部署请阅读 Docker 教程中的[「Nginx-UI」](/docker/nginx-ui/)。

### 家庭宽带的 443 端口限制

::: warning 开始前必读：家庭宽带的 443 端口限制

教程中的 Nginx 统一监听 443 端口。国内多数地区的家庭宽带限制入站 80、443 端口（部分运营商还会限制 8080、8443 等其他端口，或对入站 HTTP/TLS 流量做协议识别，具体以当地运营商为准），家庭宽带一般也无法通过备案解除限制。部署前先确认自己的公网环境，再决定是否修改端口：

- **有公网 IPv4**：在路由器上设置端口转发，将外网访问映射至服务器的 443 端口即可，Nginx 配置保持 443 无需修改。例如将外网端口转发至内网服务器的 443，外网访问时在域名后附加端口号（`https://你的域名:31847`），Nginx 仍监听 443。
- **只有公网 IPv6**：IPv6 每台设备都有独立的公网地址，协议设计上不依赖 NAT，绝大多数家用路由器不提供 IPv4 那样的 IPv6 端口转发（不能像 IPv4 那样把外网端口映射到内网服务器的 443）。通常做法是在路由器或光猫的 IPv6 防火墙中放行入站端口，直接放行到服务器自己的 IPv6 地址；因此 Nginx 监听的端口就必须是外网实际访问的端口：想让外网通过哪个端口访问，就要把 Nginx 的监听端口改成同一个端口。建议使用 10000～65535 之间的高位端口，避开 443、8080、8443 等常用端口。
- **改端口要改两处**：`nginx.conf` 中默认拒绝站点的 `listen`（IPv6 行以及取消注释的 IPv4 行）和每个站点 `server.conf` 中的 `listen`，两处必须使用同一个端口。
- **路由器防火墙要放行该端口**：华硕路由器的「IPv6 防火墙入站规则」、OpenWrt 的通信规则/流量规则等可以只放行指定的 IPv6 地址和端口；很多入门级路由器或运营商光猫只能整体开启/关闭 IPv6 防火墙，不能按端口放行，关闭防火墙会把该 IPv6 设备的所有端口暴露到公网，需要自行评估风险。光猫拨号时规则要在光猫上设置，光猫不支持时通常需要改为光猫桥接、由路由器拨号。
- **域名与地址**：IPv6 访问需要为域名添加 AAAA 记录指向服务器的 IPv6 地址；运营商分配的前缀可能变化，建议配合 IPv6 DDNS（并尽量固定设备后缀）保持解析正确。
- **其他限制**：部分运营商会对家庭宽带的入站 HTTP/TLS 流量进行协议识别，更换端口后仍可能被拦截，是否可用需以实际测试结果为准。修改端口后，访问地址需包含端口号，例如 `https://你的域名:31847`；内网访问不受影响。

:::

### 配置符号约定

**配置中的符号约定**：

- `★`（`# ★ 需修改`）：必须按你的实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整；
- `◆`（`# ◆ 只改这里`）：访问控制模式的切换开关，改这一处即可。

没有标注的内容保持原样。

## 操作步骤

### 1. 环境与面板准备

#### 1.1 安装 Nginx 与 GeoIP2 模块

1、执行安装命令：
```bash
apt install -y nginx-full mmdb-bin openssl
```
`nginx-full` 已包含 GeoIP2 模块，`mmdb-bin` 提供验证数据库用的 `mmdblookup` 命令。

2、验证是否安装成功：
```bash
nginx -v
ls /usr/lib/nginx/modules/ | grep geoip2
```
3、返回类似下面的结果即正常（nginx 版本号以实际安装为准）：
```bash
nginx version: nginx/1.26.3
ngx_http_geoip2_module.so
ngx_stream_geoip2_module.so
```

#### 1.2 安装 Nginx UI 管理面板

Nginx UI 是 Nginx 的图形化管理面板，提供配置文件在线编辑、配置测试与重载、站点管理、证书管理、日志查看等功能。本教程使用它下载 GeoLite2 数据库，并在线编辑 `nginx.conf` 和站点配置。
> 项目地址：https://github.com/0xJacky/nginx-ui  
> 项目官网：https://nginxui.com/zh_CN/  

1、使用 root 权限执行一键安装命令（官方安装脚本，通过官方国内镜像下载）：
```bash
bash -c "$(curl -L https://cloud.nginxui.com/install.sh)" @ install -r https://cloud.nginxui.com/
```
脚本会把程序安装到 `/usr/local/bin/nginx-ui`，配置文件放在 `/usr/local/etc/nginx-ui/app.ini`，并注册 `nginx-ui` 系统服务。默认监听端口为 9000，ACME HTTP Challenge 端口为 9180。

2、查看一次性安装密钥。安装脚本结束时会在终端打印安装密钥，留意保存；如果错过了输出，执行：
```bash
cat /usr/local/etc/nginx-ui/.install_secret
```
3、完成初始化：浏览器访问 `http://<你的服务器IP>:9000/install`，输入 1.2 节获取的安装密钥，按页面提示创建管理员账号。

4、登录面板：浏览器访问 `http://<你的服务器IP>:9000/`，用刚创建的账号登录。页面右上角的语言下拉框可切换为简体中文。

::: warning 安全提示：不要把 9000 端口直接暴露到公网

Nginx UI 能修改 Nginx 配置并控制服务器，是整套配置里权限最高的入口，而且默认是 HTTP 明文传输。请只在内网访问管理面板，不要为 9000 端口做公网端口转发；需要远程管理时通过 VPN，或在防火墙中只允许内网地址访问，并设置管理员强密码、开启两步验证（2FA）。不使用时可以执行 `systemctl stop nginx-ui` 停止面板，需要时再启动。

:::

（可选）如果 9000 端口被占用：编辑 `/usr/local/etc/nginx-ui/app.ini`，在 `[server]` 段中把 `Port` 改为其他端口，保存后执行 `systemctl restart nginx-ui` 重启服务。

#### 1.3 下载 GeoLite2 数据库

GeoLite2 是 MaxMind 提供的免费 IP 地址定位数据库，其中 GeoLite2-City 同时包含国家代码和省份（一级行政区）代码。新版 Nginx UI 可直接下载，无需注册 MaxMind 账号。

1、登录 Nginx UI，点击左侧菜单「偏好设置」，再点击偏好设置页左侧列表底部的「GeoLite」。

2、在「GeoLite2 数据库」区域点击「下载 GeoLite2 数据库」，等待下载和解压进度完成，页面显示「GeoLite2 数据库已安装」即下载成功。
![image](./nginx-foreign-ip-block001.png)
![image](./nginx-foreign-ip-block002.png)

::: details 扩展说明：数据库文件位置与手动安装（点击展开）

下载的数据库文件位于与 `app.ini` 同目录的 `/usr/local/etc/nginx-ui/GeoLite2-City.mmdb`。如果无法在线下载，也可以手动把 `GeoLite2-City.mmdb` 放到该目录，面板同样能识别。

:::

3、让 `nginx.conf` 中的 `geoip2` 指令读取到数据库。`nginx.conf` 配置的数据库路径是 `/usr/share/GeoIP/GeoLite2-City.mmdb`，执行命令创建目录并做软链接指向 Nginx UI 下载的文件：
```bash
mkdir -p /usr/share/GeoIP
ln -sf /usr/local/etc/nginx-ui/GeoLite2-City.mmdb /usr/share/GeoIP/GeoLite2-City.mmdb
```
使用软链接后，以后在面板里重新下载数据库，nginx 会按 `auto_reload` 自动加载新文件。

::: details 扩展说明：不使用软链接的替代做法（点击展开）

也可以不使用软链接，直接把 2.2 节 `nginx.conf` 中 `geoip2` 一行改为 `/usr/local/etc/nginx-ui/GeoLite2-City.mmdb`。

:::

4、验证数据库可用，查询一个 IP 的国家代码和省份代码，返回 `"CN"` 和 `"SH"`（上海）即正常：
```bash
mmdblookup --file /usr/share/GeoIP/GeoLite2-City.mmdb --ip 47.103.24.173 country iso_code
mmdblookup --file /usr/share/GeoIP/GeoLite2-City.mmdb --ip 47.103.24.173 subdivisions 0 iso_code
```

### 2. 访问控制配置

#### 2.1 生成默认拒绝站点的自签名证书

2.2 节的 `nginx.conf` 中有一个带 `default_server` 的默认拒绝站点（443 端口），它使用一张自签名证书完成握手，请提前在服务器上生成。同时创建代理缓存目录，执行：
```bash
mkdir -p /etc/nginx/ssl
openssl req -x509 -nodes -newkey rsa:2048 -days 3650 -keyout /etc/nginx/ssl/self-signed.key -out /etc/nginx/ssl/self-signed.crt -subj "/CN=self-signed"
mkdir -p /var/cache/nginx/proxy
```

**默认拒绝站点有什么用**：如果没有这个站点，当访问的域名没有匹配任何 `server_name`（例如域名配置了泛解析，用户访问任意不存在的子域名，或直接通过服务器 IP 访问 HTTPS）时，Nginx 会将该请求交给该端口上的第一个 server 块（通常为某个业务站点）处理，请求将被直接转发至该服务。有了带 `default_server` 的默认拒绝站点后，所有未匹配到站名的请求都由它先用这张自签名证书完成 TLS 握手，然后返回 444 直接断开连接，不会进入任何业务站点。同时可避免直接访问 IP 或通过随机域名扫描时暴露真实站点的证书、域名和页面，降低被探测及误路由至某个后台的风险。

这张自签名证书只用于默认拒绝站点完成握手，浏览器不会信任它；它仅用于接收未匹配任何业务域名的请求，不代表业务站点的证书。`proxy` 目录供 `nginx.conf` 中可选的代理缓存使用。

#### 2.2 替换 nginx.conf 配置文件

1、替换前先备份原配置：
```bash
cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak
```

2、用下面的配置替换 `/etc/nginx/nginx.conf`。推荐在 Nginx UI 中操作：左侧菜单「配置管理」→ 打开 `nginx.conf` → 粘贴配置 → 点击「检查」测试配置 → 点击「保存」。**在 Nginx UI 中保存配置后，面板会自动重载 nginx 使配置生效，不需要再手动执行重载命令**；只有直接在服务器上编辑文件时，才需要执行 `nginx -t && systemctl reload nginx`。
![image](./nginx-foreign-ip-block003.png)

3、修改内网 IP 网段。配置中 `geo $is_lan` 的 `192.168.1.0/24` 是示例网段，请改成你的实际内网网段。内网 IP 永远允许访问，也不计入限速：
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

4、选择访问控制模式。`map "" $access_mode` 决定访问控制模式。**配置文件中 `default` 有多处，切换模式只改下面用 `########## ◆ 只改这里 ↓↓↓ ##########` 框起来的这一处 `default`，其余 `default` 一律不要动**：

- `default 0;`：宽松模式，全中国 IP（含港澳台）均可访问；
- `default 1;`：严格模式，非内网时只允许下方省份白名单中的 IP 访问。

严格模式下，在省份白名单 `map $geoip2_data_subdivisions_0_iso_code $is_allowed_province` 中按 `省份代码 1;` 的格式添加或注释省份即可，配置默认只开放了广东（`GD 1;`），常用省份代码见配置中的注释。在 Nginx UI 中修改并保存后会自动重载 nginx 生效；如果在服务器上直接改文件，执行 `nginx -t && systemctl reload nginx`。

**为什么要限制来源 IP**：家庭 NAS 暴露至公网后，主要面临来自境外的自动化扫描和密码暴力破解。GeoIP 过滤在请求到达业务站点和后端之前即返回 444 断开连接，扫描器无法获取登录页、服务版本和报错信息，从而难以继续探测和爆破；该机制仅用于缩小暴露面，不能替代登录验证，各服务仍须启用强密码和两步验证。

5、如果使用家庭宽带且需要修改监听端口，请按文档开头的「家庭宽带的 443 端口限制」把 `nginx.conf` 和后续站点配置中的 `listen` 端口一起改掉。

6、完整 `nginx.conf` 配置参数：

::: details nginx.conf 完整配置（点击展开）

```nginx
user www-data;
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
    geoip2 /usr/share/GeoIP/GeoLite2-City.mmdb {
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
    # 改完在 Nginx-UI 中保存会自动重载生效；直接改文件时执行 nginx -t && systemctl reload nginx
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
    # 改完在 Nginx-UI 中保存会自动重载生效；直接改文件时执行 nginx -t && systemctl reload nginx。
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
        # ☆ 按需修改：监听端口需与各站点 server.conf 中的 listen 端口一致
        # listen 443 ssl default_server;  # ☆ 按需：监听 IPv4；暂无公网 IPv4 时保持注释，需要时取消注释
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

配置中还定义了 `addr_limit`（通用页面 10r/s）、`api_limit`（API 接口 30r/s）、`login_limit`（登录认证 5r/m）和 `conn_limit` 连接数四个限速区域，供各站点的 `server.conf` 按需引用；触发限速返回 429。默认拒绝站点只监听了 IPv6 的 443 端口（`listen [::]:443 ssl default_server;`），服务器有公网 IPv4 时取消 `# listen 443 ssl default_server;` 一行的注释；443 端口也可以修改，但必须与下文各站点 `server.conf` 中的 `listen` 端口保持一致。

:::

#### 2.3 配置站点 server.conf

下面提供五个反向代理配置示例，请根据实际服务选择对应模板：

| 模板 | 适用服务 |
|---|---|
| 示例一：通用反向代理 | 任意普通 Web 服务（不确定选哪个就用这个） |
| 示例二：群晖 DSM | 群晖 DSM（HTTPS 5001 端口） |
| 示例三：Jellyfin | Jellyfin 流媒体 |
| 示例四：Vaultwarden | Vaultwarden 密码管理器 |
| 示例五：Immich | Immich 照片管理 |

1、在 Nginx UI 中添加或编辑站点：左侧「网站管理 → 站点列表」→ 点击右上角「添加」新建站点，或点击已有站点的「编辑」→ 打开右上角「高级模式」→ 粘贴对应模板并修改 → 点击「保存」。也可以直接把配置保存为 `/etc/nginx/sites-enabled/` 目录下的 `.conf` 文件。
![image](./nginx-foreign-ip-block004.png)
![image](./nginx-foreign-ip-block005.png)

每个示例都通过 `if ($block)` 引用 `nginx.conf` 中的阻断标志：`$block` 为 `1`（非内网且不在允许范围）时直接返回 444 断开连接。五个示例的 `listen` 都只写了 IPv6 的 443 端口（`listen [::]:443 ssl;`），服务器有公网 IPv4 时取消 `# listen 443 ssl;` 这一行的注释；端口必须与 `nginx.conf` 中默认拒绝站点的监听端口一致（需要改端口时见文档开头的「家庭宽带的 443 端口限制」）。

2、从下面五个示例中复制你需要的配置（点击展开）：

::: details 示例一：通用反向代理（app.example.com）

```nginx
server {
    # listen 443 ssl;  # ☆ 按需：监听 IPv4，有公网 IPv4 时取消注释（端口需与 nginx.conf 中默认拒绝站点一致）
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
    # listen 443 ssl;  # ☆ 按需：监听 IPv4，有公网 IPv4 时取消注释（端口需与 nginx.conf 中默认拒绝站点一致）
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
    # listen 443 ssl;  # ☆ 按需：监听 IPv4，有公网 IPv4 时取消注释（端口需与 nginx.conf 中默认拒绝站点一致）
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
    # listen 443 ssl;  # ☆ 按需：监听 IPv4，有公网 IPv4 时取消注释（端口需与 nginx.conf 中默认拒绝站点一致）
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
    # listen 443 ssl;  # ☆ 按需：监听 IPv4，有公网 IPv4 时取消注释（端口需与 nginx.conf 中默认拒绝站点一致）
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
  注意：2.1 节生成的自签名证书仅用于默认拒绝站点，**真实业务站点必须使用受浏览器信任的证书（如 Let's Encrypt）**，否则浏览器会显示证书警告，也无法防范中间人攻击。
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

4、按需调整模板中用 `☆` 标注的可选项（不改也能正常使用）：

- **监听端口与 IPv4**：各示例的 `listen` 行标有 `☆`。只有公网 IPv4 时取消 `# listen 443 ssl;` 的注释；需要改端口时参考文档开头的「家庭宽带的 443 端口限制」，两处 `listen` 必须改成同一个端口。
- **上传大小**：通用示例的 `client_max_body_size 16m;`，后端上传需求更大时可调大，或设为 `0` 不限制；如无大文件上传需求，保持 `16m` 即可。示例四（Vaultwarden）默认沿用全局 `16m`，只有需要启用附件或 Send 发文件时才取消注释并调大。
- **CSP**：示例一、示例三、示例四声明了 `Content-Security-Policy`，如对应服务页面显示异常，删除该 server 块中的 `Content-Security-Policy` 一行即可（这些示例重新声明了全部安全头，删除 CSP 不影响其余安全头）。示例二（群晖 DSM）启用 CSP 会导致页面异常，请勿添加；示例五（Immich）同样没有声明 CSP，直接继承全局安全头即可。
- **内网网段一致性**：示例四 `/admin` 的 `allow 192.168.1.0/24;` 中的网段要与 `nginx.conf` 中 `geo $is_lan` 的网段保持一致。

### 3. 生效与验证

#### 3.1 生效并验证

1、确认配置已生效。在 Nginx UI 中保存 `nginx.conf` 或站点配置后，面板会自动重载 nginx，无需手动重载；如果是直接在服务器上修改的文件，执行下面的命令测试并重载：
```bash
nginx -t && systemctl reload nginx
```
`nginx -t` 返回 `syntax is ok` 和 `test is successful` 即配置正确；Nginx UI 的配置编辑页和站点编辑页也会显示绿色的「配置文件测试成功」。

2、验证访问控制效果：
- 从内网或国内网络访问站点域名：可正常访问；
- 从国外 IP（或境外代理）访问同一域名：连接被直接重置，浏览器提示无法访问，即命中 `$block` 后返回 444 的效果；
- 通过服务器 IP 直接访问 HTTPS：请求将进入默认拒绝站点并返回 444，属于预期行为，请使用 `server_name` 中配置的域名访问。

::: details 扩展说明：全部请求被 444 拒绝时的排查（点击展开）

如果所有请求都被 444 拒绝，依次检查：`nginx.conf` 中 `geo $is_lan` 的网段是否为你的内网网段；`$access_mode` 是否为当前期望的模式；`/usr/share/GeoIP/GeoLite2-City.mmdb` 是否存在且 `mmdblookup` 能正常查询；`nginx -t` 是否有报错。

:::

## 安全说明（家用 NAS 必读）

家用 NAS 上通常存放照片、文档、密码库等隐私数据。教程中的每项配置都有明确用意，下面逐条说明它防的是什么、能做到什么程度、边界在哪里，建议上线前通读：

- **GeoIP2 访问控制（`$block` → 返回 444）**：作用是将绝大多数来自境外的自动扫描、漏洞探测和密码爆破拦截在业务站点之外。家庭 NAS 暴露至公网后，主要威胁来自此类扫描器；返回 444 直接断开连接且不返回页面内容，扫描器无法获取登录页、版本信息和报错信息，难以继续实施攻击。边界：该机制按 IP 归属地过滤，并非身份认证——使用海外代理或 VPN 的国内用户可能被误拦，攻击者也可能借助国内跳板绕过，对代理及移动网络 IP 的归属判断不一定准确；各服务自身的强密码和两步验证仍必须启用。
- **默认拒绝站点（`default_server` + 自签名证书 + `return 444`）**：作用是接收所有未匹配任何业务域名的请求并直接断开，例如泛解析下的随机子域名、直接通过服务器 IP 访问 HTTPS、扫描器伪造的 Host 等请求均不会进入任何业务站点；同时避免探测过程中暴露真实站点的证书、域名和页面。未配置该站点时，Nginx 会将这些请求交给 443 端口上的第一个业务站点处理，相当于将任意扫描请求直接转发至某个业务服务。
- **自签名证书**：仅用于默认拒绝站点完成上述 TLS 握手，浏览器不会信任该证书。其作用是让未知请求在 TLS 层完成握手并返回 444，避免出现握手错误或被迫使用某个业务站点的证书。真实业务站点必须使用受浏览器信任的证书（如 Let's Encrypt），否则浏览器会显示证书警告，也无法防范中间人攻击。
- **TLS 参数（TLS 1.2/1.3、ECDHE-AES-GCM、X25519MLKEM768、关闭 session tickets）**：作用是保障传输通道的安全性。仅允许 TLS 1.2/1.3 和 ECDHE-AES-GCM，防止降级至旧协议和弱算法；ECDHE 每次连接生成临时密钥，即使服务器私钥日后泄露，此前录制的流量也无法解密（前向保密）；OpenSSL 3.5 及以上优先协商 X25519MLKEM768，在经典密钥交换基础上叠加抗量子的 ML-KEM-768，降低“先存储加密流量、待量子计算机成熟后再解密”的风险；关闭 session tickets 可避免票据密钥管理带来的额外风险。OpenSSL 低于 3.5 时删除 `X25519MLKEM768:` 前缀，不得将协议降回 TLS 1.0/1.1 或改用弱算法。
- **安全响应头**：HSTS 指示浏览器后续仅使用 HTTPS，防止用户被降级至明文入口（首次访问前浏览器尚未获知该策略，之后生效）；X-Frame-Options 与 CSP 的 `frame-ancestors` 防止恶意网站将 NAS 页面嵌入 iframe 诱导点击；X-Content-Type-Options: nosniff 防止浏览器将上传文件解析为网页脚本执行；Referrer-Policy 防止点击外部链接时将包含路径和参数的内部地址泄露给第三方；Permissions-Policy 关闭摄像头、麦克风、定位、支付、USB 等页面不需要的浏览器能力；X-Robots-Tag: noindex 阻止搜索引擎收录私有相册和文件站点（仅对遵守规则的搜索引擎有效，无法阻止恶意爬虫）；CSP 限制页面仅能加载允许来源的脚本，降低 XSS 窃取登录态或篡改操作的影响。CSP 与个别服务（如群晖 DSM）存在冲突，服务页面显示异常时仅删除 CSP 一行，其余安全头保留。
- **限速（login_limit 5r/m、api_limit 30r/s、addr_limit 10r/s、conn_limit）**：作用是延缓自动化攻击和资源耗尽类攻击。登录接口单独限制为每分钟 5 次（burst=3/5 允许正常的手误重试），可将自动化爆破从每秒数百至数千次降至每分钟数次，配合强密码基本不可行；`api_limit` 限制批量调用接口和遍历数据的脚本；通用页面限速和连接数限制防止单个 IP 占满家庭宽带上行或 NAS 连接数，导致家庭网络卡顿或服务不可用；内网访问通过 `$is_lan` 跳过限速，不影响正常使用；触发限速时返回 429，明确表示请求被限流，而非服务器故障。边界：限速无法抵御大流量 DDoS（家庭宽带本身不具备抗 DDoS 能力），其作用是降低低成本自动化攻击和资源滥用的影响。
- **隐藏版本与后端信息（`server_tokens off`、`proxy_hide_header Server/X-Powered-By/X-AspNet-Version`）**：作用是减少攻击者可收集的指纹信息——错误页不暴露 Nginx 版本，响应头不暴露后端框架和 ASP.NET 版本，扫描器无法直接按版本匹配公开漏洞。该措施仅减少信息暴露，不能替代及时更新系统和应用。
- **上传大小与请求缓冲限制**：全局 `client_max_body_size 16m` 防止陌生请求通过超大上传写满 NAS 磁盘或内存，较小的缓冲区防止超长请求头占用内存并拖慢服务；`proxy_request_buffering on` 使 Nginx 先完整接收请求再转发给后端，避免慢速上传长时间占用后端连接。DSM 与 Immich 因文件或照片管理业务需要设为不限制上传，其代价是可能被用于上传大文件，因此前提是这些服务自身具有登录认证且后端仅在内网可达；无认证的服务请勿照搬 `client_max_body_size 0`。Vaultwarden 仅存储纯文字密码库时沿用全局 `16m` 即可，仅在启用附件或 Send 文件发送功能时按需调大。
- **Vaultwarden 专属加固**：密码库是家用 NAS 上价值最高的数据，因此配置最为严格。`/admin` 仅允许内网访问并额外限速，避免管理面板暴露给公网扫描（公网请求已由 `$block` 拦截，内网再增加一层限制）；`gzip off` 关闭压缩，是因为压缩后的响应长度会随内容变化，攻击者可能通过观察长度逐字节推测响应中的敏感 token（BREACH 类侧信道），关闭压缩仅牺牲少量加载速度；严格的 CSP 和 `X-Frame-Options DENY` 防止 XSS 及页面被嵌入，避免密码库被窃取；`limit_conn 30` 和登录接口限速限制单一来源大量拉取数据或尝试登录。同时应设置强主密码和管理员两步验证。
- **内网白名单（`$is_lan`）**：作用是允许家庭内网设备直接访问且不计入限速，同时仅信任实际使用的网段。请勿将网段设置过宽（例如 `0.0.0.0/0`），否则相当于对所有来源开放“内网永远允许”；更换网段时，`nginx.conf` 的 `$is_lan` 与 Vaultwarden `/admin` 的 `allow` 列表须同步修改。边界：能够访问内网的设备均会被视为内网来源放行，因此路由器和 Wi-Fi 密码也需妥善设置。
- **Nginx UI 管理面板**：该面板可修改 Nginx 配置并控制服务器，权限等同于服务器管理入口，且默认使用 HTTP 明文传输。其风险在于：面板端口一旦暴露至公网或被弱密码攻破，攻击者无需利用漏洞即可将流量转发至内网或关闭访问控制，因此**严禁为面板端口配置公网端口转发**；仅在内网使用，远程管理通过 VPN 或仅允许内网地址访问的防火墙规则，并设置强密码、开启两步验证（2FA）；不使用时执行 `systemctl stop nginx-ui` 停止面板。

**以上措施不能替代的基础安全要求**：为 NAS 上每个服务设置强密码并开启两步验证（2FA）；关闭或重命名默认管理员账号；及时更新系统和应用；仅保留必需的端口转发；所有业务站点使用受信任的 HTTPS 证书；定期备份照片、文档和密码库等数据；定期查看 Nginx 访问日志，发现异常登录尝试及时处理。

至此全部配置已完成，境外 IP 将无法访问你的服务。  
教程为原创内容，转载请注明出处。
