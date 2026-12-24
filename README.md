# Cudy TR3600 HomeHub

这是 Cudy TR3600 v1.0 路由器上的 OpenWrt 定制面板与配置源码项目。路由器运行 OpenWrt 25.12-SNAPSHOT，代理核心为 Homeproxy/Mihomo，面板名为 **HomeHub**。

项目已经把界面、后端管理脚本、测试、预览工具、备份与部署脚本集中整理，后续可以直接在 Codex 里继续修改。

## 新会话开始

在 Codex 里把 `/Users/wunankun/Documents/cudy-tr3600-homehub` 作为项目目录打开。Codex 会自动读取根目录的 `AGENTS.md`，其中写明安全规则、界面基线和部署流程。

开始修改前可以运行：

```sh
git status
npm test
npm run router:status   # 需要路由器或 Tailscale 当前可达
```

GitHub 私人仓库只保存源码、文档和脱敏模板。真实订阅配置、登录信息、备份、历史工作目录和私有 SSH 辅助脚本都只存在这台 Mac 上。不要删除 `work/`，也不要运行 `git clean -fdx` 或 `git clean -fdX`。

## 当前功能

- 首页：运行概览、系统资源与可配置温控曲线、运行事件（状态返回最近 20 条，首页展示最新 12 条，日志自动裁剪为最近约 100 条）、一键体检与定时重启
- 联网：有线 WAN、USB 联网、联网优先级、无线中继、本机 Wi-Fi、已保存网络、网络诊断与断网自愈
- 代理：分流模式、自动/手动节点、稳定节点、专属固定出口、订阅与更新
- 规则：自定义分流、白名单、黑名单与匹配顺序
- 过滤：国内/国外广告开关、临时暂停与规则库状态
- 设备：按当前 LAN 与 DHCP 池固定内网 IP，管理设备直连和广告例外，并分别显示直连与代理的上下行流量
- 远程：Tailscale 开关、子网路由、设备名、登录入口与 Bark/ntfy 通知提醒
- 存储：USB 磁盘挂载/共享、配置备份与最多 6 份可回滚配置快照
- 首次安装：缺少 `base.json` 时使用通用模板，导入订阅后生成个人配置
- 安全保护：危险网络修改与快照恢复后 90 秒自动回滚保护，适用时同时验证代理链路，失败回滚自动重连已保存中继，重启时先处理未确认配置
- 运行维护：cron 每分钟维护、联网自愈、运行事件、传感器异常检测与可选移动端 PWA 入口

## 安全与隐私

- 修改本机 Wi-Fi、切换中继、调整联网优先级、恢复快照等操作会先创建保护快照，再进入 90 秒确认期。页面顶部会显示倒计时，可“确认连接正常”或“立即回滚”。
- 保护期内若配置无法保持联网（非直连模式还会检查代理链路），或本机 Wi-Fi、中继与快照恢复后 SSID、管理连接不可达，会自动恢复修改前配置并重连已保存中继；快照恢复会按恢复后的模式决定是否检查代理链路。若配置又被其他操作改动，则取消回滚，避免覆盖后续修改。回滚失败会如实提示并保留保护记录供维护任务重试。
- 配置快照包含 Wi-Fi、订阅、固定出口和通知地址等私密信息，只保存在 `/etc/homehub/snapshots/`，目录权限 `700`、文件权限 `600`，面板不展示快照内容或文件路径。恢复前会自动再快照并校验 Homeproxy 与维护任务，任一步失败都会回滚。
- 通知提醒默认关闭。通知地址只保存在权限 `600` 的文件中，不会出现在状态接口、运行事件或错误提示里；默认只允许 HTTPS，域名必须解析到 IPv4 并固定已校验 IP，若本机解析返回 Mihomo Fake-IP 会自动改用公共解析器核验；局域网或私有地址需要显式开启允许。更换通知目标会清空旧冷却，发送失败不占用冷却，约 5 分钟后重试。
- 并发与容错：`call change` 冲突会立即返回提示；后台维护与切换最多等待 120 秒后放弃，诊断和刷新不占保存锁。中继、订阅校验、开机重试等运行标记会自动过期，温度传感器读数异常时首页显示“传感器异常”，体检标为异常且风扇保持当前档位。
- 维护任务、自愈与保护回滚都不会自动重启路由器；只有用户配置的定时重启计划会触发 `/sbin/reboot`。

## 目录结构

```text
.
├── README.md
├── AGENTS.md                         # 给后续 Codex 会话的项目约定
├── package.json                      # 测试、预览、部署命令
├── src/router/                       # 路由器文件的正式源码副本
│   ├── etc/homehub/manager.lua
│   ├── etc/homehub/base.default.json
│   ├── etc/homehub/fan
│   ├── etc/homehub/maintenance
│   ├── etc/homehub/tailscale-ctl
│   ├── etc/homehub/usb-disk
│   ├── etc/homehub/usb-net
│   ├── etc/init.d/homehub
│   ├── etc/init.d/homeusb
│   ├── etc/hotplug.d/...
│   ├── usr/libexec/rpcd/cudyhub
│   ├── usr/share/{luci,rpcd}/...
│   ├── www/luci-static/resources/view/cudyhub.js
│   └── www/luci-static/resources/homehub/   # PWA manifest 与黑白图标
├── tests/
│   ├── panel.test.cjs                # 离线 DOM 回归测试
│   ├── fixtures/status.sample.json   # 合成状态数据
│   └── vendor/luci.js                # 测试用 LuCI 运行库
├── tools/
│   ├── preview.cjs                   # 生成静态页面预览
│   └── vendor/luci-cascade.css       # 实机 LuCI 全局样式快照
├── scripts/
│   ├── router-ssh.sh                 # 自动选本地或 Tailscale SSH 通道
│   ├── router-status.sh              # 查看服务状态
│   ├── panel-backup.sh               # 备份路由器配置
│   ├── panel-deploy.sh               # 部署运行时文件
│   └── panel-verify.sh               # 对比源码与线上哈希
├── config/
│   ├── base.example.json             # Mihomo 基础配置模板
│   ├── prefs.example.json            # 运行时偏好示意
│   └── static-node.example.json      # 固定出口节点字段示意
├── docs/                             # 架构、修改指南、配置、运维与改动记录
├── backups/                          # 私有备份，不提交
├── outputs/                          # 历史截图与私有登录信息
└── work/                             # 历史工作目录、原始固件、构建缓存
```

`src/router` 是路由器文件的正式源码副本；部署后用 `npm run panel:verify` 校验本地与线上哈希。`work/panel/root` 是指向 `src/router` 的兼容软链接，旧脚本仍可使用。

## 常用命令

```sh
# 安装依赖（当前机器已经装好）
npm install

# 离线回归测试
npm test

# 生成 8 个页面的本地预览
npm run preview

# 查看路由器当前状态
npm run router:status

# 只部署界面文件（cudyhub.js 与 PWA 资源）
npm run panel:deploy:ui

# 部署全部运行时代码与 PWA 资源，自动先备份并立即启用维护 cron
npm run panel:deploy

# 对比源码与路由器线上哈希
npm run panel:verify
```

预览生成在 `preview/homehub-{home,network,proxy,rules,filter,devices,remote,usb}.html`。预览会加载与实机一致的 LuCI 全局样式，避免本地看起来正常、路由器上却出现复选框勾号遮罩之类的问题。

只改界面时可运行 `npm run panel:deploy:ui`，它会同时更新 `cudyhub.js` 和 `resources/homehub/` 下的 manifest 与图标。修改后端、维护脚本或启动脚本时使用完整 `npm run panel:deploy`；完整部署会备份线上文件（空白首次安装也会生成标记备份）、更新运行时代码、启用 HomeHub/HomeUSB 开机服务，并调用 `cudyhub croninit` 确保每分钟维护任务已启用，但不会重启路由器。

## 我该改哪里

| 想改的内容 | 修改位置 |
| --- | --- |
| 界面颜色、开关、图标、卡片布局 | `src/router/www/luci-static/resources/view/cudyhub.js` 顶部的 `css` 字符串 |
| 页面内容、按钮交互、固定 IP 编辑栏 | `src/router/www/luci-static/resources/view/cudyhub.js` 的 `paint()` |
| 后端接口、代理规则生成、体检、USB、风扇 | `src/router/etc/homehub/manager.lua` |
| 保护快照、自动回滚、事件、通知、自愈与运行标记 TTL | `src/router/etc/homehub/manager.lua` 顶部公共能力与 `change()` 分支 |
| 每分钟维护与开机恢复 | `src/router/etc/homehub/maintenance`、`src/router/etc/init.d/homehub`、`src/router/usr/libexec/rpcd/cudyhub` |
| 温控曲线与风扇 | `manager.lua` 的 `thermal_*`、`src/router/etc/homehub/fan` |
| PWA manifest、图标与移动端入口 | `src/router/www/luci-static/resources/homehub/`、`cudyhub.js` 的 `ensureHomeHubHead()` 与响应式样式 |
| 默认代理结构、DNS、规则库地址 | `/etc/homehub/base.json`，首次安装回退模板为 `src/router/etc/homehub/base.default.json` |
| 固定出口节点账号与中转关键字 | `/etc/homehub/static-node.json`，参考 `config/static-node.example.json` |
| 稳定节点分组和国家分类 | `manager.lua` 的 `stable_services` 与 `country_defs` |
| 部署与回滚 | [docs/router-operations.md](docs/router-operations.md) |

详细说明见：

- [docs/architecture.md](docs/architecture.md)：系统结构、文件职责和数据流
- [docs/editing-guide.md](docs/editing-guide.md)：以后怎么改界面、开关、图标和固定 IP
- [docs/configuration.md](docs/configuration.md)：代理、DNS、规则库、固定出口配置
- [docs/router-operations.md](docs/router-operations.md)：连接、测试、部署、备份、回滚
- [docs/changelog.md](docs/changelog.md)：已经做过的改动与设计取舍

## 私密文件

下面这些文件包含凭据或运行状态，不要发到聊天、提交到 Git 或公开分享。本机镜像里的真实订阅与固定出口配置、备份与 `*.log` 已由 `.gitignore` 排除，部署脚本也不会覆盖路由器上的运行时配置：

- `src/router/etc/homehub/base.json`：含订阅地址与 token
- 路由器上的 `/etc/homehub/static-node.json`：含固定出口账号密码
- 路由器上的 `/etc/homehub/prefs`、`profiles`、`last-good`、`notify.json`、`notify-state.json`
- 路由器上的 `/etc/homehub/events.log`、`heal-state.json`、`guard/`、`snapshots/`
- `backups/*.tar.gz`：配置备份
- `outputs/TR3600-登录信息.txt`：管理密码
- `work/vpn/auth`、`work/tailscale/tailscaled.state`

部署脚本默认不会覆盖 `base.json`、`static-node.json` 或运行时偏好。

## 设计基线

- 整体黑白线条风格，状态点可使用红、绿、黄。
- 首页保留大状态卡，其他页面只显示普通标题区。
- 开关开启态为绿色 `#2f8f5e`，关闭态为浅灰 `#ececec`。
- 开关尺寸 `40×22`，滑钮为 `16px` 纯白圆形，不显示勾号。
- 设备页顺序为 `[开关] 火箭图标`、`[开关] AD 图标`。
- 固定 IP 默认折叠，每台设备只保留一个入口，点击后展开编辑栏。
- 固定 IP 的前缀和可用末三位范围来自当前 LAN 与 DHCP 配置，不写死网段。
- 每个顶级页面只承担自己的设置，不再放跨页面跳转按钮；仅在侧栏保留“OpenWrt 管理”和“退出”。
- 移动端保留安全区留白；在规则、过滤、设备、温控和通知存在未保存修改时显示底部保存栏。
- PWA 只提供 manifest、主题色和图标，不注册 Service Worker，不通过 Service Worker 缓存登录页、API 或敏感状态。
- 旧版 Safari 兼容优先：不使用 `replaceChildren`、`replaceAll`、`.at()` 或 `structuredClone`；新增 flex `gap` 必须有降级间距。

修改这些基线前，先看 [docs/editing-guide.md](docs/editing-guide.md)。
