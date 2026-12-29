# 配置说明

## 配置分层

路由器上的 HomeHub 配置分三层：

```text
/etc/homehub/base.json         基础代理结构，含订阅地址（不存在时回退到 base.default.json）
/etc/homehub/prefs             用户在面板里的选择和开关
/etc/homehub/static-node.json  固定出口账号与可选显示/中转配置
```

此外还有不参与 `rebuild()` 的辅助状态：保护快照 `/etc/homehub/snapshots/`、当前保护 `/etc/homehub/guard/`、运行事件 `/etc/homehub/events.log`、通知设置 `/etc/homehub/notify.json`、通知去重 `/etc/homehub/notify-state.json` 和自愈状态 `/etc/homehub/heal-state.json`。这些文件包含私密信息或运行状态；`snapshots/` 与 `guard/` 目录权限为 `700`，敏感文件显式写为 `600`。

`manager.lua` 的 `rebuild()` 会把这三份内容合成为 `/etc/homeproxy/config.yaml`。合成后会先写入 `candidate.yaml`，通过 `mihomo -t` 校验，再替换 `config.yaml` 并通知核心重载；如果随后写入 `prefs` 失败，会恢复旧 `config.yaml`（原先不存在则删除）并如实报错。`base.json` 不存在时使用 `/etc/homehub/base.default.json`；如果 `base.json` 存在但内容损坏，会按空配置处理并报错，不会静默覆盖成模板。

本地 `src/router/etc/homehub/base.json` 是当前路由器内容的同步副本，含真实订阅 token，已被 `.gitignore` 排除。可用 `config/base.example.json` 对照结构。
`base.default.json` 部署自 `src/router/etc/homehub/base.default.json`，内容与 `config/base.example.json` 保持一致，由离线测试校验。

## base.json

### 基础字段

| 字段 | 当前值 | 说明 |
| --- | --- | --- |
| `mode` | `rule` | 默认规则模式 |
| `log-level` | `warning` | 核心日志级别 |
| `allow-lan` | `false` | 仅本机进程访问混合端口 |
| `bind-address` | `127.0.0.1` | 混合端口监听地址 |
| `mixed-port` | `7890` | 本地混合端口 |
| `ipv6` | `false` | 关闭 Mihomo IPv6 |
| `tun.enable` | `true` | 启用 TUN |
| `tun.device` | `homevpn` | TUN 网卡名 |
| `tun.stack` | `mixed` | TUN 栈 |
| `tun.mtu` | `1400` | MTU |
| `external-controller-unix` | `/var/run/homehub/api.sock` | 本地 Unix API |
| `profile.store-selected` | `true` | 记住手动选择 |
| `profile.store-fake-ip` | `true` | 保存 fake-ip 映射 |

### 订阅来源

`proxy-providers.provider` 保存订阅来源：

```json
{
  "type": "http",
  "path": "./nodes.yaml",
  "interval": 86400,
  "header": { "User-Agent": "Clash.Meta" },
  "exclude-filter": "...",
  "override": { "skip-cert-verify": false },
  "health-check": { "...": "..." },
  "url": "https://provider.example/subscribe?token=REPLACE_WITH_YOUR_SUBSCRIPTION_TOKEN"
}
```

真实 `url` 包含 token，不要发到聊天或写入文档。首次安装或更换订阅统一在面板“代理 → 订阅与更新”提交：

1. 后端 `subscribe()` 只接受 HTTPS 地址，并先记录待校验任务。
2. `import()` 下载到临时目录并启动临时 Mihomo 验证至少有一个可用节点。
3. 校验通过后写入固定的 `/etc/homeproxy/nodes.yaml`、生成配置并校验 `candidate.yaml`，成功后才保存 `base.json`。
4. 下载、内容、配置校验或写入失败时都会继续使用旧订阅并给出具体原因；写入 `base.json` 失败时会用导入前快照恢复白名单中的 `nodes.yaml`、`config.yaml`、`prefs` 与 `base.json` 等文件，恢复失败也会明确报错。

`rebuild()` 会拒绝模板占位地址（`provider.example` 或 `REPLACE_WITH_YOUR_SUBSCRIPTION_TOKEN`），避免首次安装时尚未填写订阅就覆盖运行配置。

自动节点组使用 `url-test`，周期测速间隔为 1800 秒（30 分钟）；订阅节点健康检查保持每小时一次。面板中的“重新测速”仍会立即触发手动测速。

### DNS

当前 DNS 结构：

- `dns.enable = true`
- `dns.ipv6 = false`
- `dns.enhanced-mode = "fake-ip"`
- `default-nameserver` 与 `proxy-server-nameserver`：`223.5.5.5`、`119.29.29.29`
- `nameserver`：Cloudflare 与 Google DoH
- `respect-rules = false`

修改 DNS 前先确认不会把代理节点域名解析到错误线路。改完必须用 `mihomo -t` 校验，并重新做 DNS 泄漏测试。

### 规则提供者

| 规则 ID | 用途 | 更新地址 |
| --- | --- | --- |
| `cn-sites` | 国内域名直连 | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs` |
| `cn-ip` | 国内 IP 直连 | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/cn.mrs` |
| `non-cn` | 国外域名 | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/geolocation-!cn.mrs` |
| `ads` | 国内广告与追踪 | `https://anti-ad.net/mihomo.mrs` |
| `ads-global` | 国外广告与追踪 | `https://raw.githubusercontent.com/legiz-ru/mihomo-rule-sets/main/oisd/small.mrs` |
| `ads-compat` | 国外广告补充 | `https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/category-ads-all.mrs` |

本地文件都在 `/etc/homeproxy/` 下，自动更新间隔为 `86400` 秒。

### 内网直连与兜底规则

基础规则包含：

```text
IP-CIDR,127.0.0.0/8,DIRECT,no-resolve
IP-CIDR,10.0.0.0/8,DIRECT,no-resolve
IP-CIDR,172.16.0.0/12,DIRECT,no-resolve
IP-CIDR,192.168.0.0/16,DIRECT,no-resolve
AND,((NETWORK,UDP),(DST-PORT,443)),REJECT
RULE-SET,cn-sites,DIRECT
RULE-SET,non-cn,Pick
RULE-SET,cn-ip,DIRECT,no-resolve
MATCH,Pick
```

`rebuild()` 会在这之前插入广告拦截、设备排除条件和稳定服务规则。非直连模式下，UDP/443 的 QUIC 拦截位于国内/国外域名分流之前，让应用回退到 TCP，避免 QUIC 经代理链路卡住。`direct` 模式会跳过 QUIC 拦截并把最终兜底改为 `MATCH,DIRECT`。

`rule` 模式下，App Store 搜索接口 `amp-api-search-edge.apps.apple.com` 固定走 `DIRECT`。部分代理节点会在该接口的 TLS 握手阶段断开，而直连和普通 App Store 列表接口正常；这一规则只影响 App Store 搜索，不改变其他 Apple 域名的分流。

## prefs

`prefs` 是 JSON，保存用户当前选择。示例见 `config/prefs.example.json`。

常用字段：

| 字段 | 含义 |
| --- | --- |
| `mode` | `rule`、`all`、`direct` |
| `ads` | 国内广告开关 |
| `adsForeign` | 国外广告开关 |
| `adsPauseUntil` | 临时暂停到期时间戳 |
| `white` / `black` | 白名单与黑名单域名，换行分隔 |
| `direct` | 直连设备 IP，逗号分隔 |
| `adsBypass` | 跳过广告过滤的设备 IP 数组 |
| `rules` | 自定义规则数组（状态接口中以 `customRules` 返回） |
| `countryAuto` | 国家自动选速的国家标签 |
| `stable` | 4 个服务的固定节点配置 |
| `thermal` | 温控阈值与回差；缺失或非法时使用安全默认值 |
| `watchdog` | 断网自动修复开关，`{"enabled": true 或 false}`，缺省开启 |

`prefs` 只应在路由器上由面板写入。手动改 JSON 前先备份，并保证 JSON 可解析。

### stable 结构

```json
{
  "stable": {
    "openai": { "enabled": true, "node": "节点名称" },
    "claude": { "enabled": false, "node": "节点名称" },
    "google": { "enabled": false, "node": "节点名称" },
    "gemini": { "enabled": false, "node": "节点名称" }
  }
}
```

若启用固定出口，节点名为 `US-Static-ISP`，不需要在这里写地址或密码，后端会从 `static-node.json` 读取。

### thermal 结构

默认值：

```json
{
  "thermal": {
    "thresholds": [55, 65, 72, 80],
    "hysteresis": 3
  }
}
```

- `thresholds` 为 4 个整数摄氏度，对应风扇从关闭到 1 档、1→2、2→3、3→4 的开启阈值，相邻至少相差 3°C；最低阈值范围 40–75°C，最高阈值范围 70–90°C。
- `hysteresis` 为 2–8°C 的整数回差；降档需低于上一阈值减回差，避免在阈值附近来回抖动。
- 达到 90°C 时无论曲线如何都强制最高档；传感器原始读数只接受 `5000–150000` 毫度（5–150°C），缺失或非法时 `status.thermal` 返回 `tempValid=false`、`sensorError="温度传感器读数异常"` 并省略 `temp`，顶层 `status` 也有同样字段。首页对应位置显示“传感器异常”，体检把“温度与风扇”标为 `err`，`thermal_apply()` 保持当前档位，不会误降档。
- 不符合范围、顺序或回差规则的配置会被拒绝保存；文件缺失/损坏时运行时回退默认值。

### watchdog 结构

```json
{
  "watchdog": {
    "enabled": true
  }
}
```

该开关只控制断网自动修复状态机；关闭后仍记录连续断网状态并按通知设置发送断网提醒，但不执行中继重连、WAN/USB 续租或代理重启。连续异常达到约 180 秒、发送过断网通知或实际执行过修复时才会写入运行事件；更短的瞬时波动只在状态文件中记录，不再刷屏。恢复事件会写明失败原因、持续时长以及期间是否已自动修复。代理健康会同时探测多个境外目标并区分核心/API、策略路由、DNS 和具体节点线路：自动节点故障时只刷新当前自动分组并重选线路，手动节点不会被静默切换；只有确认核心异常或策略路由丢失才重启 Homeproxy，DNS 异常先重启 dnsmasq，连续失败后才重启代理核心。状态机仍会避让未确认保护期、正在切换的网络、`link.json` 待执行（180 秒 TTL）、待执行的开机重试（`boot-retry` + `boot-retry-at`，600 秒 TTL）、开机不足 120 秒和明确的关闭状态。过期运行标记在读取时会自动清理，避免任务中断后永久阻塞自愈或切换。

## static-node.json

固定出口账号仅保存在路由器 `/etc/homehub/static-node.json`，本地没有真实副本。

字段：

```json
{
  "server": "198.51.100.42",
  "port": 1080,
  "username": "REPLACE_WITH_USERNAME",
  "password": "REPLACE_WITH_PASSWORD",
  "label": "专属固定出口",
  "relay": "中转节点名称关键字"
}
```

`manager.lua` 会生成：

- 节点 `US-Static-ISP`：SOCKS5，UDP 关闭，IPv4
- `dialer-proxy = StaticRelay`：经中转节点拨号
- 选择组 `StaticISP`

`label` 是界面显示名，省略时显示“专属固定出口”。`relay` 是订阅节点名称里的字面关键字，不需要写正则；后端会转义后用于筛选。未配置 `relay` 或没有节点包含该关键字时，依次回退到名称含“洛杉矶”的节点和首个节点。状态接口同时返回当前 `label` 与 `relay` 供面板展示。

## notify.json

通知提醒默认关闭，配置保存在 `/etc/homehub/notify.json`，权限 `600`。下面是脱敏示例，不要填入真实 token 或推送地址：

```json
{
  "enabled": false,
  "provider": "ntfy",
  "url": "https://ntfy.sh/REPLACE_WITH_TOPIC",
  "allow_private": false,
  "expiryDays": 7,
  "trafficPercent": 90,
  "offlineMinutes": 3
}
```

- `provider` 支持 `ntfy` 与 `bark`。Bark 地址格式为 `https://api.day.app/REPLACE_WITH_DEVICE_KEY`。
- 默认只允许 HTTPS；回环、链路本地和组播地址会被拒绝，局域网/私有 IP 地址或 `.local` 主机名必须显式设置 `allow_private: true` 并在面板开启“允许局域网或私有地址”。域名无论是否允许私网都必须至少解析出一个 IPv4，无法解析会被拒绝；`allow_private: false` 时所有解析结果还必须是公网地址。解析使用带 3 秒看门狗的子进程（不依赖 `timeout` 命令），并拒绝 `192.0.0.0/24`、`192.0.2.0/24`、`192.88.99.0/24`、`192.175.48.0/24`、`198.18.0.0/15`、`198.51.100.0/24`、`203.0.113.0/24` 等保留段。若本机解析返回 `198.18.0.0/15` Fake-IP，会自动向 `223.5.5.5`、`119.29.29.29` 查询真实公网 IPv4 后再固定，兼容系统 DNS 指向 Mihomo 的安装环境。
- 解析通过的域名会在发送时用 `curl --resolve host:port:ip` 固定到已校验 IPv4，避免校验后 DNS 变化把请求导向内网；保存设置时如果未重新填写 URL 且 `allow_private` 未改变，不会重复解析 DNS。
- `expiryDays` 为 1–30 天，`trafficPercent` 为 50–99%，`offlineMinutes` 为 1–30 分钟。
- 状态接口只返回 `enabled`、`configured`、`provider`、`allowPrivate`、`expiryDays`、`trafficPercent`、`offlineMinutes`、`lastTest` 和脱敏 `lastError`，绝不返回 `url`。保存、测试、清除操作也不会在事件或提示中回显地址。
- 发送时通过临时权限 `600` 的 curl 配置文件 `-K` 传递目标并在完成后删除；订阅/流量去重状态保存在 `/etc/homehub/notify-state.json`。提醒发送失败不会占用冷却，而是写入 `fail[key]` 与 `lastError`，5 分钟后重试；更换地址或服务商时会清空旧去重状态。
- 触发提醒包括订阅即将到期、订阅流量达到阈值和连续断网。订阅到期默认 24 小时冷却、流量阈值默认 12 小时冷却，只有发送成功才更新 `notify-state.json` 中的 `last[key]`/`lastSent`；连续断网发送失败只更新 `heal-state.json` 的 `offline_retry_at` 并在 5 分钟后重试，成功后才设置 `offline_notified`，网络恢复后清除两个标记，避免失败后每分钟反复推送。

## 快照与 90 秒保护

### 快照范围

每次危险修改、手动创建或恢复前自动创建的快照保存在 `/etc/homehub/snapshots/<id>/`，目录权限 `700`，`meta.json` 与 `files/` 内文件权限 `600`。固定白名单为：

- `/etc/config/network`、`wireless`、`firewall`、`dhcp`
- `/etc/config/ksmbd`
- `/etc/homehub/prefs`、`profiles`、`active`、`reboot-time`、`usb-priority`、`usb-disabled`、`usb-share`、`usb-write`、`usb-backup-disabled`
- `/etc/homehub/base.json`、`static-node.json`、`notify.json`、`last-good`
- `/etc/homeproxy/config.yaml`、`nodes.yaml`
- `/etc/crontabs/root`

最多保留 6 份，超出后删除最旧快照。快照的 `meta.json` 只保存 `id`、时间、类型、摘要和文件存在/缺失清单，不含凭据；`status.snapshots` 只返回 `id`、时间、类型和固定摘要，不返回文件内容或路径。

恢复快照前会先创建当前状态快照并开始 90 秒保护；恢复文件后在存在代理配置时验证 Homeproxy 配置，并确保 `# homehub-maintenance` 维护任务可写入，任一步失败都会自动回滚恢复前状态并返回错误。恢复完成时先清除旧 `/var/run/homehub/temp.json`、`link.json` 与 `boot-retry` 标记，读取恢复后的 UCI SSID 得到 `expectedWifi`，并按恢复后的 `prefs.mode` 决定是否检查代理链路，再后台重新加载网络、防火墙、DNS、Wi-Fi、代理与 cron，并调用 `cudyhub relayresume`。若恢复后的 `active` 对应已保存中继，会重新连接真实中继，再由保护期按 SSID/运行态、管理心跳、无线客户端与 Tailscale 确认结果。

### guard 状态

保护状态保存在 `/etc/homehub/guard/`，目录权限 `700`，文件权限 `600`。它不是用户可手工编辑的配置；恢复或保护失败时会保留现场。未启用时 `status.guard` 只返回 `{"pending":false}`；启用时会暴露：

| 字段 | 含义 |
| --- | --- |
| `pending` | 是否处于保护确认期 |
| `id` | 保护 token，供确认、回滚和心跳校验 |
| `kind` / `scope` | 保护类型与范围；网络修改为 `network`/`network`，本机 Wi-Fi 为 `wifi`/`wifi`，快照恢复为 `network`/`restore` |
| `label` / `summary` | 界面显示的固定摘要 |
| `deadline` / `remaining` | 应用完成后的 90 秒截止时间与剩余秒数 |
| `ready` | 新配置是否应用完成并允许确认 |
| `rollingBack` | 是否已经开始恢复保护前配置 |

`/etc/homehub/guard/meta.json` 还会保存不直接暴露给界面的内部字段：`created`、`applied_at`、`ready_at`、`applied`（受保护文件 SHA-256）、`expected`（Wi-Fi 期望 SSID）、`proxy_guard` 与回滚中的 `rolling_back`。`proxy_guard=true` 表示建立保护时不是 `direct` 模式，且 Mihomo 与策略路由 `10990` 已生效；保护期健康检查会在上游联网之外同时检查代理链路。

保护流程：

1. 修改前保存受保护文件、存在/缺失清单、可选期望 SSID（本机 Wi-Fi 修改传入目标 SSID，中继变更传入当前 AP SSID，快照恢复传入恢复后的 SSID），并记录 `proxy_guard`。不再复制或伪恢复 `/var/run/homehub/temp.json` 的旧 SSID。
2. 应用完成后记录受保护文件 SHA-256 指纹，把截止时间设为应用完成后的 90 秒；本机 Wi-Fi 与快照恢复会把期望 SSID（快照恢复由 `expectedWifi` 计算）写入 `expected`，供到期健康检查比较。
3. 保护期内阻止其他设置写入；浏览器发送带 `id` 的心跳。
4. 用户确认且指纹未变时保留配置；到期时上游联网健康会自动保留，`proxy_guard` 适用时还要求代理链路正常，本机 Wi-Fi、中继与快照恢复还要求 SSID/运行态一致且管理心跳、无线客户端或 Tailscale 至少一项可达；否则恢复保护文件、删除旧 `temp.json` 并清理 `link.json`/`boot-retry`/`changing`，按涉及文件重载服务。若恢复后的 `active` 对应已保存中继，后台 `cudyhub relayresume` 会重新连接真实中继并再次确认，切换忙时 8 秒后重试。
5. 如果保护期内文件又被其他操作修改，取消回滚并保留后续修改；所有回滚分支都会检查 `guard_rollback()` 返回值并如实报错，恢复失败时保留 guard 供排查或维护重试。重启时 `cudyhub init` 会先恢复未确认保护，再恢复中继；若开机回滚失败，会保留 guard、将 `deadline` 置为 `0` 交给维护任务重试，并跳过本次开机的中继恢复。

### 运行事件与临时诊断

- `/etc/homehub/events.log` 每行一条 JSON：`time`、`level`、`kind`、`message`，权限 `600`。日志不会无限增长：`status.events` 返回最近 20 条，首页展示最新 12 条并支持清空；超过 120 行时维护任务保留最后 100 行，首页卡片刻意标注自动裁剪上限。
- 事件消息会清理控制字符并限制长度；不记录订阅 token、通知 URL、Wi-Fi 密码或节点凭据。
- 网络诊断结果写入运行期文件 `/var/run/homehub/netdiag.json`，状态接口按最近一次结果返回；公网出口 IP/地区只在用户主动运行诊断时由第三方服务查询，不写入事件。
- 自愈状态写入 `/etc/homehub/heal-state.json`，包含首次失败时间、阶段、冷却和最近动作，重启后仍可用于避免立即重复动作。
- 设备代理流量累计写入 `/var/run/homehub/proxy-traffic.json`，按当前无线关联设备 IP 保存直连/代理拆分所需的代理上下行与活动连接游标；该文件只存在于内存盘，设备断开重连或更换 IP 时归零。
- 运行标记带自动过期：`/var/run/homehub/link.json` 以 `_at` 计算 180 秒 TTL，`/var/run/homehub/pending` 以 JSON 中 `url`/`at` 计算 300 秒 TTL，`boot-retry` 与 `boot-retry-at` 以时间戳计算 600 秒 TTL 并成对清理。读取时发现过期会立即删除，避免后台任务丢锁或异常退出后永久阻塞切换、自愈和开机重试。

## 广告过滤

广告过滤由两个独立开关控制：

```text
prefs.ads         -> RULE-SET,ads,REJECT
prefs.adsForeign  -> RULE-SET,ads-global,REJECT
                     RULE-SET,ads-compat,REJECT
```

暂停广告过滤时，`adsPauseUntil` 设为未来时间。暂停期间仍然生成全部规则，但 `ad_rule()` 返回关闭条件，不会拦截。到期自动恢复。

域名白名单/黑名单在“规则”页维护；按设备跳过广告在“设备”页维护，保存到 `prefs.adsBypass`，`ad_rule()` 会把 `SRC-IP-CIDR` 排除条件写进规则。

修改广告规则库时，同时更新：

1. `base.json` 里的 `rule-providers` 条目与 URL
2. 本地 `.mrs` 文件名与下载地址
3. `rebuild()` 里的 `ad_rule('...')`
4. `state()` 里的规则计数
5. 前端“过滤 → 规则库”列表

## 稳定服务

稳定服务定义在 `manager.lua` 的 `stable_services`：

```lua
{ key='openai', label='OpenAI / Codex', group='OpenAIStable', domains={...} }
```

前端对应定义在 `cudyhub.js` 的 `STABLE_DEFS`，两边的 `key` 必须一致。

增加新服务需要：

1. 在 `stable_services` 增加服务定义和域名列表。
2. 在 `STABLE_DEFS` 增加界面定义。
3. 在 `rebuild()` 里自动生成对应代理组和规则，无需手写重复逻辑。
4. 更新测试里稳定节点行数量与 key 顺序。

## 国家分类

`country_defs` 定义国家标签、匹配关键字和正则过滤器：

```lua
{ label='美国', keywords={'美国','美國'}, filter='美国|美國' }
```

节点国家由节点名称推断。新增国家时在 `country_defs` 添加条目即可，前端国家下拉和计数来自后端 `state().countries`。

## 手动修改 base.json 的安全流程

脚本默认不会部署 `base.json`，避免误覆盖 token。

如果需要手动调整基础结构：

1. 运行 `npm run panel:backup`。
2. 如果路由器已有 `/etc/homehub/base.json`，复制为临时文件并保持权限 `600`；首次安装可从 `/etc/homehub/base.default.json` 开始。
3. 参考 `config/base.example.json` 修改字段，真实订阅地址只在路由器本地填写。
4. 不要把真实 token 写进仓库文档。
5. 将候选文件写入 `/etc/homeproxy/candidate.yaml` 后运行 `mihomo -t -d /etc/homeproxy -f /etc/homeproxy/candidate.yaml`。
6. 确认通过后通过面板保存一次策略设置，让 `rebuild()` 重新生成并重载。
7. 运行 `npm run router:status` 和 `npm run panel:verify`。

更稳妥的方式是把修改目标限定在代码层，继续让面板和 `rebuild()` 管理配置生成。

## 动态网络与固定 IP

`status.lan` 从 `ubus network.interface.lan status` 读取 LAN 地址和掩码，并在不可用时回退到 UCI `network.lan.ipaddr/netmask` 与 DHCP `start/limit`。面板据此计算 `prefix`、`subnet`、`poolStart`、`poolEnd`，固定 IP 只允许当前 LAN 网段且位于 DHCP 地址池内的地址。`status.system` 返回主机名、型号和 OpenWrt 版本，供首页与 Tailscale 页面显示。

## 定时重启

首页“定时重启”支持选择周一至周日和一个本地时间。后端把计划写入 `/etc/homehub/reboot-time`，并在 `/etc/crontabs/root` 生成一条带 `# homehub-reboot` 标记的 cron 任务：

```text
分钟 小时 * * 星期列表 /sbin/reboot # homehub-reboot
```

星期使用 cron 数字，`0` 为周日、`1` 至 `6` 为周一至周六。保存格式示例：`1,3,5 04:00` 表示周一、周三、周五 04:00 重启；`off` 表示关闭。状态接口会把旧的每日 `HH:MM` 记录归一化为七天全选，因此升级前的计划不会丢失。

保存或修复定时重启时，后端会保留或补齐带 `# homehub-maintenance` 标记的每分钟维护任务，避免修改重启计划时误删后台维护。任务检测会忽略以 `#` 开头的注释行，避免把注释掉的旧任务当成已启用。写入 crontab、启用 cron 或重启 cron 任一步失败时，后端会恢复旧 crontab 与 `reboot-time`（重启失败时还会尝试重新启动旧 cron），再返回错误。`/etc/crontabs/root` 使用 `600` 权限写入，并会确保 cron 服务开机启动。

## 维护任务与备份范围

`/etc/homehub/maintenance` 由 cron 每分钟执行，带单实例 `flock`：

1. 调用 `cudyhub maintain`，依次执行事件裁剪、保护检查、温控、DNS 检查、到期/流量通知和断网自愈。
2. 检查 `prefs.adsPauseUntil`，到期后调用 `adsResume` 恢复广告过滤。
3. 在启用 USB 备份且检测到已挂载磁盘时，每天创建一次 USB 配置备份。
4. 最后写入 `/var/run/homehub/maintenance-last`；体检发现该时间超过约 3 分钟未更新会提示“后台温控未更新”。

`cudyhub croninit` 确保维护 cron 行存在、重启 cron，并启用 `homehub` 与 `homeusb` 开机服务；不执行网络变更，也不会重启路由器。完整部署脚本会显式启用这两个服务并调用它；本地备份只打包当前存在的目标，空白路由器首次部署前也会生成有效标记备份。

若当时 `change.lock` 正被保存或网络切换占用，`cudyhub maintain` 的 rpcd 包装会每秒重试一次，最多等待 120 秒；仍拿不到锁时以退出码 `75` 结束，`maintenance` 随之跳过本分钟广告暂停、USB 备份和 `maintenance-last` 更新，下一分钟 cron 再重试。`refresh`、`netdiag`、`probe-static` 不占这把锁，只写自身运行期文件，不会阻塞面板保存。

当创建配置备份（`sysupgrade -b`）时，`ensure_backup_conf()` 会把以下路径加入 `/etc/sysupgrade.conf`，并保持已有条目不重复：

- `/etc/homehub/`（包括快照、通知设置和运行事件）
- `/etc/homeproxy/config.yaml`、`nodes.yaml`、`run`、`previous.yaml`
- HomeHub/HomeUSB 的 init 与 hotplug 脚本、rpcd 脚本、LuCI 菜单与 ACL
- `/www/luci-static/resources/view/cudyhub.js`
- `/www/luci-static/resources/homehub/`（PWA manifest 与图标）
- `/etc/crontabs/root` 与 `/etc/sysupgrade.conf`

备份压缩包包含 Wi-Fi、订阅、固定出口和通知地址等凭据，只能保存在本机 `600` 备份目录或受控 USB 磁盘，不能上传、提交或公开分享。
