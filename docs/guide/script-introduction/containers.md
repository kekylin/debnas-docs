# 容器管理

「容器管理」负责把 Docker 装起来、配好下载加速，并提供一键部署 Portainer 的入口。想用 Docker 跑其他应用，通常也是在这里打好底子。

## 安装 Docker CE

给系统装上 Docker 引擎和常用的命令行组件，设置好开机自启，并把你加入 `docker` 组，这样以后不用每次都 `sudo docker`。

**操作路径**：主菜单 → **容器管理 → 安装 Docker CE**

支持 Debian 12 和 Debian 13，运行后等软件包装完即可。

**做完会看到**：菜单显示装好的 Docker 版本号。重新登录一次，执行 `docker ps` 能正常列出容器就可以用了。

::: tip 软件源是怎么选的
Docker 的软件源按你的下载来源自动挑，不用手动指定。`cn` 来源优先用当前的 Debian 镜像站和国内大站，`global` 来源优先用 Docker 官方源。脚本按顺序探测各候选地址，选第一个能通的，不比较速度。

| 顺序 | `cn` 来源 | `global` 来源 |
|---|---|---|
| 1 | 当前非官方 Debian 镜像对应的 Docker CE 地址（使用非官方源时） | Docker 官方源 |
| 2 | 校园网联合镜像站 | 当前非官方 Debian 镜像对应的 Docker CE 地址（使用非官方源时） |
| 3 | 清华大学开源软件镜像站 | 校园网联合镜像站 |
| 4 | 中国科学技术大学开源镜像站 | 清华大学开源镜像站 |
| 5 | 阿里云开源镜像站 | 中国科学技术大学开源镜像站 |
| 6 | 华为云开源镜像站 | 阿里云开源镜像站 |
| 7 | Docker 官方源 | 华为云开源镜像站 |
:::

::: warning docker 组权限等同于 root
脚本会把首个普通用户（UID ≥ 1000，排除 `nobody`）加入 `docker` 组，组成员可以通过容器拿到和 root 一样的权限。本机已经装过 Docker 时，这一项会升级五个组件并补齐缺少的部分。不想自动改用户组，运行前设置 `DEBNAS_ADD_USER_TO_DOCKER=0`。另外，Docker 自己发布的容器端口不经过 Firewalld 的 zone 规则，对公网开端口前请先想清楚范围。
:::

## 配置镜像加速

从 Docker Hub 拉镜像经常很慢甚至超时。这个功能给 Docker 加上几个国内镜像加速地址，加速拉取。

**操作路径**：主菜单 → **容器管理 → 配置镜像加速**

需要已经装好 Docker。`cn` 来源下，默认会追加这三个加速地址：

1. `https://docker.m.ixdev.cn`
2. `https://docker.1ms.run`
3. `https://docker.1panel.live`

你原来配置过的地址会排在前面，脚本只追加还没有的。`global` 来源下不追加国内地址，也不改已有配置。

**做完会看到**：菜单提示配置已更新或无需更改。配置有变化时会自动重启 Docker 使新的地址生效。

::: details 技术细节
- 修改的是 `/etc/docker/daemon.json`，保留里面其他配置项和已有镜像地址；修改后只重启 Docker 服务，不需要 `systemctl daemon-reload`。
- 原文件不是合法 JSON 时脚本直接报错，不会覆盖。文件非空时会用 `jq` 合并配置，`jq` 没装会先通过 APT 安装。
- 地址都已经存在时不写文件、不重启；重启 Docker 失败会恢复修改前的 `daemon.json` 再试一次，仍失败则报错退出。
- 这三个默认地址是第三方服务，可用性不由 DebNAS 保证。可以用环境变量 `DEBNAS_DOCKER_REGISTRY_MIRRORS`（逗号或空格分隔）临时替换默认列表，只对本次运行生效。
:::

## 部署容器应用

在浏览器里管理 Docker 的容器、镜像、网络和数据卷。目前自带的应用是 **Portainer**。

**操作路径**：主菜单 → **容器管理 → 部署容器应用**

需要已经装好 Docker CE。点进去后会自动部署 `compose/` 目录里的所有应用，没有勾选菜单——当前该目录下只有 Portainer 一个。

**做完会看到**：菜单显示部署结果。浏览器打开 `https://服务器IP:9443`，按提示创建 Portainer 管理员账户就能用。Portainer 的 8000 和 9443 端口由 Docker 直接发布，不受 Firewalld 规则限制。首次打开后请尽快创建管理员，长时间不初始化 Portainer 会自动锁定登录，需要重启 `portainer` 容器才能重新初始化。

::: details 技术细节
- Portainer CE `2.27.1`，容器名 `portainer`，重启策略 `always`，端口映射 `8000:8000` 和 `9443:9443`，数据目录 `/opt/docker/portainer`，内存限制 `512M`、CPU 限制 `1.0`。
- 部署前会检查容器是否都在 `running` 状态：都在就跳过；缺失或处于 `exited`/`dead`/`paused` 时执行 `docker compose -p <应用名> up -d`。
- Compose 文件支持 `@name`、`@description`、`@require` 注释，脚本会先递归部署被依赖的应用；依赖缺失、依赖失败或循环依赖时跳过当前应用并记为失败。
- Portainer 容器挂载了 `/var/run/docker.sock`，相当于拥有宿主机 root 权限，请保护好 9443 端口的访问。
:::

---

[返回功能指南](/guide/script-introduction/)
