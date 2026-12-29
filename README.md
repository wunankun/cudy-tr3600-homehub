# Cudy TR3600 HomeHub

<p align="center">
  <strong>为 Cudy TR3600 打造的现代 OpenWrt 控制中心</strong><br>
  网络 · 代理 · 分流 · 广告过滤 · 设备 · 远程 · 存储 · 温控 · 安全回滚
</p>

<p align="center">
  <img src="docs/images/homehub-home.png" alt="HomeHub 首页" width="100%">
</p>

![OpenWrt](https://img.shields.io/badge/OpenWrt-24.10%2B-2f8f5e?style=flat-square)
![LuCI](https://img.shields.io/badge/LuCI-HomeHub-111111?style=flat-square)
![Mihomo](https://img.shields.io/badge/Mihomo-Homeproxy-2f8f5e?style=flat-square)
![Tests](https://github.com/wunankun/cudy-tr3600-homehub/actions/workflows/test.yml/badge.svg)

HomeHub 是面向 **Cudy TR3600 v1.0** 的 OpenWrt + LuCI 控制面板。它把日常最常用的网络、代理、规则、设备管理、远程访问、USB、温控与备份功能集中到一个响应式界面里，同时提供离线测试、静态预览、一键备份、部署校验和失败自动回滚。

项目不依赖云端控制台，所有运行时配置都留在路由器本地；仓库只保存源码、文档和脱敏模板，不包含订阅地址、账号密码、设备列表或备份文件。

## 为什么是 HomeHub

- **一个面板管完整台路由器**：联网方式、代理分流、广告过滤、设备固定 IP、Tailscale、USB、温控和定时任务都在同一处。
- **默认更安全**：危险修改和快照恢复带 90 秒保护期；断网、Wi-Fi 或代理链路异常时自动回滚，维护任务不会擅自重启路由器。
- **为真实网络排障设计**：内置运行事件、网络诊断、服务体检、代理线路健康分类和断网自愈，不只是“能点按钮”。
- **本地可验证**：离线 DOM 回归测试、静态预览、备份、部署和线上哈希校验都有独立命令。
- **适合二次开发**：界面和后端集中在两个主文件，配置、架构、修改指南和运维文档完整。

## 功能一览

| 页面 | 主要能力 |
| --- | --- |
| 首页 | 运行概览、系统资源、温控曲线、运行事件、一键体检、定时重启 |
| 联网 | 有线 WAN、USB 联网、无线中继、联网优先级、Wi-Fi、网络诊断与断网自愈 |
| 代理 | 分流模式、自动/按国家选速、稳定节点组、订阅更新、规则与节点状态 |
| 规则 | 自定义分流、白名单、黑名单与匹配顺序 |
| 过滤 | 国内/国外广告规则、临时暂停、规则库状态 |
| 设备 | 固定内网 IP、按设备代理/直连、广告例外、直连与代理上下行流量 |
| 远程 | Tailscale、子网路由、设备名、登录入口、Bark/ntfy 通知提醒 |
| 存储 | USB 磁盘挂载与共享、配置备份、最多 6 份可回滚配置快照 |

### 核心特性

- **首次安装友好**：缺少 `base.json` 时使用通用模板，导入订阅后再生成个人配置。
- **配置先校验再生效**：Mihomo 配置先写入候选文件，通过 `mihomo -t` 后才替换并重载。
- **保护期与自动回滚**：网络、Wi-Fi、中继和快照恢复支持 90 秒确认期，异常时恢复原配置并重新连接已保存中继。
- **代理自愈**：区分上游网络、DNS、代理核心、策略路由和节点线路问题；节点故障不会直接重启核心。
- **移动端 PWA**：适配手机宽度和安全区，提供 manifest、主题色和图标，不注册 Service Worker。
- **敏感信息隔离**：通知地址、订阅 token、设备状态和运行期凭据不会写入事件日志，也不会被提交到仓库。

## 界面预览

> 截图使用 `tests/fixtures/status.sample.json` 合成数据生成，不包含真实设备或网络信息。

### 桌面端

<p align="center">
  <img src="docs/images/homehub-proxy.png" alt="代理与节点" width="49%">
  <img src="docs/images/homehub-devices.png" alt="局域网设备" width="49%">
</p>

<p align="center">
  <img src="docs/images/homehub-network.png" alt="联网与自愈" width="100%">
</p>

### 手机端

<p align="center">
  <img src="docs/images/homehub-mobile-home.png" alt="手机首页" width="30%">
  <img src="docs/images/homehub-mobile-proxy.png" alt="手机代理" width="30%">
  <img src="docs/images/homehub-mobile-devices.png" alt="手机设备" width="30%">
</p>

## 架构

```mermaid
flowchart LR
  UI["LuCI / HomeHub UI"] --> RPC["rpcd / ubus"]
  RPC --> MGR["manager.lua"]
  MGR --> MH["Mihomo / Homeproxy"]
  MGR --> UCI["OpenWrt UCI & services"]
  MGR --> STATE["/etc/homehub & /var/run/homehub"]
  MH --> NET["Proxy provider & rule sets"]
```

- `cudyhub.js`：单文件 LuCI 视图，包含 `#ch` 作用域样式、图标、页面渲染与交互。
- `manager.lua`：状态采集、配置合成、代理规则、体检、自愈、保护快照和后台维护。
- `rpcd`：对 LuCI 暴露 `status`、`scan`、`change`，并负责并发锁。
- `Mihomo / Homeproxy`：运行代理核心、节点提供方、规则库和 Fake-IP DNS。

详细说明见 [docs/architecture.md](docs/architecture.md)。

## 快速开始

### 环境

- Node.js 20 LTS（推荐，用于离线测试和预览）
- 路由器：已安装 LuCI、Homeproxy/Mihomo、rpcd/ubus、`tar`、`flock`
- 部署需要可用的 root SSH 连接

### 本地测试与预览

```sh
git clone https://github.com/wunankun/cudy-tr3600-homehub.git
cd cudy-tr3600-homehub
npm ci
npm test
npm run preview
```

预览文件生成在 `preview/homehub-*.html`，直接用浏览器打开即可。测试和预览不依赖路由器。

### 部署到路由器

`scripts/router-ssh.sh` 需要一个可执行的 SSH 包装脚本。创建自己的包装脚本并设置 `ROUTER_SSH`：

```sh
cat > ~/router-ssh <<'EOF'
#!/bin/sh
exec ssh root@192.168.88.1 "$@"
EOF
chmod 700 ~/router-ssh
export ROUTER_SSH="$HOME/router-ssh"
```

然后按顺序执行：

```sh
npm run router:status
npm run panel:backup
npm run panel:deploy
npm run panel:verify
```

只修改界面时可以使用：

```sh
npm run panel:deploy:ui
```

完整部署会先备份，再更新运行时代码、启用开机服务并刷新维护 cron；部署脚本不会覆盖订阅、偏好和通知等运行时配置，也不会重启路由器。修改 `manager.lua` 或 init/hotplug 脚本后，建议使用完整部署。

路由器连接、备份和回滚细节见 [docs/router-operations.md](docs/router-operations.md)。

## 配置与安全

仓库只包含示例模板：

- `config/base.example.json`：Mihomo 基础结构、DNS、规则提供方和订阅占位地址。
- `config/prefs.example.json`：运行时偏好示意。

真实运行配置保存在路由器 `/etc/homehub/`，常见文件包括：

- `base.json`：订阅地址与 token
- `prefs`、`profiles`、`last-good`：用户偏好与运行状态
- `notify.json`：通知地址
- `snapshots/`：配置快照

这些文件已在 `.gitignore` 中排除。**不要提交、上传或公开分享**订阅 token、路由器密码、Wi-Fi 配置、通知地址、备份压缩包或包含真实内网信息的日志和截图。

## 项目结构

```text
.
├── src/router/                 # 路由器运行时文件源码
│   ├── etc/homehub/            # manager.lua、维护、流量采样、温控、USB
│   ├── etc/init.d/             # HomeHub / HomeUSB 启动服务
│   ├── usr/libexec/rpcd/       # LuCI RPC 包装层
│   └── www/luci-static/        # HomeHub 前端与 PWA 资源
├── tests/                      # 离线 DOM 回归测试与合成数据
├── tools/                      # 预览生成器和 LuCI 样式快照
├── scripts/                    # 备份、部署、校验和路由器连接
├── config/                     # 脱敏配置模板
├── docs/                       # 架构、配置、修改、运维和改动记录
├── .github/workflows/          # 自动测试
└── README.md
```

## 开发与文档

常用命令：

```sh
npm test                 # 离线回归测试
npm run preview          # 生成 8 个页面的本地预览
npm run router:status    # 查看路由器状态（需要 SSH）
npm run panel:backup     # 备份路由器配置
npm run panel:deploy     # 完整部署
npm run panel:deploy:ui  # 只部署界面与 PWA 资源
npm run panel:verify     # 对比本地源码与线上哈希
```

深入文档：

- [docs/architecture.md](docs/architecture.md)：系统结构、数据流和运行层
- [docs/editing-guide.md](docs/editing-guide.md)：界面、样式、开关、图标和固定 IP 修改指南
- [docs/configuration.md](docs/configuration.md)：代理、DNS、规则库和配置字段
- [docs/router-operations.md](docs/router-operations.md)：连接、备份、部署、验证和回滚
- [docs/changelog.md](docs/changelog.md)：功能变更和设计取舍

## 参与贡献

欢迎提交 Issue 和 Pull Request：

1. Fork 仓库并创建分支。
2. 修改后运行 `npm test` 和 `npm run preview`。
3. 不要提交真实配置、token、密码、设备信息或备份文件。
4. 在 PR 中说明修改内容、验证结果和可能影响的页面。

如果 HomeHub 对你有帮助，欢迎点一个 ⭐ Star，或者分享给正在折腾 Cudy 和 OpenWrt 的朋友。

## 免责声明

本项目与 Cudy、OpenWrt、LuCI、Mihomo 或 Homeproxy 官方没有隶属关系。涉及网络、代理、防火墙和路由器配置的修改请先备份，并自行确认兼容性与风险。
