# 关于项目

主菜单最下面的「关于项目」放的是 DebNAS 自身的事：查看项目信息、更新 DebNAS、切换下载来源，以及卸载脚本。

## 项目简介

显示项目简介、作者、项目地址和当前安装的 DebNAS 版本。只读，不改任何东西。

## 更新脚本

检查并安装 DebNAS 自己的新版本。这里更新的是 `/opt/debnas` 里的程序和内置文件，不会更新 Debian 系统软件包，也不会动你的 Docker 容器。

**操作路径**：主菜单 → **关于项目 → 更新脚本**

1. 检查当前版本和最新稳定版。所有安装通道都可以检测：已经是最新就结束；固定版本或分支安装发现新版本时也会提示，但不会自动升级。
2. 有新版本时会询问是否更新，确认后下载发布包、校验 SHA-256，再替换为新版本。
3. 更新成功后不会自动退出菜单，当前界面里运行的仍是旧版本；退出菜单（按 `Q`）后重新执行 `debnas`，就是新版本了。

**做完会看到**：`debnas doctor` 的「版本」一节里，「已记录版本」和「当前代码版本」相同，版本一致性显示“一致”。

::: tip 更新通道说明
菜单「更新脚本」会按当前安装通道更新：稳定版执行不带参数的 `debnas update`，固定版本确认后执行 `debnas update --tag <版本>`，分支安装确认后执行 `debnas update --branch <分支>`。更新后保持原安装通道，不会自动升级，也不会把稳定版改成固定版本。
:::

::: warning 会覆盖安装目录里的手工修改
更新会整体替换 `/opt/debnas` 下的 `bin/`、`lib/`、`modules/`、`config/`、`compose/`、`install.sh`、`README.md` 和 `LICENSE`，你在 `/opt/debnas/config` 或 `/opt/debnas/compose` 里手动改过的内容会被覆盖。`/etc/debnas` 和 `/var/lib/debnas` 在安装目录之外，会保留并随版本自动迁移。更新完成但安装标记、全局命令或迁移步骤失败时，会提示「新版本代码已部署，但……」，按提示运行 `debnas doctor`，修复后再走一次更新即可，不要直接重新下载覆盖。
:::

只更新 DebNAS 自身。Debian 的更新请用「系统维护 → 检查系统更新」或「安全防护 → 自动安全更新」。

## 下载来源

在 **国内 `cn`** 和 **国际 `global`** 两种来源策略之间切换。它决定 DebNAS 下载更新、挑选软件源和 Docker 源时的优先顺序。

**操作路径**：主菜单 → **关于项目 → 下载来源**，按提示确认切换。也可以在 root 终端执行：

```shell
debnas region          # 查看当前设置
debnas region cn
debnas region global
```

切换后，来源保存在 `/opt/debnas/RELEASE` 的 `region=` 字段里，之后的下载和选源都按新策略走。

::: tip 切换不会立刻改现有的软件源
换完来源，已经配好的 APT 源和 Docker 源不会自动重写。想马上换 Debian 软件源，去「基础系统 → 配置软件源」；想重新挑 Docker CE 源，去「容器管理 → 安装 Docker CE」。环境变量 `DEBNAS_REGION` 优先于这里保存的来源，且成功执行一次 `debnas update` 后，本次生效的来源会写回 `/opt/debnas/RELEASE`。
:::

## 卸载脚本

把 DebNAS 自己从系统里移除，并在删除前生成一份变更记录，方便你知道它动过哪些系统文件。

**操作路径**：主菜单 → **关于项目 → 卸载脚本**，在终端里确认卸载（这一步不能跳过确认）。

确认后先在 `/var/log/debnas/uninstall-report-<时间>.txt` 生成卸载报告；报告生成失败会停止卸载。报告写好后，DebNAS 会删掉自己的程序、命令、配置、状态，以及它写入的定时任务和登录通知配置，然后退出菜单。若部分清理失败，会提示「部分项目失败」并保留对应文件。

::: warning 卸载不等于恢复出厂设置
卸载**只移除 DebNAS 自身**，以下内容全部保留：

- 已安装的软件包和系统服务（包括 Docker、Tailscale、Exim4）。
- 各模块写进系统的配置：APT 源、sysctl 配置、防火墙区域和 IPSet、Fail2ban 配置、`/etc/hosts` 内容、`/etc/docker/daemon.json`、SSH/PAM 中非 DebNAS 管理的部分。
- `/var/lib/docker` 的 Docker 数据、`/var/lib/tailscale` 的 Tailscale 数据、`/var/log/debnas/` 的日志和卸载报告、`/var/log/history/` 的命令历史。

卸载不会撤销模块对系统做过的修改，也不会删共享数据或用户文件。确认卸载前可以看一眼卸载报告。
:::

::: details 技术细节
- 会被移除的：`debnas` 命令、`/opt/debnas`、`/etc/debnas`、`/var/lib/debnas`、`/usr/local/libexec/debnas`，以及 DebNAS 写入的 root crontab 条目和登录通知配置。
- 卸载报告包含待移除项目、模块状态摘要、DebNAS 写入或修改过的系统文件、APT 历史记录、保留目录和最终执行结果。
- 目前没有 `debnas uninstall` 子命令。菜单起不来但安装程序和公共库还在时，可在 root 终端执行 `bash install.sh --uninstall` 转到菜单卸载页；连安装程序也坏了时，同一命令会做最小清理（不生成报告，只删能识别的 DebNAS 文件和配置）。`DEBNAS_FORCE_YES` 不能跳过卸载确认。
:::

---

[返回功能指南](/guide/script-introduction/)
