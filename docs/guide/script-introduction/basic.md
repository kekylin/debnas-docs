# 基础系统

主菜单的「基础系统」里只有两件事：换软件源、装常用工具。建议装好 DebNAS 后先做一遍，后面的功能会顺畅很多。

## 配置软件源

刚装好的 Debian 默认从国外服务器下载软件，在国内往往很慢，甚至装不上。这个功能帮你把下载地址换成离你更近的镜像站；如果你在国外，也可以换回官方源。

**操作路径**：主菜单 → **基础系统 → 配置软件源**

1. 先选一个大类：官方源、高校源、商业源，或者自定义镜像源。
2. 再选其中具体的镜像站。想用列表之外的镜像，就选「自定义镜像源」，填镜像站的首页地址，例如 `https://mirrors.ustc.edu.cn`。
3. 回车确认，等几秒钟。DebNAS 会替换软件源并刷新软件包列表。

完成后，菜单里会标出当前使用的镜像站。想随时复查，可以运行 `debnas doctor`，在「软件源」一节看到当前地址和连通情况。

::: tip 不知道选哪个？
列表里的高校源和商业源都能用，选哪个都行，以后也可以随时回来换。一键部署等无人值守场景不会弹出菜单，而是按下面的顺序自动探测：

| 顺序 | `cn` 来源 | `global` 来源 |
|---|---|---|
| 1 | 校园网联合镜像站 | Debian 官方 |
| 2 | 清华大学开源软件镜像站 | 校园网联合镜像站 |
| 3 | 中国科学技术大学开源软件镜像站 | 清华大学开源软件镜像站 |
| 4 | 阿里云开源镜像站 | 中国科学技术大学开源软件镜像站 |
| 5 | 华为云开源镜像站 | 阿里云开源镜像站 |
| 6 | Debian 官方 | 华为云开源镜像站 |

最多尝试 3 个可连通的候选；每个候选写入后刷新一次软件包列表，失败就换下一个。全部失败会恢复原来的软件源并提示，然后继续部署方案里的下一步。
:::

可选镜像一览：

| 分类 | 镜像站 | 根地址 |
|---|---|---|
| 官方源 | Debian 官方 | `https://deb.debian.org` |
| 高校源 | 北京大学开源镜像站 | `https://mirrors.pku.edu.cn` |
| 高校源 | 北京外国语大学开源镜像站 | `https://mirrors.bfsu.edu.cn` |
| 高校源 | 华中科技大学开源镜像站 | `https://mirrors.hust.edu.cn` |
| 高校源 | 南方科技大学开源镜像站 | `https://mirrors.sustech.edu.cn` |
| 高校源 | 南京大学开源镜像站 | `https://mirrors.nju.edu.cn` |
| 高校源 | 清华大学开源软件镜像站 | `https://mirrors.tuna.tsinghua.edu.cn` |
| 高校源 | 上海交通大学开源镜像站 | `https://mirrors.sjtug.sjtu.edu.cn` |
| 高校源 | 校园网联合镜像站 | `https://mirrors.cernet.edu.cn` |
| 高校源 | 浙江大学开源镜像站 | `https://mirrors.zju.edu.cn` |
| 高校源 | 中国科学技术大学开源软件镜像站 | `https://mirrors.ustc.edu.cn` |
| 商业源 | 阿里云开源镜像站 | `https://mirrors.aliyun.com` |
| 商业源 | 华为云开源镜像站 | `https://mirrors.huaweicloud.com` |
| 商业源 | 腾讯云开源镜像站 | `https://mirrors.cloud.tencent.com` |
| 商业源 | 网易开源镜像站 | `https://mirrors.163.com` |
| 自定义镜像源 | 输入镜像站根地址 | 示例：`https://mirrors.ustc.edu.cn` |

::: warning 会覆盖原有的软件源配置
- 手动选择会替换 `/etc/apt/sources.list.d/debian.sources`，你之前对它做过的手工修改会被覆盖。旧的 `/etc/apt/sources.list` 会改名为 `/etc/apt/sources.list.<日期时间>.bak` 留底。
- 如果装过 Docker，脚本会同步把 `/etc/apt/sources.list.d/docker.sources` 里的地址换成同一个镜像站。这个文件格式有问题或地址识别不出来时，本次切换会中止，所有软件源保持原样。
- 旧格式的 Docker 源文件（例如 `/etc/apt/sources.list.d/docker.list`）以及 `sources.list` 里的 Docker 条目不会被改写，只会给出告警。
- 自定义地址要以 `http://` 或 `https://` 开头，不能有空格、`?`、`#`，也不要带 `/debian` 或 `/debian-security` 子目录。
- 镜像写进去之后如果刷新失败，配置会保留，同时报错提示你换一个。
:::

## 安装基础工具

后面的功能会用到不少常用工具。这一项一次装好 11 个软件包，顺带把本机第一个普通用户加入 `sudo` 组，方便以后提权。

**操作路径**：主菜单 → **基础系统 → 安装基础工具**

不用填任何内容，执行后等它装完回到菜单即可。

**安装的软件包**：`sudo`、`curl`、`wget`、`git`、`vim`、`exim4`、`gnupg`、`apt-transport-https`、`ca-certificates`、`udisks2-lvm2`、`smartmontools`。其中 `exim4` 只装上，邮箱账户留到「通知服务 → 配置邮件账户」再填。

**做完会看到**：菜单提示完成。DebNAS 会按 `/etc/passwd` 的顺序，挑出第一个 UID 不小于 1000、且不是 `nobody` 的本地用户加入 `sudo` 组，该用户重新登录后就能用 `sudo -v` 验证。

::: warning sudo 组等于完整 root 权限
只把 `sudo` 组授予你信任的人。不想让脚本动用户组，可以在运行前临时设置 `DEBNAS_ADD_USER_TO_SUDO=0`。已经装好的软件包会自动跳过；如果 11 个包全都在，就不会再执行 `apt update`。加入 `sudo` 组失败时只告警，不影响安装本身。
:::

---

[返回功能指南](/guide/script-introduction/)
