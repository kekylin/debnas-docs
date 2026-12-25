---
outline: [2, 4]
---

# Scrutiny

Scrutiny 是硬盘 S.M.A.R.T. 健康监控工具，可持续采集硬盘健康指标并展示历史趋势与故障阈值。本教程使用 Docker Compose 部署 Scrutiny 一体镜像（Web、采集器与 InfluxDB 均在同一容器内）。

## 部署前说明

### 基本信息

- 项目地址：https://github.com/AnalogJ/scrutiny
- 官方文档：https://github.com/AnalogJ/scrutiny/wiki
- 镜像：`ghcr.io/analogj/scrutiny:latest-omnibus`
- Web 端口：`8080`
- 配置目录：`/opt/docker/scrutiny/config`
- InfluxDB 数据目录：`/opt/docker/scrutiny/influxdb`

访问地址示例：`http://192.168.1.20:8080/`

### 配置符号约定

- `★`（`# ★ 需修改`）：必须按实际环境修改；
- `☆`（`# ☆ 按需`）：可选或按需调整。

### 部署前提

- 已安装 Docker 与 Docker Compose；
- 宿主机已安装 `smartmontools`（提供 `smartctl` 命令），用于确认硬盘设备名与 S.M.A.R.T. 支持情况；
- 需要将实际硬盘设备映射到容器，且仅支持能透传 S.M.A.R.T. 信息的物理硬盘；虚拟机虚拟磁盘或 RAID 控制器隐藏的硬盘可能无法读取 S.M.A.R.T. 数据。

## 部署步骤

### 1. 部署准备

#### 1.1 确认硬盘设备名称

在宿主机执行：

```bash
smartctl --scan
```

记录需要监控的硬盘设备路径，例如 `/dev/sda`、`/dev/sdb`、`/dev/nvme0` 等；使用 `lsblk` 可辅助确认设备与挂载点对应关系。

#### 1.2 创建数据目录

```bash
mkdir -p /opt/docker/scrutiny/config /opt/docker/scrutiny/influxdb
```

- `/opt/docker/scrutiny/config`：保存 Scrutiny 配置与 SQLite 数据库；
- `/opt/docker/scrutiny/influxdb`：保存 InfluxDB 历史监控数据。

#### 1.3 编写 Docker Compose 配置

创建 `/opt/docker/scrutiny/docker-compose.yml`，内容如下：

```yaml
services:
  scrutiny:
    image: ghcr.io/analogj/scrutiny:latest-omnibus
    container_name: scrutiny
    restart: unless-stopped
    cap_add:
      - SYS_RAWIO                                     # 读取硬盘 S.M.A.R.T. 数据所需
      # - SYS_ADMIN                                   # ☆ 按需：监控 NVMe 硬盘时启用
    ports:
      - "8080:8080"                                   # ☆ 按需：Web 访问端口
      # - "8086:8086"                                 # ☆ 按需：仅在排查 InfluxDB 时开放
    volumes:
      - /run/udev:/run/udev:ro                        # 设备元数据
      - /opt/docker/scrutiny/config:/opt/scrutiny/config
      - /opt/docker/scrutiny/influxdb:/opt/scrutiny/influxdb
    devices:
      - /dev/sda:/dev/sda                             # ★ 需修改：按 smartctl --scan 结果填写实际硬盘
      # - /dev/sdb:/dev/sdb                           # ☆ 按需：继续添加其他硬盘
```

端口与目录说明：

- `8080:8080`：Scrutiny Web 界面与 API；
- `8086:8086`：InfluxDB 管理端口，仅排查问题时开放；
- `/run/udev`：只读挂载，供采集器识别设备信息；
- `/opt/scrutiny/config`：保存 `scrutiny.yaml` 与数据库；
- `/opt/scrutiny/influxdb`：保存 InfluxDB 历史数据，缺失该目录会导致启动异常；
- `devices`：需要监控的硬盘设备，按实际设备增删；NVMe 硬盘通常需要同时启用 `SYS_ADMIN`。

::: details 扩展说明：常见硬盘与 NVMe 配置（点击展开）

- **多块 SATA/SAS 硬盘**：在 `devices` 中按 `smartctl --scan` 输出的设备路径逐行添加，例如 `/dev/sdc:/dev/sdc`；
- **NVMe 硬盘**：取消 `SYS_ADMIN` 的注释，并按 `smartctl --scan` 输出填写设备路径；部分 NVMe 设备需要使用 `/dev/nvme0:/dev/nvme0` 形式；
- **RAID 控制器**：硬件 RAID 卡后的硬盘通常不能直接透传 S.M.A.R.T.，需要将 RAID 控制器或对应 `/dev/bus/*` 设备传入容器，具体以控制器型号与实测为准。

:::

#### 1.4 启动容器

```bash
docker compose -f /opt/docker/scrutiny/docker-compose.yml up -d
```

查看容器状态：

```bash
docker compose -f /opt/docker/scrutiny/docker-compose.yml ps
```

### 2. 初始化与使用

#### 2.1 访问 Web 界面

浏览器访问 `http://192.168.1.20:8080/`，在「Dashboard」中查看硬盘列表、健康状态、温度与 S.M.A.R.T. 属性。Scrutiny 默认不提供登录认证，请仅在可信网络中访问并限制访问范围。

#### 2.2 手动触发采集与查看结果

采集器默认每天执行一次，也可手动触发采集：

```bash
docker compose -f /opt/docker/scrutiny/docker-compose.yml exec scrutiny /opt/scrutiny/bin/scrutiny-collector-metrics run
```

执行后刷新 Web 界面即可看到最新采集结果。健康检查接口为 `http://192.168.1.20:8080/api/health`。

### 3. 更新与维护

更新前备份 `/opt/docker/scrutiny/config` 与 `/opt/docker/scrutiny/influxdb`，再执行：

```bash
docker compose -f /opt/docker/scrutiny/docker-compose.yml pull
docker compose -f /opt/docker/scrutiny/docker-compose.yml up -d
```

## 相关链接

- GitHub 仓库：https://github.com/AnalogJ/scrutiny
- 官方文档：https://github.com/AnalogJ/scrutiny/wiki
