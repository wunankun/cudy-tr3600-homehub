# 系统架构

## 硬件与系统

| 项目 | 当前值 |
| --- | --- |
| 路由器 | Cudy TR3600 v1.0 |
| 系统 | OpenWrt 25.12-SNAPSHOT |
| 内核 | Linux 6.12.94 |
| 管理地址 | `192.168.88.1` |
| 代理核心 | Homeproxy / Mihomo |
| 面板入口 | LuCI 侧栏“控制中心”，视图名 `cudyhub` |
| 远程访问 | Tailscale |

## 文件分层

### 1. LuCI 前端

源码：`src/router/www/luci-static/resources/view/cudyhub.js`

路由器路径：`/www/luci-static/resources/view/cudyhub.js`

整个 HomeHub 是一个单文件 LuCI 视图，主要分成三层：

- `css`：全部样式都限定在 `#ch` 下，覆盖并避开 LuCI 的全局样式冲突。
- `ICONS` 与 `ico()`：内联 SVG 图标。
- `view.extend({ render(data) })`：读取后端状态并渲染 8 个页面。

8 个页面依次是首页、联网、代理、规则、过滤、设备、远程、USB。页面切换由前端 `paint()` 完成，不会整页刷新。

前端通过三个 RPC 调用后端：

| RPC | 作用 |
| --- | --- |
| `cudyhub status` | 返回系统、网络、代理、广告、设备、USB、Tailscale 等状态 |
| `cudyhub scan` | 扫描附近 Wi-Fi，用于选择中继上游 |
| `cudyhub change` | 提交设置变更，参数为 `op`、`value`、`extra` |

### 2. rpcd 包装层

源码：`src/router/usr/libexec/rpcd/cudyhub`

路由器路径：`/usr/libexec/rpcd/cudyhub`

这个 Shell 脚本做两件事：

- `change` 请求先用 `/var/run/homehub/change.lock` 加非阻塞文件锁，防止并发保存导致配置互相覆盖。
- 其余调用转交给 `lua /etc/homehub/manager.lua "$@"`。

LuCI 与 rpcd 的权限声明分别在：

- `src/router/usr/share/luci/menu.d/cudyhub.json`
- `src/router/usr/share/rpcd/acl.d/cudyhub.json`

### 3. 后端管理逻辑

源码：`src/router/etc/homehub/manager.lua`

路由器路径：`/etc/homehub/manager.lua`

`manager.lua` 负责状态采集和所有写操作，主要函数如下：

| 函数 | 作用 |
| --- | --- |
| `state()` | 采集完整状态并返回给前端 |
| `scan()` | 扫描无线网络 |
| `change(a)` | 分发所有设置操作 |
| `rebuild()` | 把基础配置、运行时偏好、固定 ISP、规则组重建为 Mihomo 配置 |
| `diagnose()` | 执行体检并尝试自动修复 |
| `probe_static()` | 测试固定 ISP SOCKS5 出口 |
| `fix_ip()` | 设置或解除 DHCP 固定 IP |
| `wifi()` | 修改路由器自身 Wi-Fi 名称和密码 |
| `schedule()` | 保存每日定时重启时间 |
| `relay()` / `switch()` / `stage()` | 切换无线中继和有线 WAN |
| `usb_change()` | 处理 USB 联网、共享、写入权限和备份 |

`change` 支持的主要操作：

`policy`、`node`、`countryauto`、`speed`、`update`、`subscription`、`stable`、`aiNode`、`adsPause`、`adsResume`、`fixip`、`wifi`、`schedule`、`relay`、`saved`、`forget`、`wired`、`boost`、`backup`、`tailscale`、`diagnose`、`usbNet`、`usbShare`、`usbWrite`、`usbPriority`、`usbPair`、`usbDisk`、`usbBackup`。

### 4. 配置合成

路由器上的配置关系：

```text
/etc/homehub/base.json
        +
/etc/homehub/prefs
        +
/etc/homehub/static-node.json
        |
        v
   manager.lua rebuild()
        |
        v
/etc/homeproxy/candidate.yaml
        |
        v  mihomo -t 校验
/etc/homeproxy/config.yaml
        |
        v
     Mihomo 重载
```

关键点：

- `base.json` 是基础结构，包含订阅来源、DNS、规则提供者等。
- `prefs` 保存用户在面板里的动态选择，例如模式、广告开关、稳定节点分配、设备直连和固定 IP 相关状态。
- `static-node.json` 保存固定 ISP 的 SOCKS5 地址、端口、用户名、密码。
- `last-good` 保存上一次可用配置，体检和恢复时使用。
- 配置文件只在 `mihomo -t` 校验通过后才替换线上配置。

### 5. 代理运行层

- Mihomo 的 Unix API Socket：`/var/run/homehub/api.sock`
- 策略路由表：`10990`
- 代理 TUN 设备：`homevpn`
- 默认模式：`rule`
- IPv4 DNS：国内使用 `223.5.5.5`、`119.29.29.29`，国外使用 DoH
- IPv6：关闭，避免旁路泄漏
- 规则库本地目录：`/etc/homeproxy/*.mrs`
- 规则库由 Mihomo 每 `86400` 秒自动刷新

### 6. 启动脚本与硬件控制

- `/etc/init.d/homehub`：开机创建运行时目录、启动维护任务、恢复已保存的中继。
- `/etc/init.d/homeusb`：打开 USB 供电、启动 USB 联网、扫描存储。
- `/etc/homehub/fan`：风扇挡位控制。
- `/etc/homehub/maintenance`：周期性维护。
- `/etc/homehub/usb-net`、`usb-disk`：USB 联网与磁盘管理。
- `/etc/hotplug.d/.../92-homeusb`：USB 网卡和块设备热插拔处理。
- `/etc/homehub/tailscale-ctl`：Tailscale 状态查询与控制。

## 网络模式

### 有线 WAN

墙上网口或光猫网线接入 WAN。默认路由走 WAN，代理路由表 `10990` 继续接管需要代理的流量。

### 无线中继

路由器连接上游 Wi-Fi，生成 `office_tmp` 接口。中继可以保存为 profile，下次启动自动恢复。临时中继只在当前运行期生效，重启后清除。

### USB 联网

手机通过数据线共享热点，生成 `usbwan` 接口。联网优先级可在面板里选择：

- 自动：有线 WAN → USB → 无线中继
- 优先 USB
- 优先无线中继

## 代理分流

代理模式有三类：

| 模式 | 行为 |
| --- | --- |
| `rule` 国内直连 | 国内站点与国内 IP 直连，境外流量走 `Pick` |
| `all` 全局代理 | 除本地网络和广告拦截外，默认流量走 `Pick` |
| `direct` 全部直连 | 停用代理分流，保留广告过滤 |

`Pick` 的选择来源包括：

- `Auto`：在全部节点里自动选速
- `CountryAuto`：在选定国家范围内自动选速
- 手动节点
- 稳定服务专用组：`OpenAIStable`、`ClaudeStable`、`GoogleStable`、`GeminiStable`
- 固定 ISP 专用组：`StaticISP`

## 稳定节点

`manager.lua` 的 `stable_services` 定义 4 个服务及匹配域名：

- `openai`：OpenAI、ChatGPT、Codex、静态资源相关域名
- `claude`：Claude 与 Anthropic 域名
- `google`：Google 搜索、账号、Gmail、Drive 等
- `gemini`：Gemini、AI Studio、Generative Language API 等

每个服务在 `prefs.stable.<key>` 里保存 `enabled` 与 `node`。前端里的每个开关只更新自己的服务，不影响其他三个服务。

固定 ISP 节点名为 `US-Static-ISP`。它通过 `StaticRelay` 拨号，再交给 `StaticISP` 选择组，使用独立 SOCKS5，不参与全局自动选速和按国家自动选速。

## 广告过滤

目前有三套广告规则：

| 规则 ID | 来源 | 用途 |
| --- | --- | --- |
| `ads` | `https://anti-ad.net/mihomo.mrs` | 国内广告与追踪 |
| `ads-global` | `legiz-ru/mihomo-rule-sets` 的 OISD Small | 国外广告与追踪 |
| `ads-compat` | MetaCubeX `category-ads-all` | 国外补充规则 |

前端“广告过滤”页面有两个独立开关：

- 国内广告：`prefs.ads`
- 国外广告：`prefs.adsForeign`

`rebuild()` 根据开关分别写入 `RULE-SET,...,REJECT`。按设备跳过广告时，会在规则条件上排除对应源 IP。

## 固定 IP

固定 IP 由 `fixip` 操作管理，写入 OpenWrt DHCP 静态租约。面板只允许输入最后三位，固定前缀为 `192.168.88.`，范围 `100–249`。

前端设备页采用按需展开方式：

- 每台设备在名称旁只显示一个入口，文本为“固定 IP”或“已固定 IP · 编辑”。
- 点击入口后在该设备下方展开编辑栏，包含末三位输入、保存、取消、解除固定。
- 同时只展开一台设备的编辑栏。
- 按回车保存，按 Esc 取消。

更完整的界面修改说明见 [editing-guide.md](editing-guide.md)。
