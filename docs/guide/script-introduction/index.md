# 功能指南

DebNAS 的所有功能都在一个终端菜单里。在 root 终端执行 `debnas` 就能打开：方向键移动，回车确认，`Esc` 返回上一级，`Q` 退出。每次进入一个功能只会执行一项操作，有些功能自带二级菜单（启用 / 禁用等）。

菜单里的分类和名称，跟这里的页面标题一一对应——在菜单里看到什么，就到对应页面查它的用法。

## 我想做什么

不知道功能在哪个分类，先从需求找：

| 我想…… | 去哪里 | 补充 |
|---|---|---|
| 在浏览器里管理服务器 | 管理面板 → 安装 Cockpit 面板 | 之后打开 `https://服务器IP:9090` |
| 和其他设备共享文件（Samba / NFS） | 管理面板 → 安装 45Drives 官方插件 | 装好后在 Cockpit 的 `File Sharing` 页面配置，见[管理面板](/guide/script-introduction/panel#安装-45drives-官方插件) |
| 在浏览器里运行虚拟机 | 管理面板 → 安装虚拟机组件 | |
| 用域名从外网打开 Cockpit | 管理面板 → Cockpit 外网访问 | 域名解析和端口映射要自己准备 |
| 换一个更快的 Debian 软件源 | 基础系统 → 配置软件源 | 一键部署时会自动选镜像 |
| 装 Docker、拉镜像、跑 Portainer | 容器管理 → 安装 Docker CE → 配置镜像加速 → 部署容器应用 | 「部署容器应用」目前就是装 Portainer |
| 收到登录提醒等系统邮件 | 通知服务 → 配置邮件账户 → 登录邮件通知 | 其他模块的提醒邮件也用这里的邮箱 |
| 加固服务器 | 安全防护 → 配置安全加固 / 配置防火墙 / 配置 Fail2ban / 威胁 IP 封禁 | 或者直接跑「一键部署 → DebNAS 安全环境」 |
| 自动安装安全更新 | 安全防护 → 自动安全更新 | 按计划自动装 |
| 只检查有没有更新并邮件提醒 | 系统维护 → 检查系统更新 | 只查不装 |
| 在外面访问家里的设备 | 系统工具 → 安装 Tailscale | 子网代理步骤见[系统工具](/guide/script-introduction/tools#安装-tailscale) |
| 让 GitHub、TMDB 等站点访问顺畅些 | 系统工具 → 同步 Hosts | |
| 单独给某人 / 某组开放目录权限 | 系统工具 → ACL 权限管理 | |
| 优化网络传输性能 | 系统工具 → 配置 BBR 加速 | |
| 查看服务访问地址、确认机器够不够条件 | 系统维护 → 查询服务状态 / 检查兼容性 | 只读检查 |
| 更新 DebNAS、切换下载来源、卸载 | 关于项目 | 见[关于项目](/guide/script-introduction/about-project) |

## 按主菜单分类查找

| 分类 | 包含功能 |
|---|---|
| [基础系统](/guide/script-introduction/basic) | 配置软件源、安装基础工具 |
| [管理面板](/guide/script-introduction/panel) | 安装 Cockpit 面板、安装 45Drives 官方插件、Cockpit 外网访问、安装虚拟机组件、Cockpit 接管网络、登录页壁纸 |
| [安全防护](/guide/script-introduction/security) | 配置安全加固、自动安全更新、配置防火墙、配置 Fail2ban、威胁 IP 封禁 |
| [容器管理](/guide/script-introduction/containers) | 安装 Docker CE、配置镜像加速、部署容器应用 |
| [通知服务](/guide/script-introduction/notifications) | 配置邮件账户、登录邮件通知 |
| [系统维护](/guide/script-introduction/maintenance) | 检查兼容性、检查系统更新、查询服务状态、定时任务概览 |
| [系统工具](/guide/script-introduction/tools) | 同步 Hosts、安装 Tailscale、ACL 权限管理、配置 BBR 加速 |
| [一键部署](/guide/script-introduction/solutions) | DebNAS 基础环境、DebNAS 安全环境 |
| [关于项目](/guide/script-introduction/about-project) | 项目简介、更新脚本、下载来源、卸载脚本 |

## 用之前先知道这几件事

- **会直接改系统**。DebNAS 安装软件、改系统配置，重要数据请提前另存一份。
- **功能之间有先后**。比如部署容器应用前要装 Docker CE，装 45Drives 插件前要装 Cockpit，开登录邮件通知前要有可用的邮件账户。每个功能页都会标明它依赖什么。
- **「启用」会询问定时计划**。登录页壁纸、检查系统更新、同步 Hosts、自动安全更新、威胁 IP 封禁这 5 项，在菜单中点击启用时会询问定时表达式并登记计划（默认调度按模块错峰，在凌晨 00:15 至 01:15 之间，具体时间见各模块页面）；想调整计划可重新进入模块启用一次，禁用时会移除对应计划，所有计划都能在 **系统维护 → 定时任务概览** 里看到。
- **「禁用」不等于卸载**。禁用只会停掉功能，不会卸掉软件或清理之前写入的全部配置。
- **一键部署中途失败会停下**。已完成的步骤不会回滚，修好问题后重跑或单独补做失败的那项就好。

## 三种「更新」别搞混

| 要更新的东西 | 用哪里 |
|---|---|
| DebNAS 本身 | **关于项目 → 更新脚本**，或在 root 终端执行 `debnas update` |
| 看看 Debian 有没有可用更新并邮件提醒 | **系统维护 → 检查系统更新** |
| 自动安装 Debian 安全更新 | **安全防护 → 自动安全更新** |

## 第一次用，建议这么走

1. 按[快速开始](/guide/getting-started/)装好 DebNAS 并进入菜单。
2. 运行 **一键部署 → DebNAS 基础环境**，把常用环境一次配好。
3. 运行 **系统维护 → 查询服务状态**，记下 Cockpit 和 Portainer 的访问地址。
4. 想要登录提醒和安全防护，就再运行 **一键部署 → DebNAS 安全环境**，中途会在「配置邮件账户」停下来让你填邮箱，填好验证通过后会继续。
5. 其他功能按上面的「我想做什么」或主菜单分类去找。

遇到问题看[遇到问题](/guide/troubleshooting/)，概念疑问看[常见问题](/guide/faq-debnas/)，命令行和进阶内容在[高级参考](/guide/advanced-reference/)。
