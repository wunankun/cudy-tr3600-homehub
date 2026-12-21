# 路由器连接、测试、部署与回滚

## 连接通道

项目使用 `scripts/router-ssh.sh` 自动选择 SSH 通道：

1. 如果 Mac 到 `192.168.88.1` 的网关就是路由器本身，使用 `work/home-ssh` 走局域网。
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

- `homeproxy` 服务状态
- 策略路由表 `10990`
- `online`、`mode`
- 国内与国外广告过滤开关
- 固定 ISP 是否可用与测速状态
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

备份包含订阅 token、固定 ISP 凭据、Wi-Fi 配置和面板偏好，必须妥善保存。

## 部署界面

只改 `cudyhub.js` 时，推荐只部署界面：

```sh
npm test
npm run preview
npm run panel:deploy:ui
```

执行流程：

1. `node --check` 检查 JS 语法。
2. 自动备份当前路由器文件。
3. 上传 `src/router/www/luci-static/resources/view/cudyhub.js`。
4. 设置权限 `644`。
5. 对比本地与路由器 SHA-256。
6. 请求路由器本机 HTTP，确认实际提供的 JS 哈希一致。

部署后浏览器需要刷新。如果仍显示旧样式，做一次强制刷新。

## 部署运行时代码

修改了 `manager.lua`、风扇、维护、USB、rpcd 或菜单配置后：

```sh
npm test
npm run panel:deploy
```

默认只部署 `scripts/panel-files.sh` 列出的运行时代码：

- `manager.lua`
- 功能脚本
- init 与 hotplug 脚本
- rpcd 与 LuCI JSON
- `cudyhub.js`

脚本刻意不部署：

- `etc/homehub/base.json`
- `etc/homehub/static-node.json`
- `etc/homehub/prefs`
- `etc/homehub/profiles`
- `etc/homehub/active`

这些文件包含私密配置或运行状态，需要单独按 [configuration.md](configuration.md) 的流程处理。

部署脚本不会重启路由器。`manager.lua` 每次 RPC 调用都会重新执行，因此通常立即生效。修改 `/etc/init.d/*` 或 hotplug 脚本后，只有在对应服务重启或相关设备重新插拔时才生效，部署前要先确认当前连接方式是否会被中断。

可以使用 `--no-backup` 跳过自动备份，但正常修改不建议这样做：

```sh
sh scripts/panel-deploy.sh --no-backup
```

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
