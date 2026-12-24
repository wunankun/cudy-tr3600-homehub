# 修改指南

这份指南面向以后继续用 Codex 修改 HomeHub 的场景。最常改的文件是：

- 界面：`src/router/www/luci-static/resources/view/cudyhub.js`
- 后端：`src/router/etc/homehub/manager.lua`

`cudyhub.js` 没有构建步骤，路由器直接提供这个文件。修改后必须运行 `npm test` 和 `npm run preview`。

## 1. 界面样式在哪里

打开 `cudyhub.js`，最顶部是 `const css = \`...\`;`。全部样式都在 `#ch` 作用域里，避免污染原生 LuCI 页面。

常用颜色变量：

```css
#ch{
  --ch-bg:#f5f5f5;
  --ch-surface:#ffffff;
  --ch-text:#111111;
  --ch-text-2:#3d3d3d;
  --ch-muted:#737373;
  --ch-line:#111111;
  --ch-line-soft:#dedede;
  --ch-ok:#1f9d55;
  --ch-warn:#d9a300;
  --ch-err:#d14343;
}
```

修改全局黑白风格时优先改这些变量。状态点使用 `--ch-ok`、`--ch-warn`、`--ch-err`。

### 移动端、安全区与 PWA

- `ensureHomeHubHead()` 幂等注入 manifest、主题色、Apple 主屏幕 meta、通用移动 Web App meta、180px 主屏图标、SVG 图标，并给 viewport 补充 `viewport-fit=cover`。重复渲染不会重复插入标签。
- 静态资源固定放在 `src/router/www/luci-static/resources/homehub/`：`manifest.json`、`icon.svg`、`icon-180.png`、`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`。改动图标后要同步检查 PNG 尺寸与 manifest 路径。
- **不要注册 Service Worker**。登录页、`/cgi-bin/luci/` 和状态 API 不应进入离线缓存；这会残留旧界面、状态数据或认证页面。
- 样式只写在 `#ch` 作用域内，新增布局不要污染 LuCI 全局。移动端已加 `env(safe-area-inset-*)`、`min-height:100dvh` 回退、600px 以下输入框 16px，避免 iOS 聚焦放大。
- 底部 `.ch-save-dock` 在窄屏下显示，使用 Grid + `grid-gap`。规则、过滤、设备、温控和通知的未保存修改通过 `showSaveDock()` 绑定到同一保存函数，切页时 `hideSaveDock()`；显示时 `#ch.ch-has-dock` 为内容留出底部空间并上移 toast。
- 旧版 Safari 兼容底线：不要使用 `replaceChildren`、`replaceAll`、`.at()` 或 `structuredClone`。新增 `display:flex` + `gap` 时必须同时补 `#ch.ch-no-flex-gap` 的 margin 降级规则，或优先改用 Grid。
- 全局 90 秒保护横幅放在 `content` 外、topbar 下方，不能放进按页面重绘的 `paint()` 区域，否则切页会丢失。它由 `updateGuard()` 根据 `d.guard` 更新，并按 `deadline` 计算倒计时。

## 2. 修改开关

搜索 `input[type=checkbox]`。当前开关规格：

```css
#ch input[type=checkbox]{
  width:40px;
  height:22px;
  border:1px solid #c2c2c2;
  border-radius:999px;
  background:#ececec;
}

#ch input[type=checkbox]::after{
  width:16px;
  height:16px;
  border:0!important;
  border-radius:50%;
  background:#ffffff;
  -webkit-mask:none!important;
  mask:none!important;
}

#ch input[type=checkbox]:checked{
  background:#2f8f5e;
  border-color:#2f8f5e;
}
```

对应状态：

| 状态 | 颜色 |
| --- | --- |
| 关闭轨道 | `#ececec` |
| 关闭边框 | `#c2c2c2` |
| 开启轨道 | `#2f8f5e` |
| 开启悬停 | `#287a50` |
| 滑钮 | `#ffffff`，`16px` 纯圆 |

### 必须保留的遮罩修复

LuCI 自带的 `cascade.css` 会对 `input[type="checkbox"]:checked::after` 设置 `mask` 为勾号图标。如果只写 `background:#fff`，实际路由器上白色滑钮会被裁切成畸形勾号。

所以 `::after` 必须保留：

```css
border:0!important;
background-image:none!important;
-webkit-mask:none!important;
mask:none!important;
```

`tools/preview.cjs` 会自动把 `tools/vendor/luci-cascade.css` 内联进预览页面。不要用不加载 `cascade.css` 的简化预览判断开关外观。

## 3. 修改设备页图标

图标定义在 `cudyhub.js` 的 `ICONS` 对象：

- `ICONS.rocket`：火箭图标，4 条路径。
- `ICONS.adblock`：AD 斜杠图标，3 条字母路径，加 1 条带白色描边的斜杠遮罩和 1 条前景斜杠。

`ICONS.adblock` 支持对象写法：

```js
{ d: 'M20.6 3.2 3.4 20.8', stroke: '#ffffff', strokeWidth: '4.2' }
```

`ico()` 会读取 `stroke` 和 `strokeWidth`，这样斜杠穿过 AD 字母时有一圈白色留白，小尺寸更清楚。

### 图标放到开关后面

DOM 顺序由 `toggle()` 生成：

```text
label.ch-check
  ├── input[type=checkbox]
  └── div
       └── span.ch-toggle-ico
            └── svg
```

设备页样式使用 `flex-direction:row`，所以视觉顺序是：

```text
[开关] 火箭图标    [开关] AD 图标
```

相关选择器：

```css
#ch .ch-device-toggles .ch-check{
  flex:none;
  flex-direction:row;
  gap:8px;
}
```

图标颜色：

- 开启：`#3c3c3c`
- 关闭：`#a8a8a8`
- 悬停：`#222222`

如果以后想调换顺序，把 `flex-direction` 改为 `row-reverse` 即可，但当前用户偏好是开关在前、图标在后。

## 4. 修改固定 IP 交互

搜索 `page === 5`。这一页负责局域网设备列表，以及设备固定 IP、直连和广告例外。

关键逻辑：

- `lanMeta()`：从 `status.lan` 读取当前地址、前缀、网段和 DHCP 池；`POOL_MIN`、`POOL_MAX` 使用返回的池边界，不再写死 `100–249`。
- `canEditFix`：判断该设备是否可固定 IP。
- `trigger`：名称旁唯一的入口按钮，文案为“固定 IP”或“已固定 IP · 编辑”。
- `buildEditor()`：点击后动态创建编辑栏。
- `closeEditor()`：收起编辑栏并把焦点还给入口。
- `closeOpenFix`：保证同时只展开一台设备。
- `applyFix()`：如果开关还有未保存状态，会先保存设备开关，再调用 `fixip`。

编辑栏结构：

```text
固定为 <当前 LAN 前缀>[输入框]      [保存] [取消] [解除固定]
```

交互细节：

- 输入时只保留数字并截断到 3 位。
- 保存前按当前 DHCP 地址池校验末三位。
- 回车保存，Esc 取消。
- 已固定设备才显示“解除固定”。
- 保存成功后由 `act()` 重新加载状态并重绘页面。

如果要调整地址池展示，优先修改 `manager.lua` 的 `lan_info()` / `fix_ip()` 和前端 `lanMeta()`；测试应使用动态 LAN 数据验证，不要重新引入固定网段。

## 5. 修改页面内容

所有页面都在 `paint()` 中按 `page` 分支渲染：

```text
0 首页
1 联网
2 代理
3 规则
4 过滤
5 设备
6 远程
7 存储与备份
```

页面归属保持单一：联网页管连接，规则页管白/黑名单与自定义规则，过滤页管广告开关与规则库，设备页管固定 IP 与设备例外，存储页管 USB 磁盘和备份。不要新增“去另一页设置”的跳转按钮，用户直接通过侧栏导航进入即可。

当前新增内容的归属：

- 首页：系统资源卡内的可折叠温控阈值与回差、运行事件卡（`status` 返回最近 20 条，首页显示最新 12 条并支持清空，日志自动裁剪为最近约 100 条）；定时重启继续由首页负责，周几按钮未选中时半透明暗淡，选中时保持白底中性样式并显示小勾。
- 联网页：网络诊断与自愈宽卡（主动诊断、出口 IP/地区、DNS、稳定服务、自愈开关与状态）；不把诊断结果塞到首页或代理页。
- 远程页：Tailscale 卡之后增加通知提醒卡；订阅、流量和各服务节点仍留在各自页面。
- 存储页：把配置快照列表并入现有“配置备份”卡，不新增第三张宽卡。
- 过滤、设备、规则页继续只负责原有设置；只需接入未保存修改的移动端保存栏。

常用辅助函数：

| 函数 | 作用 |
| --- | --- |
| `el`、`mk`、`span` | 创建 DOM |
| `button(label, handler, cls)` | 创建按钮，自动处理点击反馈和异步加载状态 |
| `toggle(label, checked, sub)` | 创建标准开关行 |
| `input`、`select`、`textarea` | 创建表单控件 |
| `card`、`wide`、`wideWith` | 创建卡片 |
| `row`、`status`、`dot`、`note` | 创建状态行 |
| `act(op, value, extra, text, delay)` | 调用 `cudyhub change` 并显示进度与结果 |
| `settings(...)` | 保存策略、广告、规则和设备设置 |
| `reload(true)` | 重新读取状态并重绘 |
| `showSaveDock(handler, label)` / `hideSaveDock()` | 控制移动端未保存修改保存栏 |
| `updateGuard()` / `guardPending()` | 渲染保护横幅、发送心跳并阻止保护期内的其他操作 |
| `ensureHomeHubHead()` | 注入 PWA head 标签，必须在 `render()` 开头调用 |

修改页面文案时直接搜索中文即可。页面标题与副标题在 `pageMeta`，顶部导航在 `navItems`。

状态字段要兼容旧后端或升级中间态：新增字段未返回时使用数组/对象缺省值，例如 `d.events || []`、`d.snapshots || []`、`d.guard || {}`、`d.thermal || {}`、`d.notify || {}`、`d.heal || {}`、`d.netdiag || null`。不要把 `d.*` 直接拼进 `textContent` 或 `innerHTML`，动态内容应使用 `textContent` 和 DOM 节点，避免 `undefined` 或注入。

### 新增配置项的一般步骤

1. 在前端页面加控件，使用 `act('新操作名', ...)` 提交。
2. 在 `manager.lua` 的 `change(a)` 中增加 `k == '新操作名'` 分支。
3. 做输入校验，成功返回 `{ok=true}`，失败返回 `err('原因')`。
4. 如果需要持久化，写入 `prefs` 或其他运行时文件，并在 `rebuild()` 中使用。
5. 在 `state()` 返回对应状态，前端 `render(data)` 或 `reload()` 才能读到。
6. 在 `tests/panel.test.cjs` 中增加测试。
7. 运行 `npm test`、`npm run preview`，最后部署。

涉及网络、Wi-Fi、中继、USB 联网、联网优先级或快照恢复的危险操作，必须在写入前调用 `snapshot_create()` 和 `guard_begin()`；应用完成后调用 `guard_note_applied()`，Wi-Fi、中继与快照恢复要传入期望 SSID，快照恢复还要按恢复后的模式更新 `proxy_guard`。每个 `guard_rollback()` 调用都必须检查返回值并如实报错，失败路径不能让用户误以为已经恢复。回滚时不要伪恢复 `temp.json`，应清除旧标记并按实际配置重载服务；如果恢复后的 `active` 对应已保存中继，用 `relayresume` 后台重连真实中继。

### 新增页面

需要同时更新：

- `pageMeta`
- `navItems`
- `nav.length` 相关测试
- `paint()` 的 `page === n` 分支
- 移动端底部导航列数（当前 `repeat(4, ...)`）

## 6. 修改后端逻辑

`manager.lua` 是 Lua 单文件。rpcd 包装层把 `call status`、`call scan`、`call change` 转给它，同时提供后台 CLI 入口：`init`、`guardinit`、`croninit`、`maintain`、`guardcheck`、`thermal`、`netdiag`、`switch`、`boot`、`bootretry`、`import`、`refresh`、`probe-static`、`relayresume`。`call change` 以及 `import`、`switch`、`bootretry`、`boot`、`init`、`guardinit`、`guardcheck`、`maintain`、`thermal`、`croninit`、`relayresume` 会通过 `/usr/libexec/rpcd/cudyhub` 获取 `/var/run/homehub/change.lock`：`call change` 冲突时立即返回 JSON 错误，后台命令每秒重试、最多等待 120 秒，仍失败时以退出码 `75` 退出。`refresh`、`netdiag`、`probe-static` 不占该锁，只写各自运行期文件，避免阻塞面板保存；修改入口时不要绕过包装层。

主要修改点：

- 新增或修改状态字段：`state()`
- 新增写操作：`change(a)`
- 调整代理规则：`rebuild()`
- 调整稳定节点分组：`stable_services`
- 调整国家分类：`country_defs`
- 调整广告规则：`ad_rule()`、`rebuild()` 里的 `ads` 与 `adsForeign`
- 调整固定 IP：`fix_ip()`
- 调整诊断：`diagnose()`
- 快照与自动回滚：`snapshot_create()`、`snapshot_items()`、`guard_begin()`、`guard_note_applied()`、`guard_check()`、`guard_confirm()`、`guard_rollback()`、`relayresume`；guard 元数据还保存 `expected`（期望 SSID）、`applied` 指纹与 `proxy_guard`（非 `direct` 模式且 Mihomo/策略路由生效时，健康检查通过 `internet_health()` 同时验证代理链路）
- 运行事件：`log_event()`、`read_events()`、`trim_events()`；事件消息必须脱敏，禁止写入 token、URL、密码和节点凭据
- 温控：`thermal_validate()`、`thermal_settings()`、`thermal_apply()`、`temp_value()`；原始读数只接受 `5000–150000` 毫度，异常时返回 `tempValid=false`、`sensorError` 并省略 `temp`，体检项标 `err` 且风扇保持当前档位；同步检查 `fan` 脚本，不能再写死旧阈值
- 通知：`notify_cfg()`、`notify_save()`、`notify_send()`、`notification_checks()`；域名解析使用 3 秒看门狗子进程，域名必须至少解析一个 IPv4，`allow_private=false` 时所有结果必须为公网并拒绝保留段，本机返回 Fake-IP 时改查 `223.5.5.5`/`119.29.29.29`，发送时用 `curl --resolve` 固定已校验 IP；保存时未重新填写 URL 且 `allowPrivate` 未变则不重复解析，更换地址或服务商清空旧冷却；提醒失败写 `fail[key]`/`offline_retry_at` 约 5 分钟后重试，成功后才写冷却或 `offline_notified`。地址绝不能放进 `status`、事件或错误文本
- 网络诊断与自愈：`netdiag_run()`、`watchdog_run()`、`periodic()`

后台标记与一致性约束：

- `link.json` 以 `_at` 计 180 秒 TTL，`pending` 以 `url`/`at` 计 300 秒 TTL，`boot-retry` 与 `boot-retry-at` 计 600 秒 TTL 并成对清理；读取时过期自动删除。新增跨任务标记必须定义 TTL，避免丢锁或异常退出后永久阻塞。
- `rebuild()` 写 `prefs` 失败要恢复旧 `config.yaml`（原先不存在则删除）；订阅导入写 `base.json` 失败用导入前快照恢复；快照恢复检查维护 cron 写入，失败立即回滚；定时重启 cron enable/restart 失败恢复旧 crontab 与 `reboot-time`。识别 cron 任务时忽略以 `#` 开头的注释行。
- 开机 `init` 在恢复中继前回滚未确认 guard；若回滚失败，保留 guard、把 `deadline` 置 `0` 交给维护重试并跳过本次中继恢复。快照恢复写入恢复后的期望 SSID，并按 SSID/运行态、心跳、无线客户端与 Tailscale 判定。

状态字段新增到 `state()` 后，前端可通过 `d.lan`、`d.system` 等读取。动态 LAN 与 DHCP 池不要在前端硬编码；Tailscale 子网和主机名由后端 `tailscale_state()` 返回。

后台维护结构：

- `/etc/homehub/maintenance`：每分钟由 cron 运行，先 `flock -n 8` 保证单实例，再调用 `cudyhub maintain` 统一执行 guard/温控/DNS/通知/自愈；之后处理广告暂停到期和 USB 每日备份，最后写 `/var/run/homehub/maintenance-last`。`maintain` 拿不到 `change.lock` 时最多等待 120 秒，退出 `75` 则本轮跳过后续步骤，下一分钟重试。
- `/etc/init.d/homehub`：开机异步执行 `cudyhub init`，由 `init` 先回滚未确认 guard、补齐并重启 cron、写启动事件，再恢复已保存中继；开机回滚失败时不继续恢复中继，保留 guard 并置 `deadline=0` 由维护重试。
- `/etc/homehub/fan`：读取 `boost-until`，循环调用 `manager.lua thermal`，结束后清除加速标记并按配置曲线回落。它只读写 sysfs、`prefs` 和运行标记、可能追加高温事件，不改配置文件，有意不经过 `change.lock`；不要把这个例外用于配置写入口。
- `/etc/homehub/traffic`：每 2 秒调用 `manager.lua traffic`，读取 Mihomo `/connections` 与无线关联表，按源设备 IP 累计非 `DIRECT` 连接的代理上下行；状态写入 `/var/run/homehub/proxy-traffic.json`。它只写内存盘，不占 `change.lock`。
- `/usr/libexec/rpcd/cudyhub`：`call change` 与写配置/恢复网络的后台入口获取 `change.lock`；`call change` 冲突时立即返回 JSON 错误，后台命令每秒重试、最多 120 秒后退出 `75`。`refresh`、`netdiag`、`probe-static` 不占锁。`later()` 已关闭 fd 8 和 fd 9，新增后台任务要保持这个习惯。

敏感文件写入必须使用 `write_private()`（目标目录可写时原子重命名并显式 `chmod 600`）；快照和 guard 目录用 `chmod 700`，不要依赖进程 umask。通知发送使用临时 `600` curl 配置文件 `-K`，并用 `curl --resolve` 固定已校验 IP，结束后立即删除临时文件。

保存设置后如果需要让变更立即生效，按现有模式：

1. 修改 `prefs`。
2. 用基础配置调用 `rebuild()`。
3. `mihomo -t` 验证候选配置。
4. 通过 `/var/run/homehub/api.sock` 重载。

不要在未验证的情况下直接覆盖 `/etc/homeproxy/config.yaml`。

## 7. 预览与测试

```sh
# 离线测试，不连接路由器
npm test

# 生成 8 个页面的预览 HTML
npm run preview
```

预览文件在 `preview/homehub-*.html`。直接用浏览器打开即可。每次修改 `cudyhub.js` 后重新运行 `npm run preview`。

预览工具会：

- 注入与前端一致的 PWA head 标签，并把 `resources/homehub/` 静态资源复制到 `preview/luci-static/resources/homehub/`，方便检查图标和 manifest。
- 保留 8 个页面以及 `tools/vendor/luci-cascade.css`，用于验证开关遮罩修复。
- 回归测试检查旧 Safari 不支持 `replaceChildren`、无 Service Worker、移动端安全区与保存栏、保护横幅、快照、通知不回显地址等关键行为。修改这些区域后先运行 `npm test`。

建议用浏览器开发者工具分别检查约 390px 和 320px 宽度：确认首页、联网、远程、存储和设备页无横向溢出，固定保存栏不遮挡最后一张卡片或 toast。

也可以使用实时状态生成预览，但文件会包含当前节点名称、内网地址等信息，不要公开分享：

```sh
sh scripts/router-ssh.sh 'ubus call cudyhub status' > /tmp/status.json
node tools/preview.cjs /tmp/status.json /tmp/homehub-live-
```

## 8. 部署界面修改

只改界面时：

```sh
npm test
npm run preview
npm run panel:deploy:ui
```

`panel:deploy:ui` 会先备份，再覆盖 `/www/luci-static/resources/view/cudyhub.js` 以及 `/www/luci-static/resources/homehub/` 下的 manifest 和图标，统一设置 `644`，最后核对本地与线上哈希。浏览器可能需要强制刷新一次才能看到新样式。

改了 `manager.lua` 或启动脚本时：

```sh
npm run panel:deploy
```

首次安装模板 `src/router/etc/homehub/base.default.json` 也在完整部署清单中；只执行 `panel:deploy:ui` 不会更新后端与模板。

完整部署还会显式启用 `homehub`/`homeusb` 开机服务并在线上调用 `cudyhub croninit`，确保每分钟维护任务已启用并重启 cron；不会重启路由器。`croninit` 本身也会补齐这两个服务的自启；备份脚本只打包现有路径，空白首次安装会生成有效标记备份。部署脚本在远端启用、权限或维护 cron 校验失败时会中止并报错；若修改了 `manager.lua` 的保护、恢复或维护逻辑，部署后先在面板确认保护横幅和运行事件正常，再验证 cron 行与 `maintenance-last` 更新。

更完整的连接、备份和回滚见 [router-operations.md](router-operations.md)。
