# 快速开始

跟着下面几步，几分钟内把 DebNAS 装好、打开菜单。自动化脚本支持 Debian 12 和 Debian 13（amd64）。

## 1. 准备好系统

如果还没装 Debian，先按 [Debian 系统最小化安装](/guide/debian-minimal-installation/) 装一台。装好能 SSH 登录就行，其他都不用管。

## 2. 登录并切换到 root

用装系统时创建的普通用户通过 SSH 登录，然后切到 root：

```shell
su -
```

之后的安装和日常维护命令都在 root 下执行。

## 3. 运行安装命令

国内用户直接用这条（下载来源 `cn`，从 Gitee 获取安装器和程序包）：

```shell
bash <(wget -qO- https://gitee.com/kekylin/debnas/raw/main/install.sh)
```

安装器会下载并校验程序包（SHA-256），部署到 `/opt/debnas`，自动完成数据迁移，然后直接进入交互菜单。如果机器上已经装过 DebNAS，会直接覆盖更新并保留配置和状态。

::: details 其他安装方式（国际来源、固定版本、开发分支）
**国际来源**：把下载来源切成 `global`：

```shell
bash <(wget -qO- https://gitee.com/kekylin/debnas/raw/main/install.sh) global
```

**这次改从 GitHub 下载**：来源仍是 `cn`，只是安装器和程序包改走 GitHub：

```shell
bash <(wget -qO- https://github.com/kekylin/debnas/raw/main/install.sh) cn@github
```

`cn@github` 里，`@` 前面是下载来源，后面是本次下载通道，不是分支名。

**固定版本安装**：以 `v1.0.0` 为例，换成你要的版本号：

```shell
bash <(wget -qO- https://gitee.com/kekylin/debnas/raw/main/install.sh) v1.0.0
```

**分支安装**：只在开发调试时用。分支源码不做完整性校验，安装器会要求你在终端里亲手输入 `yes` 才继续：

```shell
bash <(wget -qO- https://gitee.com/kekylin/debnas/raw/main/install.sh) dev
```

安装器所有参数和版本通道的区别见[高级参考](/guide/advanced-reference/#更新与安装通道)。
:::

## 4. 在菜单里部署功能

### 把基础环境一次装好（推荐）

在菜单里选 **一键部署 → DebNAS 基础环境**。它会按顺序把软件源、基础工具、Cockpit 面板、Cockpit 网络接管、Docker CE、Docker 镜像加速和查询服务状态都做完。

其中「Cockpit 接管网络」只在一定条件下才会切换网络配置（已安装 NetworkManager、使用 `interfaces` 的 DHCP 配置，且没有静态接口、桥接、绑定、VLAN、无线、自定义钩子、netplan 或 systemd-networkd 配置）。切换时可能换 IP 或短暂断线；不满足条件就会跳过并提示。详细条件见 [Cockpit 接管网络](/guide/script-introduction/panel#cockpit-接管网络)。

### 需要安全加固就选安全环境

在菜单里选 **一键部署 → DebNAS 安全环境**。走到第 5 步「配置邮件账户」时会停下来：按屏幕提示填发件邮箱、SMTP 授权密码和通知邮箱；如果以前配过，会问你要不要重新配置。测试邮件验证通过后，方案会继续把后面的步骤跑完。

### 查看管理入口

方案结束后回到主菜单，选 **系统维护 → 查询服务状态**，里面会列出 Cockpit、Portainer 等已经可以访问的地址。

## 5. 打开管理界面

装好 Cockpit 后，浏览器打开 `https://服务器IP:9090`，用平时登录系统的普通用户账户登录（root 默认不能登录 Cockpit）。之后的管理、共享和容器部署大多都可以在浏览器里完成。

## 6. 常用命令

- 打开管理菜单：`debnas`
- 查看系统诊断：`debnas doctor`
- 功能怎么用：[功能指南](/guide/script-introduction/)
- 更新 DebNAS、切换下载来源、卸载：[关于项目](/guide/script-introduction/about-project)
- 遇到问题：[遇到问题](/guide/troubleshooting/)
