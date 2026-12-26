# 管理面板

「管理面板」围绕 Cockpit 展开：先装面板，再按需要加文件共享、外网访问、虚拟机和登录页外观。Cockpit 是浏览器里的服务器管理界面，日常看状态、管文件、管网络都靠它。

## 安装 Cockpit 面板

在浏览器里打开一个管理页面，不用记命令就能查看服务器状态、管理存储、配置网络、看日志和开关服务。

**操作路径**：主菜单 → **管理面板 → 安装 Cockpit 面板**

支持 Debian 12 和 Debian 13。建议先运行过「基础系统 → 配置软件源」。点完后等安装结束。

**做完会看到**：浏览器打开 `https://服务器IP:9090`，出现 Cockpit 登录页（标题为 `DebNAS`），用你平时登录系统的普通用户账户登录即可（root 默认不能登录 Cockpit）。装好或重启 Cockpit 时，已经打开的旧页面会断开，刷新重连就好。

::: tip 装了什么
核心包为 `cockpit`、`pcp`、`python3-pcp`、`tuned`；`cockpit-files`（网页文件管理）在软件源提供时顺带安装，Debian 12 的默认源没有这个包，会跳过并提示。这些包会通过 backports 优先级拿到较新的版本。

如果系统由 `systemd-networkd` 管着网卡，脚本会同时写入 NetworkManager 的不受管配置，避免两者抢同一块网卡。

共享与用户管理插件不在这里装，见下一项「安装 45Drives 官方插件」。已存在的 `cockpit.conf` 如果不是脚本生成的版本、也没有 DebNAS 标记，会被保留，不覆盖你原来的登录标题、会话超时或 `Origins` 设置。
:::

## 安装 45Drives 官方插件

在 Cockpit 左侧加上 **File Sharing** 和 **Identities** 两个页面，用网页就能配置 Samba / NFS 共享和服务器用户，不用手写 Samba、NFS 或系统账户配置。

| 页面 | 能做什么 |
|---|---|
| `File Sharing` | 把服务器目录共享给其他设备：新建、编辑、删除 Samba 共享和 NFS 共享，设置路径、只读、访客、允许访问的用户或组，以及 Windows 文件权限、历史版本（影子副本）、macOS 兼容、操作审计日志等快捷配置。 |
| `Identities` | 管理本机用户和用户组：创建、删除用户，调整所属组、主目录、登录 shell、账户说明，锁定账户，设置登录密码和 Samba 密码，管理 SSH 公钥，查看、筛选、导出登录历史。 |

举个例子：把目录共享给 Windows 电脑时，先在 `File Sharing` 建一个 Samba 共享，再到 `Identities` 给访问用户设置 Samba 密码。

这两个页面是 45Drives 插件提供的，功能不止上面这些：`File Sharing` 还能配置 iSCSI 虚拟设备和 target；系统里跑着 MinIO、RustFS、Ceph RGW 或 Garage 时，还会出现对应 S3 对象存储的管理入口。

**操作路径**：主菜单 → **管理面板 → 安装 45Drives 官方插件**

前提是已安装 Cockpit，系统为 Debian 12 或 13（amd64），并且能访问 `https://repo.45drives.com`。等待安装完成。

**做完会看到**：刷新 Cockpit，左侧出现 `File Sharing` 和 `Identities` 两个入口。

::: details 技术细节
- 安装的软件包是 `cockpit-file-sharing` 和 `cockpit-identities`。
- 写入的软件源为 `/etc/apt/sources.list.d/45drives.sources`，签名密钥在 `/usr/share/keyrings/45drives-archive-keyring.gpg`。
- 插件的更多用法见上游文档：[cockpit-file-sharing](https://github.com/45Drives/cockpit-file-sharing)、[cockpit-identities](https://github.com/45Drives/cockpit-identities)。
:::

## Cockpit 外网访问

通过自定义域名访问 Cockpit 时，让 Cockpit 接受从该域名打开的页面连接。域名的解析和转发入口需要你另外准备，这一步只负责把域名加进 Cockpit 的 `Origins` 白名单。

**操作路径**：主菜单 → **管理面板 → Cockpit 外网访问**

1. 选 **启用外网访问**。
2. 输入访问域名，例如 `nas.example.com` 或 `nas.example.com:9090`。不要带 `http://`、`https://` 或后面的路径。
3. 以后要删掉这项配置，选 **禁用外网访问** 即可。

启用后配置里会写入 `https://<域名>`、`wss://<域名>` 和 `https://<第一个内网IP>:9090` 三个来源，已有生效的 `Origins` 行会被替换；禁用则只删掉生效的 `Origins` 行，其他配置不动。配置有变化时 Cockpit 会重启并断开当前页面。

::: warning Origins 不是访问控制
`Origins` 只校验跨域来源，拦不住通过路由器端口映射直接访问 9090 的请求——那种访问和 Cockpit 同源，会直接放行。要限制谁能访问，请在防火墙或反向代理上做。禁用外网访问也不会替你关掉路由器上的端口映射。换了网卡或服务器 IP 后，需要回来重新启用一次才能写入新的内网 IP。
:::

## 安装虚拟机组件

给 Cockpit 加上虚拟机管理页面，在浏览器里就能创建、启动和管理虚拟机。

**操作路径**：主菜单 → **管理面板 → 安装虚拟机组件**

需要已安装 Cockpit。它会安装 `cockpit-machines` 并打开主机的 IPv4 转发，然后重启 Cockpit。

**做完会看到**：重新登录 Cockpit，虚拟机管理页面可用了。运行 `sysctl net.ipv4.ip_forward` 输出为 `1` 说明转发已开。真正创建虚拟机还要求 CPU 虚拟化已开启且内核支持。

::: details 技术细节
- 如果 `/etc/apt/preferences.d/cockpit-backports.pref` 不存在，会先写入 Cockpit 的 backports 优先级配置并刷新软件包列表；文件已存在则不动，也不刷新列表。
- IPv4 转发配置写入 `/etc/sysctl.d/10-debnas-network.conf`，并注释 `/etc/sysctl.conf` 里生效的同名配置。
- 如果 `/etc/sysctl.d` 里有加载顺序更晚的文件把 IPv4 转发重新设成 `0`，脚本只告警，不改那个文件；请自行检查。
- Cockpit 重启失败时只告警，已装的组件和转发配置不会撤销。
:::

## Cockpit 接管网络

让 Cockpit 的「网络」页面能管理这台服务器的网卡、IP 和连接。做法是把 Debian 传统的 `/etc/network/interfaces` 交给 NetworkManager 管理。

**操作路径**：主菜单 → **管理面板 → Cockpit 接管网络**

脚本会先检查当前的网络配置，符合条件才切换，不符合就跳过并说明原因。

**做完会看到**：切换成功时，Cockpit 的「网络」页面会出现由 NetworkManager 管理的连接。

::: warning 可能换 IP 或断线
切换会重启 NetworkManager，服务器 IP 可能变化，SSH 连接可能中断。建议在本地控制台旁边操作，并确保自己有别的办法重新连上。这个模块没有一键改回原网络管理方式的入口。
:::

以下任一情况会跳过切换，保持原来的网络管理方式：

- 没装 NetworkManager。
- 存在 `/etc/netplan/*.yaml`、`/etc/netplan/*.yml` 或 `/etc/systemd/network/*.network`（系统由 netplan / systemd-networkd 管网络）。此时不做切换，但会写入 `/etc/NetworkManager/conf.d/10-debnas-unmanaged.conf`，让 NetworkManager 放开 networkd 管着的网卡，免得同一块网卡被两边各取一个 DHCP 地址。
- `/etc/network/interfaces`（或其 `source`、`source-directory` 引入的文件）里有非 `lo` 的静态或手动 `iface` 配置。
- 接口配置里用了 `bridge_ports`、`bond-*`、`vlan-raw-device`、`wpa-*`、`pre-up`、`up`、`post-up`、`down`、`pre-down`、`post-down` 这类 NetworkManager 不能等价接管的指令。

::: details 技术细节
- 满足条件时，脚本会注释 `/etc/network/interfaces` 顶层的有效配置行，在 `/etc/NetworkManager/NetworkManager.conf` 的 `[ifupdown]` 段写入 `managed=true`，再重启 NetworkManager 和 Cockpit。
- NetworkManager 重启失败会恢复写入前的两个文件并重试；Cockpit 重启失败只告警，网络配置已经生效。
- 通过 `source` / `source-directory` 引入的其他文件不会被改写，只注释 `/etc/network/interfaces` 顶层行。
:::

## 登录页壁纸

在 Cockpit 登录页显示必应每日壁纸，连同当天图片的标题和版权信息。

**操作路径**：主菜单 → **管理面板 → 登录页壁纸**

要求 Debian 13 或更高版本、Cockpit 347 或更高版本，并且 Cockpit 服务正在运行。

- **启用壁纸**：询问定时表达式（默认每天 00:45，可填五字段 Cron，例如 `0 6 * * *` 表示每天 06:00），立即下载当天壁纸应用到登录页，并登记定时任务。
- **禁用壁纸**：移除壁纸定时任务，恢复默认的登录页文字，删掉 `/etc/cockpit/branding/login-bg.png` 和 `branding.css`。

**做完会看到**：刷新 Cockpit 登录页，能看到当天的壁纸和版权信息；启用时会一并登记壁纸定时任务，之后无需再单独设置计划。

::: tip 提示 Cockpit 版本过低？
Debian 13 基础软件源带的 Cockpit 版本可能低于 347。先确认「基础系统 → 配置软件源」已经启用 `trixie-backports`，再重新运行一次「管理面板 → 安装 Cockpit 面板」，它会按 backports 优先级把 Cockpit 升级到较新版本。
:::

::: details 技术细节
- 启用时询问的定时表达式默认每天 00:45，可填五字段 Cron 表达式，例如 `0 6 * * *` 表示每天 06:00；实际按服务器系统时区和 Cron 服务执行。
- 禁用会删除本模块生成的 `login-bg.png` 和 `branding.css`，保留 `/etc/cockpit/branding/` 中的其他文件，并把 `/etc/cockpit/issue.cockpit` 恢复为默认文字。
- 启用、禁用或样式文件变化后，会在功能状态、定时任务和文件处理完成后重启 `cockpit.service` 或 `cockpit.socket`，当前管理页面可能断开；稍后刷新 Cockpit 登录页即可。
- 壁纸、标题和版权文字来自 `https://www.bing.com/HPImageArchive.aspx`。接口或图片下载失败、图片地址不合法、下载到的文件不是 PNG/JPEG 时会报错退出；标题或版权字段缺失不会中断，只是登录页不显示对应文字。
:::

---

[返回功能指南](/guide/script-introduction/)
