# 系统工具

「系统工具」是几项适用面不同的实用功能：同步 Hosts 改善特定站点访问、装 Tailscale 做内网穿透、管理文件 ACL 权限，以及配置 BBR 网络加速。按需要挑着用。

## 同步 Hosts

有些站点（GitHub、TMDB、OpenSubtitles、Fanart）在国内直连经常解析到连不上的地址。这个功能为它们逐个测试多个 DNS 解析结果和连通性，挑出最快最稳的 IPv4 地址写进 `/etc/hosts` 的 DebNAS 管理区块，让本机访问更顺畅。

默认清单有 42 个域名：GitHub 32 个、TMDB 6 个、OpenSubtitles 3 个、Fanart 1 个。

**操作路径**：主菜单 → **系统工具 → 同步 Hosts**

- **启用 Hosts 同步**：立刻解析、测试并写入 hosts，同时把功能标记为已启用。**这一步不会创建定时任务。**
- **禁用 Hosts 同步**：移除定时任务，并删掉 `/etc/hosts` 中 DebNAS 管理的整块内容。
- **定时设置**：开关定时同步。启用时默认每天 00:00，可以填五字段 Cron，例如 `0 3 * * *` 表示每天 03:00；如果功能还没启用，这里会先替你执行一次「启用 Hosts 同步」。

**做完会看到**：`/etc/hosts` 里出现由下面两行标记包起来的区块，区块之外的原有内容保持不变：

```text
# DebNAS Hosts Start
...
# DebNAS Hosts End
```

::: tip 想增删域名
完整清单同时保存在 `/etc/debnas/conf.d/hosts-sync-domains.conf`，每行一个域名和分组，格式为 `api.example.com|自定义`。直接改这个文件可以增删域名；如果把它删了，下次运行会重新生成默认清单。组名只能用字母、数字、下划线和连字符。
:::

::: details 默认域名清单（42 项）
| 分组 | 域名 |
|---|---|
| GitHub | `github.githubassets.com` |
| GitHub | `central.github.com` |
| GitHub | `desktop.githubusercontent.com` |
| GitHub | `camo.githubusercontent.com` |
| GitHub | `github.map.fastly.net` |
| GitHub | `github.global.ssl.fastly.net` |
| GitHub | `gist.github.com` |
| GitHub | `github.io` |
| GitHub | `github.com` |
| GitHub | `api.github.com` |
| GitHub | `raw.githubusercontent.com` |
| GitHub | `user-images.githubusercontent.com` |
| GitHub | `favicons.githubusercontent.com` |
| GitHub | `avatars5.githubusercontent.com` |
| GitHub | `avatars4.githubusercontent.com` |
| GitHub | `avatars3.githubusercontent.com` |
| GitHub | `avatars2.githubusercontent.com` |
| GitHub | `avatars1.githubusercontent.com` |
| GitHub | `avatars0.githubusercontent.com` |
| GitHub | `avatars.githubusercontent.com` |
| GitHub | `codeload.github.com` |
| GitHub | `github-cloud.s3.amazonaws.com` |
| GitHub | `github-com.s3.amazonaws.com` |
| GitHub | `github-production-release-asset-2e65be.s3.amazonaws.com` |
| GitHub | `github-production-user-asset-6210df.s3.amazonaws.com` |
| GitHub | `github-production-repository-file-5c1aeb.s3.amazonaws.com` |
| GitHub | `githubstatus.com` |
| GitHub | `github.community` |
| GitHub | `media.githubusercontent.com` |
| GitHub | `objects.githubusercontent.com` |
| GitHub | `raw.github.com` |
| GitHub | `copilot-proxy.githubusercontent.com` |
| TMDB | `themoviedb.org` |
| TMDB | `www.themoviedb.org` |
| TMDB | `api.themoviedb.org` |
| TMDB | `tmdb.org` |
| TMDB | `api.tmdb.org` |
| TMDB | `image.tmdb.org` |
| OpenSubtitles | `opensubtitles.org` |
| OpenSubtitles | `www.opensubtitles.org` |
| OpenSubtitles | `api.opensubtitles.org` |
| Fanart | `assets.fanart.tv` |
:::

::: details 技术细节
- 并发查询 `223.5.5.5`、`119.29.29.29`、`180.76.76.76`、`114.114.114.114` 四个 DNS，只取 A 记录（IPv4），过滤私有地址、回环、链路本地和保留地址。
- 对每个候选地址测试带证书校验的 HTTPS、TCP 443 和 ping。GitHub 组要求 HTTPS 与 TCP 443 都通，其余三组要求 HTTPS 通；再按这三项延迟打分，每个域名取分数最高的 1 个地址。
- 结果每次运行重新决定，不保证同一域名总选同一个地址，也不保证选中地址返回的网页内容正常。
- 所有域名都解析失败时保留原 hosts 并返回失败；部分成功时写入成功项，失败的域名以注释形式记录。管理区块只有开始标记、没有结束标记时拒绝写入，避免误删区块外的自定义记录。
- 启用流程即使在解析或写入时出错也只记录告警并按已启用处理，请以本次输出和 hosts 区块为准；禁用会移除整个 DebNAS 管理区块。
- 只支持 IPv4。脚本不修改区块外内容。
:::

## 安装 Tailscale

安装 Tailscale 客户端，把这台服务器加入你自己的 Tailscale 私有网络，出门在外也能访问它。

**操作路径**：主菜单 → **系统工具 → 安装 Tailscale**

等安装完成后，在 root 终端执行 `tailscale up`，按终端给出的链接在浏览器里完成登录认证。

**做完会看到**：`tailscale status` 能看到设备状态。认证、Exit Node、ACL、账号管理都在 Tailscale 里配置，脚本不代管。

::: details 技术细节
- 按当前 Debian 版本代号写入 `/etc/apt/sources.list.d/tailscale.sources`，签名密钥在 `/usr/share/keyrings/tailscale-archive-keyring.gpg`，安装的包是 `tailscale`。
:::

### 开启子网代理

装好 Tailscale 后，如果你想让外部设备通过这台服务器访问家里局域网里的其他机器（打印机、摄像头、NAS 管理页等），可以把它设成子网代理（Subnet router），那些设备本身不用装 Tailscale。

子网代理只转发你指定的局域网网段，不会把其他设备的全部上网流量都拉过来。要把所有互联网流量都改走一台设备，用 Tailscale 的 Exit Node。

**操作步骤**：

1. 在服务器的 root 终端检查 IP 转发状态：

   ```bash
   sudo sysctl net.ipv4.ip_forward net.ipv6.conf.all.forwarding
   ```

   输出为 `1` 的项已经开启，不用重复设置。下面只给需要转发、当前值为 `0` 的项执行命令。

   IPv4 转发为 `0` 时：

   ```bash
   echo 'net.ipv4.ip_forward = 1' | sudo tee -a /etc/sysctl.d/99-tailscale.conf
   sudo sysctl -p /etc/sysctl.d/99-tailscale.conf
   ```

   需要转发 IPv6 局域网、且 IPv6 转发为 `0` 时：

   ```bash
   echo 'net.ipv6.conf.all.forwarding = 1' | sudo tee -a /etc/sysctl.d/99-tailscale.conf
   sudo sysctl -p /etc/sysctl.d/99-tailscale.conf
   ```

   两项都要开时，执行两条 `echo`，`sudo sysctl -p /etc/sysctl.d/99-tailscale.conf` 只执行一次。如果运行值仍为 `0` 而配置文件里已经有对应设置，先重载配置再检查，不要重复添加同一行。

2. 把服务器所在的局域网网段通告给 Tailscale。下面的 `192.168.1.0/24` 是示例：如果服务器局域网地址是 `192.168.1.10/24`，对应网段就是 `192.168.1.0/24`。要通告多个网段就用逗号分隔：

   ```bash
   sudo tailscale set --advertise-routes=192.168.1.0/24
   ```

   这里填整个局域网网段，不是服务器的 Tailscale 地址 `100.x.y.z`，也不是某台设备的单个 IP。

3. 打开 Tailscale 管理控制台的 [Machines](https://console.tailscale.com/admin/machines) 页面，找到这台服务器，在 `Subnets` 区域点 `Review`，勾选要用的网段并 `Save`。没被批准的通告路由不会下发给其他设备。

4. 到另一台已登录同一 Tailscale 网络的设备上验证。Windows、macOS、iOS、Android 会自动接收已批准的网段；Linux 设备需先执行：

   ```bash
   sudo tailscale set --accept-routes
   ```

   然后访问局域网设备的 IP，例如 `http://192.168.1.50`。

**做完会看到**：在服务器执行 `tailscale ip -4` 能看到它的 Tailscale 地址 `100.x.y.z`，同一网络里的其他设备既能连这个地址，也能访问已批准网段中的局域网 IP。

::: details 技术细节与排障
- 路由审批只决定 Tailscale 是否下发这条网段路由；哪些设备能访问该网段还受 Tailscale 的 [Access controls](https://console.tailscale.com/admin/acls) 规则限制。
- 开了 Firewalld、路由也批准了却还是访问不到局域网设备时，先查地址伪装：

  ```bash
  sudo firewall-cmd --query-masquerade
  ```

  返回 `yes` 说明已启用；返回 `no` 再执行：

  ```bash
  sudo firewall-cmd --permanent --add-masquerade
  sudo firewall-cmd --reload
  ```

  `--reload` 会重新加载 Firewalld 规则，正在用 Fail2ban 时未持久化的临时封禁可能丢失，确认影响后再执行。
- 开了 IP 转发后服务器就能转发经过它的流量，请只通告实际需要访问的网段，并在 Tailscale 访问规则里限定谁能使用。
- 子网路由、地址转发和访问规则都由 Tailscale 客户端和控制台管理，DebNAS 不修改这些设置。完整说明见 Tailscale 的[子网路由器文档](https://tailscale.com/docs/features/subnet-routers)。
:::

## ACL 权限管理

想给某个用户或用户组单独放开某个文件、目录的访问权限，又不想改文件所有者？用 ACL。这个工具能查看、添加、删除 ACL，也支持默认 ACL 和批量设置。

**操作路径**：主菜单 → **系统工具 → ACL 权限管理**，选择要做的动作：

| 动作 | 作用 |
|---|---|
| 查看 ACL 权限 | 查看指定路径当前的 ACL |
| 设置用户 ACL | 给指定用户增加或修改一条 ACL |
| 设置组 ACL | 给指定用户组增加或修改一条 ACL |
| 设置默认 ACL | 给目录设置默认条目，只影响之后在该目录里新建的文件和子目录 |
| 取消默认 ACL | 清除指定目录上的默认 ACL |
| 删除 ACL | 删掉指定的 `u:用户名` 或 `g:组名` 条目，不影响其他条目 |
| 批量设置 ACL | 按通配符一次匹配多个路径，统一设置条目和权限 |

输入路径后，按提示选择用户或组、填写权限、确认是否递归。例如想给 `/srv/media` 上的用户 `alice` 加读写执行权限：路径填 `/srv/media`，用户名填 `alice`，权限填 `rwx`；要让子目录和文件也一起生效，递归确认时选「是」。权限只接受由 `r`、`w`、`x`、`-` 组成的 0 到 3 个字符。除「查看」外，每个动作执行前都会让你确认。

**做完会看到**：菜单显示执行结果。想确认效果，用「查看 ACL 权限」再读一遍该路径即可。

::: warning 修改没有自动撤销
脚本不会自动备份原 ACL，改完之后没有一键还原。第一次修改前，建议先用「查看 ACL 权限」记下原值。另外，目标文件系统本身要启用 ACL，脚本不会检测也不会替你开启（缺少 `getfacl`/`setfacl` 时会自动安装 `acl` 包）。
:::

::: details 技术细节
- 以下路径及其子路径拒绝操作：

  | 类别 | 受保护路径 |
  |---|---|
  | 系统目录 | `/`、`/bin`、`/boot`、`/dev`、`/etc`、`/lib`、`/lib32`、`/lib64`、`/libx32`、`/proc`、`/root`、`/run`、`/sbin`、`/sys`、`/usr`、`/var` |
  | SSH 目录 | `/home/*/.ssh` |
  | DebNAS 目录 | `/opt/debnas` |
  | 程序子目录 | `/opt/*/bin`、`/opt/*/sbin`、`/opt/*/libexec` |

  递归操作还会拒绝包含这些受保护路径的目录；对一级目录递归时会再确认一次。
- 确认后真正执行前会重新检查路径解析结果和 inode，路径被换成符号链接或指向别处时拒绝继续。
- 批量操作按当前工作目录展开通配符；某个目标失败后会停止处理后面的目标。递归命中一级目录时会对每个目录单独确认。
:::

## 配置 BBR 加速

BBR 是一种 TCP 拥塞控制算法，配合 `fq` 队列规则，在高延迟或丢包的网络上通常能带来更好的传输表现。这个工具可以临时或永久开启、关闭 BBR，也能查看当前状态。

**操作路径**：主菜单 → **系统工具 → 配置 BBR 加速**，选择动作：

| 动作 | 效果 |
|---|---|
| 临时启用 BBR | 立即切到 `bbr` + `fq`，重启后失效 |
| 永久启用 BBR | 立即切换，并把配置写入 `/etc/sysctl.d/99-debnas-bbr.conf` |
| 临时停用 BBR | 立即切回 `cubic` + `fq_codel`，重启后失效 |
| 永久停用 BBR | 切回 `cubic` + `fq_codel`，并删除 DebNAS 的持久化配置 |
| 查看 BBR 状态 | 显示当前的拥塞控制算法和队列规则 |

**做完会看到**：用「查看 BBR 状态」确认——启用时显示 `bbr` 和 `fq`，停用时显示 `cubic` 和 `fq_codel`。

::: details 技术细节
- 启用前会检查内核模块 `tcp_bbr` 是否可用、未加载就尝试加载；内核不提供该模块或 `fq` 队列规则时启用失败。脚本不测网速、不检查内核版本，也不升级内核。
- 永久启用会注释 `/etc/sysctl.conf` 里生效的 `net.ipv4.tcp_congestion_control` 和 `net.core.default_qdisc`，写入 `/etc/sysctl.d/99-debnas-bbr.conf`，立即应用到当前内核并重启 `systemd-sysctl`；同时会删除旧的 `/etc/sysctl.d/11-debnas-bbr.conf`。永久停用会删掉这两个 BBR 配置文件。
- 如果有其他 sysctl 文件在 `99-debnas-bbr.conf` 之后加载并覆盖了这两个值，最终以那些文件为准。
- 配置写入成功后，若 `systemd-sysctl` 重启失败，会返回失败并提示：配置已写入，但当前和重启后的状态无法确认。
:::

---

[返回功能指南](/guide/script-introduction/)
