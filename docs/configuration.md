# 配置说明

## 配置分层

路由器上的 HomeHub 配置分三层：

```text
/etc/homehub/base.json         基础代理结构，含订阅地址
/etc/homehub/prefs             用户在面板里的选择和开关
/etc/homehub/static-node.json  固定 ISP 账号
```

`manager.lua` 的 `rebuild()` 会把这三份内容合成为 `/etc/homeproxy/config.yaml`。合成后会先写入 `candidate.yaml`，通过 `mihomo -t` 校验，再替换 `config.yaml` 并通知核心重载。

本地 `src/router/etc/homehub/base.json` 是当前路由器内容的同步副本，含真实订阅 token，已被 `.gitignore` 排除。可用 `config/base.example.json` 对照结构。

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
  "override": { "skip-cert-verify": true },
  "health-check": { "...": "..." },
  "url": "https://provider.example/subscribe?token=REPLACE_ME"
}
```

真实 `url` 包含 token，不要发到聊天或写入文档。更换订阅优先在面板“代理与节点 → 节点订阅”里提交，后端 `subscribe()` 会先下载到临时目录，启动临时核心验证能解析出节点，再写入 `base.json`。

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
RULE-SET,cn-sites,DIRECT
RULE-SET,cn-ip,DIRECT,no-resolve
MATCH,Pick
```

`rebuild()` 会在这之前插入广告拦截、设备排除条件和稳定服务规则。`direct` 模式会把最终兜底改为 `MATCH,DIRECT`。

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
| `customRules` | 自定义规则数组 |
| `countryAuto` | 国家自动选速的国家标签 |
| `stable` | 4 个服务的固定节点配置 |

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

若启用固定 ISP，节点名固定为 `US-Static-ISP`，不需要写地址或密码，后端会从 `static-node.json` 读取。

## static-node.json

固定 ISP 仅保存在路由器 `/etc/homehub/static-node.json`，本地没有真实副本。

字段：

```json
{
  "server": "198.51.100.42",
  "port": 1080,
  "username": "REPLACE_WITH_USERNAME",
  "password": "REPLACE_WITH_PASSWORD"
}
```

`manager.lua` 会生成：

- 节点 `US-Static-ISP`：SOCKS5，UDP 关闭，IPv4
- `dialer-proxy = StaticRelay`：经洛杉矶中转节点拨号
- 选择组 `StaticISP`

`StaticRelay` 当前指向订阅里的中转节点。如果以后要改中转节点，修改 `rebuild()` 里该组的 `proxies` 选择。

## 广告过滤

广告过滤由两个独立开关控制：

```text
prefs.ads         -> RULE-SET,ads,REJECT
prefs.adsForeign  -> RULE-SET,ads-global,REJECT
                     RULE-SET,ads-compat,REJECT
```

暂停广告过滤时，`adsPauseUntil` 设为未来时间。暂停期间仍然生成全部规则，但 `ad_rule()` 返回关闭条件，不会拦截。到期自动恢复。

按设备跳过广告时，`prefs.adsBypass` 保存设备 IP，`ad_rule()` 会把 `SRC-IP-CIDR` 排除条件写进规则。

修改广告规则库时，同时更新：

1. `base.json` 里的 `rule-providers` 条目与 URL
2. 本地 `.mrs` 文件名与下载地址
3. `rebuild()` 里的 `ad_rule('...')`
4. `state()` 里的规则计数
5. 前端“规则库”列表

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
2. 在路由器上复制 `/etc/homehub/base.json` 为临时文件，保持权限 `600`。
3. 参考 `config/base.example.json` 修改字段。
4. 不要把真实 token 写进仓库文档。
5. 将候选文件写入 `/etc/homeproxy/candidate.yaml` 后运行 `mihomo -t -d /etc/homeproxy -f /etc/homeproxy/candidate.yaml`。
6. 确认通过后通过面板保存一次策略设置，让 `rebuild()` 重新生成并重载。
7. 运行 `npm run router:status` 和 `npm run panel:verify`。

更稳妥的方式是把修改目标限定在代码层，继续让面板和 `rebuild()` 管理配置生成。
