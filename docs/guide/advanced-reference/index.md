# 高级参考

本页面向需要使用命令行、临时调整默认值，或向维护者提供排障信息的用户。普通使用请直接按[主菜单分类](/guide/script-introduction/)操作，本页可按需查阅。

## 命令行速查

所有 `debnas` 命令都需要 root 权限。无参数执行 `debnas` 会打开交互菜单。

| 命令 | 用途 |
|---|---|
| `debnas` | 打开交互菜单 |
| `debnas run <模块ID>` | 直接运行指定模块；`debnas install <模块ID>` 与 `run` 等价 |
| `debnas update [--tag <版本>] [--branch <分支>] [--transport gitee\|github]` | 更新 DebNAS 自身 |
| `debnas check-update` | 只读检查是否有新版本，不下载、不修改安装目录；所有安装通道均可手动检测，不会自动升级 |
| `debnas region [cn\|global]` | 查看或切换下载来源 |
| `debnas doctor` | 只读系统诊断，输出 7 个检查部分 |
| `debnas files [选项]` | 查看 DebNAS 自有文件、改动过的系统文件、定时任务和审计目录 |
| `debnas paths [--json]` | 查看 DebNAS 自有目录、自有文件和改动过的系统文件 |
| `debnas export-support [选项]` | 生成排障支持包 |
| `debnas cron enable\|add <模块ID> ["Cron"]` | 启用模块定时任务 |
| `debnas cron disable\|remove <模块ID>` | 只移除该模块的定时任务 |
| `debnas cron list` | 列出 DebNAS 登记的定时任务 |

没有 `debnas uninstall` 子命令；卸载请使用主菜单「关于项目 → 卸载脚本」或安装器 `install.sh --uninstall`。也没有全局 `--help`、`--version`、`--yes`、`--dry-run` 参数。

**退出码**：`0` 成功、`1` 通用错误、`2` 依赖缺失、`4` 权限不足、`5` 模块不存在、`6` 不支持的系统。模块直接运行时，脚本保留模块自身的退出码。`debnas doctor` 完成全部 7 项检查后返回 `0`，报告中有警告时也返回 `0`；它不代表系统健康认证。

### 检查更新与 cron

`debnas check-update` 的退出码有特殊约定：

- `0`：已是最新版本；所有安装通道都会实际检查发布更新，固定版本或分支安装发现新版本时也会返回 `1`，但不会自动升级。
- `1`：发现可用的新版本；固定版本或分支安装会在确认后按原通道更新。
- `2`：检查失败，例如发布平台返回的最新版本号不是正式版或格式异常、网络不可达或远端版本低于已安装版本。

Cron 表达式须写成一个带空格的参数时，要整体用引号包住：

```shell
debnas cron enable hosts-sync "0 3 * * *"
```

仅支持五字段的数字、列表、范围、步长语法（如 `*/30`、`1-5`），不支持 `@daily`、英文月份/星期或六/七字段。`cron enable` 发现功能尚未启用时，会先执行该模块的启用流程；该流程会进行模块自己的安装或配置操作。`cron disable` **只删除计划**，不会停用功能或撤销已做的修改。

## 更新与安装通道

### 安装器

基本形式：`bash install.sh [来源] [版本/分支] [--yes]`。

- 来源：`cn`（默认，优先 Gitee 与国内选源）/ `global`（优先 GitHub 与国际选源）。
- 一次下载通道：在来源后用 `来源@通道`，例如 `cn@github`，只影响本次 DebNAS 自身下载，不改变长期来源。
- 稳定版：省略版本。安装器从发布平台（GitHub Release / Gitee 发行版）读取最新正式版号，预发布版本不会作为最新版；平台不可用时回退使用 `install.sh` 中内置的最近正式版号。`debnas update` 与菜单「更新脚本」使用同一规则。
- 固定版本：`v1.0.0`、`--tag v1.0.0` 或 `tag:v1.0.0`。发布页提供的 `install.sh` 是固定版本安装器，只安装该发布页对应的版本，不接受其他版本或分支参数，适合可复现安装。
- 分支：`dev`、`--branch dev` 或 `branch:dev`。裸 `main` 会被拒绝，应写 `branch:main`。分支源码不做完整性校验，必须在交互终端输入 `yes`，非交互环境直接拒绝；`--yes` 不能越过这一步。
- `--yes` / `-y`：兼容保留的安装器参数（覆盖更新已默认执行，不再询问）；它不是 `debnas` 的全局参数，也不能越过分支或卸载确认。
- `--uninstall`：转到卸载流程；需要 root 和可交互终端。

发布版本从对应平台的 Release 下载程序包与 `SHA256SUMS`，再做 SHA-256 校验。DebNAS 当前没有发布包 GPG 签名校验，信任基础是 HTTPS 和代码托管平台账号/Release 附件安全。

### 更新通道的区别

| 当前安装方式 | 直接执行 `debnas update` | 切换方式 |
|---|---|---|
| 稳定版 `stable` | 检查并升级到更新的稳定版；自动发现的版本只升不降 | 无需额外参数；成功后可继续跟随稳定版 |
| 固定版本 `pinned` | 直接拒绝，不自动升级 | 使用 `debnas update --tag <版本>`；显式指定可升级或降级，完成后仍为固定版本 |
| 分支 `branch` | 直接拒绝，不自动跟随 | 使用 `debnas update --branch <分支>`，需交互终端手输 `yes`，无校验，完成后仍为分支安装 |

- `--tag` 和 `--branch` 不能同时使用；`--transport` 只改变本次下载平台，不改变已保存的 `cn/global` 来源。
- `debnas update` 只允许更新真正的安装目录，默认 `/opt/debnas`；从源码检出目录直接运行会拒绝，以免覆盖工作树。
- 要从固定版本或分支回到稳定版，重新运行默认的安装命令（不带版本/分支参数）。
- 菜单「更新脚本」会按当前安装通道执行更新：稳定版调用不带参数的 `debnas update`，固定版本确认后调用 `debnas update --tag <版本>`，分支确认后调用 `debnas update --branch <分支>`。三种情况都保持原安装通道，不会自动升级，也不会把稳定版改成固定版本。

### 来源

`debnas region cn|global` 查看或写入 `/opt/debnas/RELEASE` 的来源标记。它只决定之后选源的优先顺序，不立即改写 APT/Docker 配置。环境变量 `DEBNAS_REGION` 只临时覆盖；成功执行 `debnas update` 后，本次生效来源会被写回持久标记。

## 常用环境变量

环境变量只对当前命令或进程有效，**DebNAS 不再读取旧的运行时配置文件**（`/etc/debnas/debnas.conf` 即使存在也会被忽略）。请把变量写在同一条命令前：

```shell
DEBNAS_FAIL2BAN_IGNORE_LAN=1 debnas run fail2ban
```

| 环境变量 | 作用 | 备注 |
|---|---|---|
| `DEBNAS_REGION=cn\|global` | 临时覆盖下载来源 | 优先级高于持久标记；成功执行 `debnas update` 后，本次生效值写入 `/opt/debnas/RELEASE` |
| `DEBNAS_FORCE_YES=1` | 自动确认通用确认框；让 `mail-account` 在配置完整时跳过重配询问（安全环境方案中不生效）；让 `sys-patches` 直接检测一次，让 `hosts-sync` 直接更新一次 | 不能越过分支安装、分支更新的 `yes` 确认，不能越过卸载确认，不能跳过安全环境中的邮件账户配置 |
| `DEBNAS_ADD_USER_TO_SUDO=0` | 运行基础工具时不修改 sudo 用户组 | 默认会自动把首个普通用户加入 |
| `DEBNAS_ADD_USER_TO_DOCKER=0` | 安装 Docker 时不修改 docker 用户组 | 默认会自动加入；`docker` 组等同 root 权限 |
| `DEBNAS_COCKPIT_BEHIND_PROXY=1` | 让 Cockpit 信任反向代理传来的转发头 | 默认关闭；仅在受信反向代理之后使用，需要重新运行 Cockpit 面板模块 |
| `DEBNAS_DOCKER_REGISTRY_MIRRORS="地址1,地址2"` | 自定义 Docker 镜像加速地址 | 每个地址须为合法 HTTP(S)，会**替换**默认加速列表；需要运行「配置镜像加速」 |
| `DEBNAS_FAIL2BAN_GEOIP=0` | 关闭 Fail2ban 告警邮件中的 IP 归属地查询 | 默认开启，会向 `ipinfo.io` 查询；重新运行 Fail2ban 模块后生效 |
| `DEBNAS_FAIL2BAN_IGNORE_LAN=1` | 放行本机直连的私有局域网来源 | 默认不放行；重新运行 Fail2ban 模块后生效 |
| `THREAT_MAX_ENTRIES=65536` | 威胁 IP 封禁每个协议族保留的条目上限 | 有效范围 `4096`–`1048576`；默认 `65536`；不是给单个 IP 的白名单 |
| `DEBNAS_REPO_45DRIVES_URL`、`DEBNAS_REPO_45DRIVES_KEY_URL` | 临时改用其他 45Drives 仓库/公钥下载地址 | 只接受合法 HTTP(S) 地址，密钥指纹校验保持不变 |
| `DEBNAS_REPO_TAILSCALE_URL`、`DEBNAS_REPO_TAILSCALE_KEY_URL` | 临时改用其他 Tailscale 仓库/公钥下载地址 | 只接受合法 HTTP(S) 地址，仍校验固定密钥指纹 |
| `DEBNAS_SUPPORT_KEEP=5` | 默认支持包目录保留的最近文件数 | 默认 5；仅对未指定 `--output` 的默认目录生效 |

::: warning 临时值不会自动跟着定时任务走
Cron 任务使用统一的命令环境，不会继承你在交互终端里临时设置的环境变量。例如用 `THREAT_MAX_ENTRIES` 临时提高了上限，后续定时任务仍按默认上限执行。需要长期生效的参数，请使用对应工具自己的持久配置或统一定时入口。
:::

## 模块 ID 对照

命令行中的模块 ID 与主菜单显示名对应如下，顺序与菜单一致。一键部署的 `basic`、`secure` 只作为方案，不是可运行模块 ID。

| 分类 | 显示名称 | 模块 ID |
|---|---|---|
| 基础系统 | 配置软件源 | `sources` |
| 基础系统 | 安装基础工具 | `basic-tools` |
| 管理面板 | 安装 Cockpit 面板 | `cockpit` |
| 管理面板 | 安装 45Drives 官方插件 | `cockpit-45drives` |
| 管理面板 | Cockpit 外网访问 | `cockpit-ext` |
| 管理面板 | 安装虚拟机组件 | `vm-components` |
| 管理面板 | Cockpit 接管网络 | `cockpit-net` |
| 管理面板 | 登录页壁纸 | `wallpaper` |
| 安全防护 | 配置安全加固 | `security` |
| 安全防护 | 自动安全更新 | `auto-updates` |
| 安全防护 | 配置防火墙 | `firewall` |
| 安全防护 | 配置 Fail2ban | `fail2ban` |
| 安全防护 | 威胁 IP 封禁 | `threat-ips` |
| 容器管理 | 安装 Docker CE | `docker-ce` |
| 容器管理 | 配置镜像加速 | `docker-mirror` |
| 容器管理 | 部署容器应用 | `docker-apps` |
| 通知服务 | 配置邮件账户 | `mail-account` |
| 通知服务 | 登录邮件通知 | `login-mail` |
| 系统维护 | 检查兼容性 | `sys-check` |
| 系统维护 | 检查系统更新 | `sys-patches` |
| 系统维护 | 查询服务状态 | `service-query` |
| 系统维护 | 定时任务概览 | `timer-manager` |
| 系统工具 | 同步 Hosts | `hosts-sync` |
| 系统工具 | 安装 Tailscale | `tailscale` |
| 系统工具 | ACL 权限管理 | `acl-manager` |
| 系统工具 | 配置 BBR 加速 | `bbr` |

`auto-updates` 支持 `enable`、`disable`、`status` 三个参数；`threat-ips` 支持 `enable`、`disable` 两个参数。其他模块的参数可通过 `debnas run <模块ID>` 查看模块自己的菜单或提示。不确定时使用主菜单。

## 定时任务

当前会登记周期任务的模块与默认调度：

| 模块 | 默认调度 | Cron 表达式 |
|---|---|---|
| 威胁 IP 封禁（`threat-ips`） | 每天 00:15 | `15 0 * * *` |
| 同步 Hosts（`hosts-sync`） | 每天 00:30 | `30 0 * * *` |
| 登录页壁纸（`wallpaper`） | 每天 00:45 | `45 0 * * *` |
| 检查系统更新（`sys-patches`） | 每天 01:00 | `0 1 * * *` |
| 自动安全更新（`auto-updates`） | 每天 01:15 | `15 1 * * *` |

任务写入 root 的 crontab，带有 `# DEBNAS-CRON: <模块ID>` 标记，命令格式为：

```text
0 0 * * * DEBNAS_CRON_MODE=1 /usr/local/bin/debnas run <模块ID> # DEBNAS-CRON: <模块ID>
```

「系统维护 → 定时任务概览」只读查看。`debnas cron disable` 只删除计划，不修改模块的启用标记、软件包和配置文件。对 `auto-updates` 执行该命令后，DebNAS 的自动更新任务停止，Debian 自带的 `apt-daily.timer` 和 `apt-daily-upgrade.timer` 保持停用状态；要停用该功能，请在「安全防护 → 自动安全更新」中选择“禁用自动安全更新”。

## 文件与日志位置

| 路径 | 用途 |
|---|---|
| `/opt/debnas` | DebNAS 程序目录。更新时会整树替换；不要把它当作长期保存自定义配置或数据的目录 |
| `/usr/local/bin/debnas` | 全局命令入口 |
| `/etc/debnas` | DebNAS 配置目录，包含通知邮箱文件 `notify_email` 和 Hosts 域名清单 `conf.d/hosts-sync-domains.conf` |
| `/var/lib/debnas` | 运行数据目录：`state/` 保存模块结果与启用标记，`threat-ips/` 保存威胁 IP 配置与诊断状态，`support/` 保存支持包，`manifest` 保存文件清单 |
| `/var/log/debnas` | 模块日志 `run-<模块ID>-<日期>-<时间>.log` 与卸载报告 `uninstall-report-<时间>.txt`。脚本清理修改时间超过 30 天的 `.log` 文件，不删除卸载报告 |
| `/usr/local/libexec/debnas` | 供 PAM 与 Fail2ban 调用的辅助脚本：`login-notify.sh`、`fail2ban-mail.sh`、`fail2ban-host-ip.sh` |
| `/run/debnas` | root 运行时的临时文件目录，进程退出后清理 |
| `/var/log/history` | 安全加固启用后，交互式 bash 的用户命令历史 |

`/var/lib/debnas/manifest` 只记录 DebNAS 写入或改过的系统文件，用于追踪；它不保存原文件，**不能当作备份或卸载回滚依据**。模块状态里的 `last_result=success` 也只代表最近一次运行结果，不代表系统当前一定健康。

## 诊断与支持包

### 只读诊断

```shell
debnas doctor
```

检查系统、磁盘、APT 源、网络连通性、DebNAS 状态、关键服务和版本兼容性，共 7 部分。脚本只报告，不自动修复。其中“模块：N 个”是最近一次运行结果为成功的模块数量，不是 26 个模块的当前健康检查。7 项检查全部完成时返回 `0`，报告中有警告时同样返回 `0`，请阅读具体输出。

### 文件清单

```shell
debnas files
```

默认查看自有目录摘要、被改过的系统文件、DebNAS 定时任务、审计目录。可用 `--all`、`--own`、`--system`、`--cron`、`--audit` 选择部分，`--json` 输出 JSON Lines（每行一个 JSON 对象）。`debnas paths` 则查看自有目录/自有文件并列出系统文件清单；只接受可选的 `--json`。这些命令都不会恢复文件。

### 生成排障支持包

```shell
debnas export-support
debnas export-support --output /root/debnas-support.tar.gz --include-doctor
```

默认输出到 `/var/lib/debnas/support/debnas-support-<时间>.tar.gz`，文件权限为 600，默认目录只保留最近 5 份（可用 `DEBNAS_SUPPORT_KEEP` 调整）。指定 `--output` 时不会自动清理旧包。

支持包默认包含：

- 系统版本、主机、内核和当前下载来源的摘要（安装通道与版本记录在 `meta/RELEASE`）；
- DebNAS 自有路径和文件清单；
- `/etc/debnas` 配置（**排除 `notify_email`**）；
- `/var/lib/debnas/state` 状态、manifest、威胁 IP 配置；
- `/var/log/debnas` 最近 7 天的顶层 `*.log`（不含卸载记录）。

默认**不包含** `/etc/exim4/passwd.client`。加 `--include-secrets` 才会连同通知邮箱和邮件授权码一起打包；加 `--include-doctor` 会先运行诊断并把结果加入包中。

::: warning 分享前先检查
即使没有 `--include-secrets`，日志、状态和主机信息中仍可能包含 IP、用户名、邮箱、域名或路径。请先确认接收方可信并检查包内内容，不要直接把支持包公开发到网上。
:::
