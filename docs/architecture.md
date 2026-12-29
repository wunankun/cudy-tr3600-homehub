# 系统架构

## 硬件与系统

| 项目 | 当前值 |
| --- | --- |
| 路由器 | Cudy TR3600 v1.0 |
| 系统 | OpenWrt 25.12-SNAPSHOT |
| 内核 | Linux 6.12.94 |
| 管理地址 | 从当前 LAN 接口动态读取 |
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

页面生命周期内还维护三套全局交互：

- `ensureHomeHubHead()`：幂等注入 manifest、主题色、Apple 主屏幕 meta、图标和 `viewport-fit=cover`。
- `updateGuard()`：在内容区外显示 90 秒保护横幅，按 `guard.deadline` 计算倒计时，并发送带 `id` 的心跳。
- `showSaveDock()` / `hideSaveDock()`：在移动端为尚未保存的规则、过滤、设备、温控和通知修改提供统一底部保存栏。

8 个页面依次是首页、联网、代理、规则、过滤、设备、远程、存储。页面切换由前端 `paint()` 完成，不会整页刷新。每个页面只放本域设置，不在内容区放跨页面跳转按钮。

页面职责：

| 页面 | 负责内容 |
| --- | --- |
| 首页 | 运行概览、系统资源、可折叠温控曲线、运行事件、体检与定时重启 |
| 联网 | 有线 WAN、USB 联网、联网优先级、无线中继、本机 Wi-Fi、已保存网络、网络诊断与断网自愈 |
| 代理 | 分流模式、节点、自动选速、稳定节点、固定出口、订阅更新 |
| 规则 | 自定义规则、白名单、黑名单与匹配顺序 |
| 过滤 | 国内/国外广告开关、临时暂停、规则库 |
| 设备 | 固定 IP、按设备代理直连和广告例外 |
| 远程 | Tailscale 状态、子网路由、登录授权与通知提醒 |
| 存储 | USB 磁盘与共享、配置备份与配置快照 |

前端通过三个 RPC 调用后端：

| RPC | 作用 |
| --- | --- |
| `cudyhub status` | 返回系统、`lan`/`system`、网络、代理、广告、设备、USB、Tailscale 等状态 |
| `cudyhub scan` | 扫描附近 Wi-Fi，用于选择中继上游 |
| `cudyhub change` | 提交设置变更，参数为 `op`、`value`、`extra` |

PWA 静态资产位于 `src/router/www/luci-static/resources/homehub/`：

- `manifest.json`：中文名称、`/cgi-bin/luci/admin/homehub` 入口、独立窗口显示和 192/512/maskable 图标。
- `icon.svg`、`icon-180.png`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`：黑白线框 HomeHub 图标。
- 不注册 Service Worker：登录态、状态接口和敏感局域网数据都不做离线缓存，避免旧页面或凭据残留。
- 移动端样式只在 `#ch` 内加安全区、`100dvh` 回退、16px 输入字号与底部保存栏；新增 flex `gap` 必须保留 `.ch-no-flex-gap` 间距回退，并继续避免 `replaceChildren` 等旧 Safari 不支持的方法。

### 2. rpcd 包装层

源码：`src/router/usr/libexec/rpcd/cudyhub`

路由器路径：`/usr/libexec/rpcd/cudyhub`

这个 Shell 脚本负责统一入口与并发保护：

- 先创建权限 `700` 的 `/var/run/homehub`；`call change` 以及会写配置、切换网络或维护保护的 CLI 入口会获取 `/var/run/homehub/change.lock`。
- 加锁范围包括 rpcd 的 `change`，以及 CLI 的 `import`、`switch`、`bootretry`、`boot`、`init`、`guardinit`、`guardcheck`、`maintain`、`thermal`、`croninit`、`relayresume`。
- `call change` 遇到锁占用时立即返回 JSON `{"error":"正在保存其他设置，请稍后再试"}`；其余上述后台命令会每秒重试一次，最多等待 120 秒，仍拿不到锁就以退出码 `75` 结束，避免叠加执行或无限等待。`maintenance` 调用 `cudyhub maintain` 失败时会跳过本分钟后续工作，下一分钟 cron 再试。
- `refresh`、`netdiag`、`probe-static` 不占用 `change.lock`，只写各自的运行期文件（任务提示、诊断报告与固定出口测速结果），不会阻塞面板保存。只读的 `status`、`scan` 与 `list` 同样不加锁，`scan` 只把扫描缓存写入 `/var/run/homehub/scan`，不改持久配置。
- 实际业务仍转交给 `lua /etc/homehub/manager.lua "$@"`。

`later()` 启动后台任务时显式关闭 fd 8 和 fd 9，避免子进程长期持有维护锁或 `change.lock`。

`/etc/homehub/fan` 是独立的硬件加速循环，直接调用 `manager.lua thermal`，只读写 sysfs、`prefs`、`/var/run/homehub/` 运行标记，并可能追加高温事件到 `events.log`；不改配置文件，因此有意不占用 `change.lock`，避免与用户保存设置互相阻塞。不要把这一例外扩展到任何配置写入口。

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
| `rebuild()` | 把基础配置、运行时偏好、固定出口、规则组重建为 Mihomo 配置 |
| `diagnose()` | 执行体检并尝试自动修复 |
| `probe_static()` | 测试固定出口 SOCKS5 连接 |
| `fix_ip()` | 设置或解除 DHCP 固定 IP |
| `wifi()` | 修改路由器自身 Wi-Fi 名称和密码 |
| `schedule()` | 保存每周重启日期与时间，并生成带星期字段的 cron 任务 |
| `relay()` / `switch()` / `stage()` | 切换无线中继和有线 WAN |
| `usb_change()` | 处理 USB 联网、共享、写入权限和备份 |
| `snapshot_create()` / `snapshot_delete()` / `snapshot_items()` | 创建、删除、列出配置快照；只返回脱敏元数据 |
| `guard_begin()` / `guard_note_applied()` / `guard_check()` / `guard_confirm()` / `guard_rollback()` | 90 秒保护期、心跳、联网检查、确认和自动回滚 |
| `log_event()` / `read_events()` / `trim_events()` | 追加 JSONL 运行事件，限制条数并输出最近记录 |
| `thermal_validate()` / `thermal_apply()` | 校验温控曲线并驱动风扇档位与高温告警 |
| `notify_save()` / `notify_test()` / `notify_send()` / `notification_checks()` | 保存私密通知配置、发送测试、去重触发提醒 |
| `netdiag_run()` | 主动探测直连/代理出口、DNS、分流与四个稳定服务 |
| `watchdog_run()` / `periodic()` | 断网自愈状态机与每分钟维护汇总 |

`change` 支持的主要操作：

`policy`、`node`、`countryauto`、`speed`、`update`、`subscription`、`stable`、`aiNode`、`adsPause`、`adsResume`、`fixip`、`wifi`、`schedule`、`relay`、`saved`、`forget`、`wired`、`boost`、`backup`、`tailscale`、`diagnose`、`usbNet`、`usbShare`、`usbWrite`、`usbPriority`、`usbPair`、`usbDisk`、`usbBackup`、`guard`、`guardHeartbeat`、`events`、`thermal`、`notify`、`netdiag`、`watchdog`、`snapshot`。

`manager.lua` 的 CLI 还提供后台维护入口：`guardcheck <token>`、`init`、`guardinit`、`croninit`、`maintain`、`thermal`、`netdiag`、`switch`、`boot`、`bootretry`、`import`、`refresh`、`probe-static`、`relayresume`。其中写配置或恢复网络的任务通过 rpcd 包装层加锁；`refresh`、`netdiag`、`probe-static` 与 `fan` 的例外见上。

### 4. 配置合成

路由器上的配置关系：

```text
/etc/homehub/base.json（缺失时读取 base.default.json）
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

- `base.json` 是用户基础结构，包含订阅来源、DNS、规则提供者等；文件不存在时读取通用 `base.default.json`，存在但损坏时不会静默回退。
- `prefs` 保存用户在面板里的动态选择，例如模式、广告开关、稳定节点分配、设备直连和固定 IP 相关状态。
- `static-node.json` 保存固定出口的 SOCKS5 地址、端口、用户名、密码，以及可选显示名 `label` 和中转节点关键字 `relay`。
- `last-good` 保存上一次可用配置，体检和恢复时使用。
- 配置文件只在 `mihomo -t` 校验通过后才替换线上配置。替换后若写入 `prefs` 失败，会恢复旧 `config.yaml`（原先不存在则删除）并如实报错；订阅导入写入 `base.json` 失败时，会用导入前快照恢复白名单中的 `nodes.yaml`、`config.yaml`、`prefs` 与 `base.json` 等文件。

### 5. 保护、快照与运行状态

HomeHub 的长时间状态和敏感辅助配置都在 `/etc/homehub/`，运行期临时标记在 `/var/run/homehub/`：

| 路径 | 权限 | 作用 |
| --- | --- | --- |
| `/etc/homehub/prefs` | `600` | 用户偏好，包含 `thermal`、`watchdog`、站点与设备设置 |
| `/etc/homehub/events.log` | `600` | JSONL 运行事件；`status` 返回最近 20 条，首页展示最新 12 条，超过 120 行时保留最后 100 行 |
| `/etc/homehub/snapshots/<id>/` | 目录 `700`，文件 `600` | 最多 6 份配置快照；`meta.json` 与白名单配置副本 |
| `/etc/homehub/guard/` | 目录 `700`，文件 `600` | 当前 90 秒保护期的元数据与修改前配置副本 |
| `/etc/homehub/notify.json` | `600` | Bark/ntfy 通知地址与阈值，默认关闭，不通过状态接口返回 |
| `/etc/homehub/notify-state.json` | `600` | 订阅到期/流量提醒冷却、上次测试和脱敏错误 |
| `/etc/homehub/heal-state.json` | `600` | 断网起始时间、恢复阶段、冷却和最近动作 |
| `/var/run/homehub/link.json` | 运行期，TTL 180 秒 | 中继执行参数与 `_at`；过期自动删除 |
| `/var/run/homehub/pending` | 运行期，TTL 300 秒 | 待校验订阅 `{"url":...,"at":...}`；过期自动删除 |
| `/var/run/homehub/boot-retry` / `boot-retry-at` | 运行期，TTL 600 秒 | 开机中继重试标记与时间戳；过期时成对清理 |
| `/var/run/homehub/netdiag.json` | 运行期 | 最近一次主动网络诊断报告 |
| `/var/run/homehub/proxy-traffic.json` | 运行期 | 按无线设备 IP 累计的代理上下行字节与活动连接游标 |
| `/var/run/homehub/boost-until` | 运行期 | 风扇加速结束时间戳 |
| `/var/run/homehub/maintenance-last` | 运行期 | 最近一次核心维护成功时间 |

`/var/run/homehub/` 目录权限为 `700`，运行期文件由 `umask 077` 或 `write_private()` 创建并保持 `600`。
运行标记在读取时会检查 TTL 并自动清理；`boot-retry` 必须同时存在时间戳且未超过 600 秒才生效，避免后台任务丢锁或异常退出后永久阻塞切换、自愈与开机重试。

#### 配置快照

- 快照使用固定白名单：`/etc/config/network`、`wireless`、`firewall`、`dhcp`、`ksmbd`，`/etc/homehub/` 下的 `prefs`、`profiles`、`active`、`reboot-time`、`base.json`、`static-node.json`、`notify.json`、`last-good`、`usb-priority`、`usb-disabled`、`usb-share`、`usb-write`、`usb-backup-disabled`，Homeproxy `config.yaml`、`nodes.yaml`，以及 `/etc/crontabs/root`。不接受前端传入路径。
- 修改本机 Wi-Fi、切换/关闭/移除中继、切换 USB 联网、调整联网优先级、恢复快照前会自动创建快照；订阅导入前会创建“更换订阅前自动快照”；也可以手动创建。
- 快照的 `meta.json` 只保存 `id`、`time`、`kind`、固定摘要与文件存在/缺失清单，不含凭据；`status.snapshots` 只返回 `id`、`time`、`kind` 与摘要，不返回文件内容、路径或凭据。
- 恢复快照前先再创建“恢复配置快照前自动快照”，再建立保护 guard；恢复文件后在存在代理配置时执行 `mihomo -t` 校验，并确认 `# homehub-maintenance` 维护任务可写入，任一步失败都会回滚并返回错误。恢复时会先删除旧 `/var/run/homehub/temp.json`，再读取恢复后的 UCI SSID 得到 `expectedWifi`。
- 恢复完成后后台重新加载网络、防火墙、DNS、Wi-Fi、Homeproxy 与 cron，并调用 `cudyhub relayresume`；如果恢复后的 `active` 对应已保存中继，会重新连接真实中继。恢复同样受 90 秒保护，随后按 SSID/运行态、管理心跳、无线客户端与 Tailscale 重新确认。

#### 90 秒自动回滚保护

- `guard_begin()` 在危险修改写入前复制受保护文件到 `/etc/homehub/guard/files/`（网络类修改使用 `network_guard_files`：`/etc/config/` 的 `network`、`wireless`、`firewall`、`dhcp` 和 `/etc/homehub/` 的 `profiles`、`active`、`usb-priority`、`usb-disabled`；快照恢复使用完整 `snapshot_files`），记录唯一 `id`、创建时间、标签、原始存在/缺失清单、可选期望 SSID（元数据键 `expected`；中继、关闭/移除中继和快照恢复都会保护当前或目标 AP SSID），以及 `proxy_guard`（建立保护时不是 `direct` 模式且 Mihomo 与策略路由 `10990` 已生效）。它不复制也不伪恢复 `/var/run/homehub/temp.json` 的旧 SSID。
- 应用完成后 `guard_note_applied()` 计算受保护文件的 SHA-256 指纹，设置 `applied_at`、`ready_at`，并把 `deadline` 重设为应用完成后的 90 秒；Wi-Fi 修改与快照恢复会在此把期望 SSID 写入 `expected`（快照恢复来自恢复后的 `expectedWifi`），快照恢复还会按恢复后的 `prefs.mode` 更新 `proxy_guard`，此前的配置切换期间不会被误判超时。
- `status.guard` 未启用时返回 `{"pending":false}`，启用时只返回 `pending`、`id`、`kind`、`scope`、`label`、`summary`、`deadline`、`remaining`、`ready`、`rollingBack`。网络类修改的 `kind`/`scope` 为 `network`，本机 Wi-Fi 为 `wifi`，快照恢复为 `kind=network`、`scope=restore`。保护存在时，`change` 会阻止除确认、回滚与心跳之外的其他操作，直到保护结束。
- 页面每 5 秒发送 `guardHeartbeat`（带 `id`），刷新 `/var/run/homehub/guard-seen`；切换到其他页面横幅仍然存在。
- 用户点击“确认连接正常”后 `guard_confirm()` 校验文件指纹一致，再移除保护并记录事件。
- 到期时若网络保持健康则自动保留并记录事件；健康检查先验证上游联网，`proxy_guard` 为真时还会调用 `internet_health()` 检查 Mihomo、策略路由 `10990` 与代理出口。无法联网，或本机 Wi-Fi、中继与快照恢复后 SSID 不一致、管理心跳失效且无线客户端与 Tailscale 均不在线时，`guard_rollback()` 恢复保护文件、删除旧 `temp.json`、清理 `link.json`/`boot-retry`/`boot-retry-at`/`changing` 并重载涉及的服务。
- 若回滚后恢复出的 `active` 对应已保存中继，除开机 `init` 外的回滚会后台调用 `cudyhub relayresume` 重新连接真实中继并再次确认；`relayresume` 遇到“请等待本次切换”时会 8 秒后重试。开机 `init` 则在同步回滚成功后自行恢复中继。
- 本机 Wi-Fi、中继切换和快照恢复保护会同时检查 UCI/运行态 SSID、心跳新鲜度、无线客户端是否在线以及 Tailscale 是否在线；公网正常但既无管理心跳、无无线客户端、Tailscale 也不在线时仍判定为管理失联。
- 如果保护期内受保护文件又被其他操作修改，`guard_rollback()` 会取消回滚并记录事件，绝不覆盖后续修改。所有调用 `guard_rollback()` 的分支都会检查返回值并如实报错；恢复失败时保留保护目录供维护任务重试或排查。
- 路由器重启时，`cudyhub init` 在执行中继恢复之前先检查未确认 guard：存在则先同步回滚，再恢复已保存中继。若这次回滚失败，会保留 guard、把 `deadline` 置为 `0` 交给每分钟维护继续重试，并跳过本次开机的中继恢复。

#### 事件、诊断与自愈

- 事件写入使用固定级别（`info`/`ok`/`warn`/`err`）和固定类型（`boot`、`relay`、`subscription`、`thermal`、`heal`、`guard`、`snapshot`、`notify`、`system`、`schedule`）；消息清控制字符、截断到 240 字节，不写入通知 URL、订阅地址、Wi-Fi 密码或节点凭据。
- 首页“运行事件”显示最新 12 条，支持确认后清空；`status.events` 返回最近 20 条。事件文件超过 120 行时由每分钟维护裁剪为最后 100 行，不会无限增长。
- 联网页“网络诊断与自愈”主动探测直连出口 IP/地区、代理出口 IP/地区、国内与国外 DNS、国内直连/国外代理以及 OpenAI、Claude、Google、Gemini 四个稳定服务；公网出口由第三方服务查询，结果只写入 `/var/run/homehub/netdiag.json`，不写入事件。
- 自愈开关保存在 `prefs.watchdog.enabled`，缺省视为开启。`watchdog_run()` 用连续失败时间而不是单次失败计数：约 180 秒无法正常联网才动作，任一探测成功后重置。代理健康同时探测多个境外目标，并区分核心/API、策略路由、DNS 和具体节点线路；短于 180 秒、未触发通知也未执行修复的瞬时波动不写事件，真正可见的异常恢复时记录失败原因、持续时长以及是否执行过自动修复。
- 自愈跳过未确认 guard、配置切换中、`link.json` 待执行（TTL 180 秒）、`boot-retry` 待执行（TTL 600 秒）、开机不足 120 秒和已关闭开关的状态；过期标记读取时会自动清理，不会永久卡住自愈。
- 上游网络异常时，有已保存中继就先重连，否则拉起 WAN/USB 与 DNS；下一阶段重载网络与 DHCP，最后才重启代理核心。确认 Mihomo 进程/API 异常或策略路由丢失时重启 Homeproxy 与 DNS；DNS 异常先重启 dnsmasq，连续失败后再重启核心。纯节点线路故障只刷新当前“全球自动”或“按国家自动”分组并重选可用线路，手动节点不会被静默切换，也不会因节点故障重启核心。每次动作记录事件并采用冷却与退避，健康 5 分钟后清空状态；不会自动重启路由器。

#### 温控与通知

- `prefs.thermal` 默认 `thresholds: [55,65,72,80]`、`hysteresis: 3`。阈值必须是整数、严格递增且相邻至少 3°C，最低档 40–75°C，最高档 70–90°C，回差 2–8°C；损坏或缺失时回退默认值。
- `thermal_apply()` 按回差逐档升降风扇，90°C 强制 4 档；传感器读数只接受 `5000..150000` 毫度，缺失或非法时保持当前档位，不误降档。此时 `status.thermal` 返回 `tempValid=false`、`sensorError="温度传感器读数异常"` 并省略 `temp`，顶层 `status` 也带同样字段；首页显示“传感器异常”，体检把“温度与风扇”标为 `err`。加速请求写入 `boost-until = now + 60`，由 `fan` 持续调用 `thermal_apply()`，不再硬编码 `72000`。
- `notify.json` 默认 `enabled=false`、服务 `ntfy`（可选 `bark`）、仅 HTTPS。局域网/私有 IP 或 `.local` 主机名必须显式开启 `allow_private`。域名无论是否允许私网都必须至少解析到一个 IPv4，无法解析会被拒绝；`allow_private=false` 时所有结果还必须是公网地址。解析使用带 3 秒看门狗的子进程（不依赖 `timeout` 命令），并拒绝私网、回环、链路本地、组播以及 `192.0.0.0/24`、`192.0.2.0/24`、`192.88.99.0/24`、`192.175.48.0/24`、`198.18.0.0/15`、`198.51.100.0/24`、`203.0.113.0/24` 等保留段。若本机解析结果为 `198.18.0.0/15`（Mihomo Fake-IP），会再向 `223.5.5.5`、`119.29.29.29` 查询真实公网地址后再校验与固定。
- 通知发送通过权限 `600` 的临时 curl 配置文件 `-K` 传 URL，并用 `curl --resolve host:port:ip` 固定已校验 IPv4，结束后删除临时文件；状态只返回 `enabled`、`configured`、`provider`、`allowPrivate`、阈值、`lastTest` 与脱敏 `lastError`，绝不返回完整地址或 token。保存设置时如果未重新填写 URL 且 `allowPrivate` 未变化，不会重复解析 DNS；更换 URL 或服务商会清空旧 `notify-state.json`，避免旧目标的冷却压制新目标。
- 提醒包括订阅到期（默认提前 7 天）、流量达到阈值（默认 90%）和连续断网（默认 3 分钟）。到期与流量提醒发送失败不写冷却，只记录 `notify-state.json` 的 `fail[key]` 并在 5 分钟后重试，成功后才更新 `last[key]`/`lastSent`；连续断网失败写入 `heal-state.json` 的 `offline_retry_at` 并在 5 分钟后重试，成功后才设置 `offline_notified`，恢复联网后清除两个标记。错误事件只记录“通知发送失败”。

### 6. 代理运行层

- Mihomo 的 Unix API Socket：`/var/run/homehub/api.sock`
- 策略路由表：`10990`
- 代理 TUN 设备：`homevpn`
- 默认模式：`rule`
- IPv4 DNS：国内使用 `223.5.5.5`、`119.29.29.29`，国外使用 DoH
- IPv6：关闭，避免旁路泄漏
- 规则库本地目录：`/etc/homeproxy/*.mrs`
- 规则库由 Mihomo 每 `86400` 秒自动刷新

### 7. 启动脚本与硬件控制

- `/etc/init.d/homehub`：开机创建 `700` 运行时目录并异步调用 `cudyhub init`；`init` 会先回滚未确认 guard、确保维护 cron 启用、写入 `boot` 事件，再恢复已保存的中继。若开机回滚失败，会保留 guard、将 `deadline` 置 `0` 并跳过本次中继恢复，由维护任务继续重试。
- `/etc/init.d/homeusb`：打开 USB 供电、启动 USB 联网、扫描存储。
- `/etc/homehub/maintenance`：由 cron 每分钟执行，先以 `flock` 保证单实例并调用 `cudyhub maintain`（统一执行 guard 检查、温控、DNS 检查、通知与自愈），再处理广告暂停到期和 USB 每日备份，最后更新 `maintenance-last`。`maintain` 会获取 `change.lock`，最多等待 120 秒；超时退出 `75` 时本轮直接结束，不更新 `maintenance-last`，下一分钟 cron 再试。
- `/etc/homehub/fan`：风扇加速控制；读取 `boost-until` 并重复调用 `manager.lua thermal`，结束后清除标记并按当前曲线回落。该硬件循环只改动风扇与运行标记、可能追加高温事件，不改配置文件，因此不经过 rpcd 的 `change.lock`。
- `/etc/homehub/traffic`：以 `flock` 保证单实例，每 2 秒调用 `manager.lua traffic`，读取 Mihomo `/connections` 与无线关联表，按当前无线设备 IP 累计非 `DIRECT` 连接的代理上下行增量；只写 `/var/run/homehub/proxy-traffic.json`，不写闪存，也不占用 `change.lock`。
- `/etc/homehub/usb-net`、`usb-disk`：USB 联网与磁盘管理。
- `/etc/hotplug.d/.../92-homeusb`：USB 网卡和块设备热插拔处理。
- `/etc/homehub/tailscale-ctl`：Tailscale 状态查询与控制；`up` 启用并启动开机自启，`down` 关闭并停用开机自启，保证界面关闭状态重启后保持。

维护 cron 行由 `ensure_maintenance_cron()` 写入 `/etc/crontabs/root`，标记为 `# homehub-maintenance`，与 `# homehub-reboot` 共存。现有任务检测会忽略以 `#` 开头的注释行；`schedule()` 写入 crontab、启用或重启 cron 失败时会恢复旧 crontab 与 `reboot-time`。`cudyhub croninit` 可在不重启路由器的情况下补齐并重启 cron、启用 `homehub` 与 `homeusb` 开机服务；完整部署脚本会在上传完成后显式启用这两个服务并调用它。`panel-backup.sh` 只打包当前存在的目标，空白路由器首次部署前会生成带标记的有效备份。

### 8. 移动端与 PWA

- 前端渲染时幂等注入 `manifest.json`、`theme-color`、Apple 与通用移动 Web App meta、180px 主屏图标和 SVG 站点图标，并给 viewport 补充 `viewport-fit=cover`。
- 静态资源统一部署到 `/www/luci-static/resources/homehub/`，权限 `644`，由 `scripts/panel-files.sh` 纳入 UI 与完整部署清单，也进入本地和 sysupgrade 备份。
- 样式只在 `#ch` 内使用 `env(safe-area-inset-*)`、`min-height:100dvh` 回退和 600px 以下 16px 输入字号；底部 `.ch-save-dock` 使用 Grid 与 `grid-gap`，显示时为 `.ch-main` 留出底部空间并上移 toast。
- 不注册 Service Worker。完整 PWA 安装依赖 HTTPS 安全上下文；局域网 HTTP 访问保证图标、manifest 和 iOS 主屏幕快捷方式可用，但 Android 可能只创建普通快捷方式。Tailscale HTTPS 访问时可完整安装，部署不会自动改动 Tailscale 配置。

## 网络模式

### 有线 WAN

墙上网口或光猫网线接入 WAN。默认路由走 WAN，代理路由表 `10990` 继续接管需要代理的流量。

### 无线中继

路由器连接上游 Wi-Fi，生成 `office_tmp` 接口。中继可以保存为 profile，下次启动自动恢复；开机首次连接失败时会在 20 秒和 45 秒后各重试一次，手动切换网络会取消尚未执行的重试。临时中继只在当前运行期生效，重启后清除。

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
- 固定出口专用组：`StaticISP`

## 稳定节点

`manager.lua` 的 `stable_services` 定义 4 个服务及匹配域名：

- `openai`：OpenAI、ChatGPT、Codex、静态资源相关域名
- `claude`：Claude 与 Anthropic 域名
- `google`：Google 搜索、账号、Gmail、Drive 等
- `gemini`：Gemini、AI Studio、Generative Language API，以及 Antigravity 的应用、推理后端、云 API、登录/授权、云存储、PSC 和自动更新端点

每个服务在 `prefs.stable.<key>` 里保存 `enabled` 与 `node`。前端里的每个开关只更新自己的服务，不影响其他三个服务。

固定出口节点名为 `US-Static-ISP`。它通过 `StaticRelay` 拨号，再交给 `StaticISP` 选择组，使用独立 SOCKS5，不参与全局自动选速和按国家自动选速。`static-node.json` 的 `relay` 按字面关键字匹配节点名；未配置或未命中时，依次回退到名称含“洛杉矶”的节点和首个节点。界面显示名可通过 `label` 自定义。

## 广告过滤

目前有三套广告规则：

| 规则 ID | 来源 | 用途 |
| --- | --- | --- |
| `ads` | `https://anti-ad.net/mihomo.mrs` | 国内广告与追踪 |
| `ads-global` | `legiz-ru/mihomo-rule-sets` 的 OISD Small | 国外广告与追踪 |
| `ads-compat` | MetaCubeX `category-ads-all` | 国外补充规则 |

前端“过滤”页面有两个独立广告开关：

- 国内广告：`prefs.ads`
- 国外广告：`prefs.adsForeign`

`rebuild()` 根据开关分别写入 `RULE-SET,...,REJECT`。按设备跳过广告由“设备”页管理，并在规则条件上排除对应源 IP；域名白名单与黑名单由“规则”页统一管理。

## 固定 IP

固定 IP 由 `fixip` 操作管理，写入 OpenWrt DHCP 静态租约。`status.lan` 根据当前 LAN 接口和 UCI DHCP 配置返回地址、前缀、网段与地址池边界；面板只允许输入当前地址池内的末三位，不再写死网段或 `100–249`。

前端设备页采用按需展开方式：

- 每台设备在名称旁只显示一个入口，文本为“固定 IP”或“已固定 IP · 编辑”。
- 点击入口后在该设备下方展开编辑栏，包含末三位输入、保存、取消、解除固定。
- 同时只展开一台设备的编辑栏。
- 按回车保存，按 Esc 取消。

## 远程访问

`status.tailscale` 根据当前 LAN 网段和路由器主机名生成子网路由与设备名。未安装 Tailscale 时返回 `installed=false`，前端显示禁用开关和安装提示，不展示无效的网络数据。

更完整的界面修改说明见 [editing-guide.md](editing-guide.md)。
