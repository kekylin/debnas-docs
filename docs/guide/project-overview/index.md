# 项目概览

DebNAS 提供两种把 Debian 变成 NAS 的方式，按自己的情况选择其中一条即可，不需要两条路都走。

| 方式 | 适合谁 | 从哪里开始 |
|---|---|---|
| 脚本部署（推荐） | 第一次使用，希望快速完成基础环境 | [快速开始](/guide/getting-started/) |
| 手动部署 | 想逐步了解每一步做了什么，或系统不在脚本支持范围内 | [系统安装](/guide/debian-minimal-installation/) |

> 两种方式在 Cockpit、Docker、Tailscale、Hosts 等功能上有重叠。使用脚本时，请以[功能指南](/guide/script-introduction/)为准；手动部署页面作为原理与命令参考。

## 脚本部署

- 安装程序并打开菜单：见[快速开始](/guide/getting-started/)。
- 第一次使用：先运行「一键部署 → DebNAS 基础环境」。
- 按需添加功能：在[功能指南](/guide/script-introduction/)中按任务或主菜单查找。
- 需要安全加固：运行「一键部署 → DebNAS 安全环境」，在第 5 步「配置邮件账户」按提示填写并验证，或确认保留已有配置。

## 手动部署

不依赖自动化脚本，按顺序逐项完成：系统安装 → 系统初始化 → 安装管理面板 → 系统调优 → 安全防护 → 存储管理 → 安装 Docker。各章节入口见左侧「手动部署」目录。

## 扩展教程

虚拟机、黑群晖、ImmortalWrt 软路由、SMB 文件共享、Nginx 反代限制国外 IP、Tailscale 内网穿透等独立教程，见左侧「扩展教程」目录。

## 更多帮助

- [功能指南](/guide/script-introduction/)：脚本功能说明
- [遇到问题](/guide/troubleshooting/)：故障排查步骤
- [常见问题](/guide/faq-debnas/)：概念与行为解释
- [高级参考](/guide/advanced-reference/)：命令行、环境变量、模块 ID 和文件位置
