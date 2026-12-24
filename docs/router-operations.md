# 路由器连接、测试、部署与回滚

## 连接通道

项目使用 `scripts/router-ssh.sh` 自动选择 SSH 通道：

1. 如果 Mac 当前网关就是路由器 LAN 地址（默认 `192.168.88.1`），使用 `work/home-ssh` 走局域网。
2. 否则，如果本机 Tailscale 正在运行，使用 `work/home-ssh-ts` 走 Tailscale SOCKS5。
3. 如果两者都不可用，脚本会报错退出。

可以手动强制指定：

```sh
ROUTER_SSH=work/home-ssh sh scripts/router-ssh.sh 'echo ok'
ROUTER_SSH=work/home-ssh-ts sh scripts/router-ssh.sh 'echo ok'
```

`work/home-ssh` 与 `work/home-ssh-ts` 使用本机 `work/vpn/auth` 作为 SSH AskPass，里面含有路由器密码。不要复制到公开目录。远程通道还依赖本机 `/tmp/tailscaled.sock` 和 `work/tailscale/tailscaled.state`。

## 查看状态

```sh
npm run router:status
```

输出包含：

- 当前 LAN 地址、网段与系统信息
- `homeproxy` 服务状态
- 策略路由表 `10990`
- `online`、`mode`
- 国内与国外广告过滤开关
- 固定出口是否可用与测速状态
- USB 状态
- Tailscale 状态
- 最近任务结果

该命令只读，不会改配置。

## 本地测试与预览

```sh
npm test
npm run preview
```

测试使用 `tests/fixtures/status.sample.json`，不需要连接路由器。预览会生成：

```text
preview/homehub-home.html
preview/homehub-network.html
preview/homehub-proxy.html
preview/homehub-rules.html
preview/homehub-filter.html
preview/homehub-devices.html
preview/homehub-remote.html
preview/homehub-usb.html
```

预览已经内联 `tools/vendor/luci-cascade.css`，检查开关和复选框时以这些预览为准。

如果要用实时状态预览：

```sh
sh scripts/router-ssh.sh 'ubus call cudyhub status' > /tmp/status.json
node tools/preview.cjs /tmp/status.json /tmp/homehub-live-
```

实时状态包含节点名、内网地址和设备名，生成文件不要分享。

## 备份

```sh
npm run panel:backup
```

备份保存到 `backups/router-YYYYMMDD-HHMMSS.tar.gz`，权限 `600`，并在 `.gitignore` 中排除。

备份内容包括：

- `/etc/homehub`
- `/etc/homeproxy`
- `/etc/init.d/homehub`、`homeusb`
- USB hotplug 脚本
- rpcd `cudyhub`
- LuCI 菜单和 ACL
- `/www/luci-static/resources/view/cudyhub.js`
- `/www/luci-static/resources/homehub/`（PWA manifest 与图标；目录存在时写入备份）

备份包含订阅 token、固定出口凭据、Wi-Fi 配置、通知地址、配置快照和面板偏好；`/etc/homehub/snapshots/` 与 `/etc/homehub/notify.json` 也在其中，必须妥善保存。

备份只打包路由器上当前存在的目标；完全空白、尚未安装任何 HomeHub 文件的路由器会生成一个带 `homehub-empty-backup.marker` 的有效占位压缩包，不会阻断首次部署。

## 部署界面

只改界面时，推荐只部署 UI 文件：

```sh
npm test
npm run preview
npm run panel:deploy:ui
```

执行流程：

1. `node --check` 检查 JS 语法。
2. 自动备份当前路由器文件。
3. 上传 `cudyhub.js` 与 `src/router/www/luci-static/resources/homehub/` 下的 manifest 和图标。
4. 将全部界面文件设置为 `644`。
5. 用 `panel-verify.sh --ui-only` 对比全部界面文件的本地与线上 SHA-256。

部署后浏览器需要刷新。如果仍显示旧样式或旧图标，做一次强制刷新；PWA 图标可能还需要清除浏览器站点缓存或重新添加到主屏幕。
部署脚本会推进 LuCI 静态资源的版本参数，使页面自动重新获取更新后的脚本；这不会修改软件包内容，只更新其索引时间戳。

## 部署运行时代码

修改了 `manager.lua`、风扇、维护、USB、rpcd 或菜单配置后：

```sh
npm test
npm run panel:deploy
```

默认只部署 `scripts/panel-files.sh` 列出的运行时代码与 PWA 静态资源：

- `manager.lua`
- `base.default.json`（首次安装回退模板）
- 功能脚本
- init 与 hotplug 脚本
- rpcd 与 LuCI JSON
- `cudyhub.js`、PWA manifest 和图标

上传完成后，完整部署脚本会显式启用 `homehub` 与 `homeusb` 开机服务，再调用 `/usr/libexec/rpcd/cudyhub croninit`，在不重启路由器的情况下补齐并启用每分钟维护 cron。`croninit` 调用的失败不会阻断部署，因此完成后仍应检查 cron 行和 `maintenance-last`。

`call change` 遇到其他保存操作会立即返回提示；后台维护、切换与恢复命令会每秒重试、最多等待 120 秒，超时以 `75` 退出。`refresh`、`netdiag`、`probe-static` 不占 `change.lock`，部署期间仍应避免并发保存网络设置。

脚本刻意不部署：

- `etc/homehub/base.json`
- `etc/homehub/static-node.json`
- `etc/homehub/prefs`
- `etc/homehub/profiles`
- `etc/homehub/active`
- `etc/homehub/notify.json`、`snapshots/`、`guard/`、`events.log`、`heal-state.json`

这些文件包含私密配置或运行状态，需要单独按 [configuration.md](configuration.md) 的流程处理。

首次安装，或本次修改涉及 `manager.lua`、`tailscale-ctl`、部署清单与默认模板时，必须使用完整 `npm run panel:deploy`；`npm run panel:deploy:ui` 只适合修改 `cudyhub.js` 与 PWA 静态资源。

部署脚本不会重启路由器。`manager.lua` 每次 RPC 调用都会重新执行，因此通常立即生效；`croninit` 只重启 cron 服务。修改 `/etc/init.d/*` 或 hotplug 脚本后，只有在对应服务重启或相关设备重新插拔时才生效，部署前要先确认当前连接方式是否会被中断。

可以使用 `--no-backup` 跳过自动备份，但正常修改不建议这样做：

```sh
sh scripts/panel-deploy.sh --no-backup
```

## 保护期、快照与通知

### 90 秒保护横幅

修改本机 Wi-Fi、切换/关闭/移除中继、切换 USB 联网、调整联网优先级或恢复配置快照时，后端会在修改前创建快照并进入保护期；导入订阅前会创建快照，但不会阻塞在 90 秒保护确认中：

- 页面顶部横幅显示“新连接配置生效中 · 剩余 xx 秒”，切换页面也不会消失。
- 新配置应用完成后才开始计算 90 秒；“确认连接正常”在 `guard.ready` 为真后可用，切换进行中点击“立即回滚”会被后端拒绝并提示稍候。
- 点击“确认连接正常”会立即保留新配置；点击“立即回滚”会恢复修改前配置。回滚会删除旧 SSID 临时标记（不会伪恢复 `temp.json`）、`link.json`、`boot-retry`/`boot-retry-at` 与切换标记，并重载涉及的服务；若恢复后的当前中继属于已保存网络，后台会自动重新连接真实中继并再次确认。回滚失败时面板会如实提示，保护记录会保留给维护任务或排查使用。
- 不操作时，到期且上游联网健康会自动保留；建立保护时若不是 `direct` 模式且 Mihomo 与策略路由 `10990` 已生效，还会同时检查代理链路；快照恢复以恢复后的模式决定是否检查代理。本机 Wi-Fi、中继与快照恢复还会检查 SSID/运行态、管理心跳、无线客户端与 Tailscale，若公网断开或不满足可达条件，会自动回滚。
- 保护期内如果文件又被其他操作修改，系统会取消回滚，避免覆盖后续修改。
- 保护期内其他写操作会被拒绝。先等待切换完成，再确认或回滚；不要绕过面板直接改网络配置。
- 路由器意外重启时，`cudyhub init` 会先恢复未确认保护，再恢复已保存中继；如果开机回滚失败，会保留 guard、把截止时间置 `0` 交给维护任务重试，并跳过本次开机的中继恢复，不需要用户手动干预。
- 中继切换、待校验订阅与开机重试的运行标记分别在 180、300、600 秒后过期并自动清理，不会因为一次任务中断永久卡住后续操作。

保护期结束时如果浏览器停在旧页面，可刷新一次让倒计时和按钮状态同步。不要为了消除横幅而直接重启路由器，除非确认当前在家并能恢复网络。

### 配置快照

在“存储 → 配置备份”卡的“配置快照”区域内可以查看、创建、恢复和删除快照：

- 最多保留 6 份，旧快照会自动清理。
- 快照包含 Wi-Fi、订阅、固定出口、通知地址和 cron 等敏感配置，必须按凭据等级保护。
- 恢复前会先自动保存当前状态，再开始 90 秒保护；恢复后会校验 Homeproxy 配置并确认 `# homehub-maintenance` 维护任务可写入，再重新加载网络、DNS、防火墙、Wi-Fi、Homeproxy 与 cron。任一步失败都会自动回到恢复前状态；如果回滚本身失败，会保留 guard 并明确报错。
- 恢复完成后按恢复后的实际 SSID/运行态、管理心跳、无线客户端与 Tailscale 进入 90 秒确认；如果恢复出的 `active` 对应已保存中继，后台会自动重连真实中继。
- 面板只显示时间、类型和摘要，不显示文件名、路径或配置内容。不要在聊天或公开渠道分享 `/etc/homehub/snapshots/` 内容。

### 通知提醒隐私

“远程 → 通知提醒”默认关闭：

- 支持 Bark 与 ntfy，地址只保存在 `/etc/homehub/notify.json`（权限 `600`），不会由状态接口返回，也不会写进事件或 toast。
- 默认只允许 HTTPS；只有明确开启“允许局域网或私有地址”才可使用局域网 HTTPS 服务。域名无论是否允许私网都必须至少解析到一个 IPv4，无法解析会被拒绝；关闭该选项时，所有解析结果还必须是公网地址。解析使用 3 秒看门狗，会拒绝回环、链路本地、组播与常见保留段，并用 `curl --resolve` 固定已校验 IP，避免 DNS 变化后打到内网。若本机 DNS 返回 Mihomo Fake-IP（`198.18.0.0/15`），会改用 `223.5.5.5`/`119.29.29.29` 核验真实公网 IPv4。
- 保存通知设置时，如果未重新填写 URL 且“允许局域网或私有地址”未变化，不会重复解析 DNS；更换地址或服务商会清空旧冷却；测试或保存失败只显示脱敏错误。
- 测试通知只显示成功或脱敏错误，不回显完整 URL/token。
- “清除通知地址”会关闭提醒并删除保存的地址与订阅/流量去重状态；需要更换地址时重新填写保存。
- 订阅到期与流量提醒按冷却时间去重（分别约 24 小时与 12 小时），只有发送成功才写入冷却；失败记录脱敏错误并在 5 分钟后重试。连续断网每次故障只提醒一次，失败同样约 5 分钟后重试，成功后才记为已提醒，网络恢复后重置，频繁失败不会每分钟反复请求外部服务。

## PWA、移动端与维护验证

### 主屏幕安装

- 面板包含 manifest、主题色、Apple 主屏幕 meta 与 180/192/512/maskable 图标。
- 不注册 Service Worker，因此没有 Service Worker 离线缓存，也不会由离线缓存保存 `/cgi-bin/luci/`、状态 API 或设备信息。
- 完整 PWA 安装依赖 HTTPS 安全上下文；通过 Tailscale HTTPS 名称访问时可完整安装。局域网 `http://` 访问在 iOS 可“添加到主屏幕”，Android 可能只生成普通快捷方式。
- 部署不会自动修改 Tailscale 配置。若需要使用 HTTPS 地址，请先在 Tailscale 管理端确认启用方式。
- 移动端有安全区留白和未保存修改保存栏；规则、过滤、设备、温控和通知的修改可用底部“保存修改”提交。

### 维护任务检查

只读查看最近维护时间和 HomeHub cron 行：

```sh
sh scripts/router-ssh.sh 'cat /var/run/homehub/maintenance-last; grep -E "homehub-(maintenance|reboot)" /etc/crontabs/root'
```

如果刚完成升级，或体检提示“后台温控未更新”，先确认 cron 行存在且 cron 正在运行。需要在不重启路由器的情况下补齐并启用维护任务时执行：

```sh
sh scripts/router-ssh.sh '/usr/libexec/rpcd/cudyhub croninit'
```

`croninit` 确保 `/etc/crontabs/root` 中有 `# homehub-maintenance` 的每分钟任务、重启 cron，并启用 `homehub` 与 `homeusb` 开机服务；判断现有任务时会忽略以 `#` 开头的注释行。随后最多等待一分钟，再次查看 `maintenance-last` 是否更新。维护任务不会自动重启路由器。

如果正好有设置保存或网络切换持有 `change.lock`，rpcd 会每秒重试、最多等待 120 秒，仍失败时以退出码 `75` 结束；本轮维护会跳过广告暂停、USB 备份与 `maintenance-last` 更新，下一分钟 cron 自动重试。因此有保存或切换正在进行时，`maintenance-last` 晚一两分钟不更新不一定表示 cron 没运行；过期运行标记会自动清理，不会永久阻塞后续维护。

## 校验

```sh
npm run panel:verify
```

脚本会逐个比较 `src/router` 与路由器同名文件的 SHA-256，并额外检查路由器 HTTP 实际提供的 `cudyhub.js` 哈希。

只校验界面：

```sh
sh scripts/panel-verify.sh --ui-only
```

## 回滚

如果是刚刚修改的网络参数，优先使用面板顶部的 90 秒保护横幅，或在“存储 → 配置备份 → 配置快照”中恢复自动/手动快照；下面针对 `backups/router-*.tar.gz` 的操作适合版本回退或配置文件损坏。

先列出备份：

```sh
ls -lt backups/router-*.tar.gz
```

查看备份内文件：

```sh
tar -tzf backups/router-YYYYMMDD-HHMMSS.tar.gz | head -40
```

### 只回滚界面

把文件名替换成实际备份：

```sh
tar -xOzf backups/router-YYYYMMDD-HHMMSS.tar.gz \
  www/luci-static/resources/view/cudyhub.js |
sh scripts/router-ssh.sh '
cat > /www/luci-static/resources/view/cudyhub.js.tmp
chmod 644 /www/luci-static/resources/view/cudyhub.js.tmp
mv /www/luci-static/resources/view/cudyhub.js.tmp /www/luci-static/resources/view/cudyhub.js
'
sh scripts/panel-verify.sh --ui-only
```

PWA manifest 和图标在 `www/luci-static/resources/homehub/`；需要回滚到旧版本界面资源时，从同一备份中提取该目录覆盖，并保持文件权限 `644`。较旧备份可能不包含该目录。

### 回滚 manager.lua

```sh
tar -xOzf backups/router-YYYYMMDD-HHMMSS.tar.gz \
  etc/homehub/manager.lua |
sh scripts/router-ssh.sh '
cat > /etc/homehub/manager.lua.tmp
chmod 600 /etc/homehub/manager.lua.tmp
mv /etc/homehub/manager.lua.tmp /etc/homehub/manager.lua
'
```

### 回滚配置

`base.json`、`static-node.json`、`prefs` 的回滚要更谨慎。先确认备份里的内容，再只恢复目标文件。恢复后运行：

```sh
npm run router:status
```

并检查 `homeproxy` 是否仍在运行、路由表 `10990` 是否存在。

## 关于重启

不要自动重启路由器。当前可能使用无线中继或 Tailscale 远程连接，重启可能中断远程通道。若修改了内核、init 服务或需要重新加载无线配置，应先确认用户在家且能物理接触路由器，再手动重启。

## 常见问题

### 找不到路由器 SSH 通道

`npm run router:status`、`npm run panel:verify` 和部署命令需要路由器可达。出现“找不到路由器 SSH 通道”时，先确认 Mac 是否接在路由器局域网内，或本机 Tailscale 和 `tailscaled` 是否正在运行。

不要为了恢复连接而重建或覆盖 `work/vpn/auth`、`work/tailscale/tailscaled.state`，这些私密文件不在 GitHub 仓库里，被删除后需要重新配置。连接不可用时仍可离线运行 `npm test` 和 `npm run preview`，但不要声称改动已经部署到路由器。

### SSH 偶尔提示 Connection closed 或超时

Tailscale 通道偶尔会断开一次。先运行：

```sh
tailscale --socket=/tmp/tailscaled.sock status
tailscale --socket=/tmp/tailscaled.sock ping cudy-tr3600
```

如果 `tailscaled` 正常，重新执行命令即可。不要杀死正在运行的 `tailscaled` 会话，除非确认需要重建。

### 面板还显示旧样式

浏览器缓存了旧 `cudyhub.js`。先按 `Cmd+Shift+R` 强制刷新。再用：

```sh
sh scripts/panel-verify.sh --ui-only
```

确认线上哈希已经更新。

### 固定 IP 保存后没有立刻变化

DHCP 固定 IP 需要设备重新联网或租约更新后生效。面板会在保存成功时提示是否需要重新联网。

### 无线中继或 WAN 切换后暂时无法访问

切换网络会让当前远程连接中断。等待路由器重新上线，再运行 `npm run router:status` 检查 `online` 和当前线路。

### 保护横幅长时间不消失

保护期按新配置应用完成后的 90 秒计算，到期前不要反复点击或绕过面板改网络。可以先查看面板顶部的剩余时间与运行事件；若路由器重启后回滚失败，`cudyhub init` 会保留 guard 并由每分钟维护任务继续重试。不要直接删除 `/etc/homehub/guard/` 或重启路由器来消除横幅，否则可能把未确认的网络配置留在线上而失去自动恢复能力。

### 通知测试失败

先确认地址是 HTTPS 且格式正确；关闭“允许局域网或私有地址”时，域名必须解析为公网 IPv4，私有地址、保留网段或无法解析都会拒绝保存。手动测试失败不会自动重试，可修正后再次点击测试；定期提醒发送失败不会占用冷却，约 5 分钟后自动重试。排查时看面板中的脱敏错误和运行事件，不要把完整通知地址或 token 发到聊天或日志。
