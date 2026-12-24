# Codex 项目约定

本文件给后续在这个目录工作的 Codex 会话使用。开始改代码前，先读 `README.md` 和相关 `docs/`。

## 项目目标

维护 Cudy TR3600 v1.0 上的 OpenWrt HomeHub 面板和后端管理脚本，让用户可以继续通过 Codex 做可视化修改、功能增强、测试和远程部署。

## 权威源码

- 界面源码：`src/router/www/luci-static/resources/view/cudyhub.js`
- 后端源码：`src/router/etc/homehub/manager.lua`
- 路由器文件与 `src/router/` 已逐个哈希一致。
- `work/` 是历史工作目录、原始固件、备份和私有连接辅助脚本。不要把它当作正式源码修改。
- `work/panel/root` 是指向 `src/router` 的软链接。
- `base.json`、`work/`、`outputs/`、`backups/`、`preview/` 和 `node_modules/` 只存在于本机，已被 Git 忽略；GitHub 私人仓库中不包含这些文件。

## 安全规则

- 不要在回复、日志或文档里输出密码、订阅 token、固定出口账号、Tailscale 状态私钥。
- 不要读取后原样打印 `src/router/etc/homehub/base.json`、`outputs/TR3600-登录信息.txt`、`work/vpn/auth`、`backups/` 或路由器 `/etc/homehub/static-node.json`。
- 默认不要提交或覆盖 `base.json`、`static-node.json`、`prefs`、`profiles`。
- 禁止用 `git add -f` 强制提交被忽略的私密文件；禁止运行 `git clean -fdx`、`git clean -fdX` 或删除 `work/`，这些操作会永久清掉仅存在本地的凭据、备份和连接配置。
- 除非用户明确要求且已确认风险，否则不要重启路由器。当前可能通过无线中继或 Tailscale 远程连接，重启会中断连接。
- 不要修改与本任务无关的代理模式、当前节点、Tailscale 或广告过滤状态。
- 对路由器做写操作前先备份。普通界面修改只部署 `cudyhub.js` 即可。
- 备份压缩包也包含订阅 token、固定出口凭据和 Wi-Fi 配置，不能上传、提交或公开分享。

## 界面修改约定

用户的界面偏好是不断演进的，以最新用户要求为准。当前基线：

- 简约黑白线条风格，只有状态点使用红、绿、黄。
- 开关：`40×22`，滑钮 `16px` 纯白圆形，开启绿色 `#2f8f5e`，关闭浅灰 `#ececec`。
- 开关不能出现勾号。LuCI 的 `cascade.css` 会给复选框伪元素加 `mask`，所以必须保留 `-webkit-mask:none!important;mask:none!important` 与 `border:0!important`。
- 设备页顺序：开关在前，火箭或 AD 图标在后。图标颜色跟随开关状态，开启态深灰，关闭态浅灰。
- 固定 IP 使用按需展开的编辑栏，每台设备只留一个入口，不恢复常驻输入框和“绑定 IP”按钮。
- 只修改 `#ch` 作用域内的样式，不改 LuCI 全局 CSS。

## 修改流程

1. 先运行 `git status`，确认没有需要保留的未提交改动。路由器可连接时再运行 `npm run panel:verify`，确认本地源码与线上版本没有漂移；连接失败时不要覆盖线上文件或改动网络配置。
2. 修改 `src/router/www/luci-static/resources/view/cudyhub.js` 或 `manager.lua`。
3. 运行 `npm test`。测试使用合成数据，不依赖路由器。
4. 运行 `npm run preview`，检查 `preview/` 下的页面。需要截图时用 Chrome 打开预览文件。
5. 只改界面时运行 `npm run panel:deploy:ui`。脚本会自动备份，并校验线上哈希。
6. 改了 `manager.lua` 或 init/hotplug 脚本时，与用户确认需要后再运行 `npm run panel:deploy`。
7. 改动完成后在 `docs/changelog.md` 记录日期、改动和行为变化。

## 测试与部署入口

```sh
npm test
npm run preview
npm run router:status
npm run panel:backup
npm run panel:deploy:ui
npm run panel:deploy
npm run panel:verify
```

远程连接辅助脚本在 `work/` 中，包含本机私有认证配置，不属于可公开项目内容。
`npm run router:status`、`npm run panel:verify` 和部署命令都需要路由器可达。通道不可用时，本地修改、`npm test` 和 `npm run preview` 仍可正常工作。

## 代码结构提示

- `cudyhub.js` 只有一个大文件，顶部是 `css` 字符串，后面是 `ICONS`、辅助函数和 `view.extend({ render })`。
- `paint()` 内按 `page === 0..7` 分页面渲染。
- 后端 `manager.lua` 通过 `/usr/libexec/rpcd/cudyhub` 暴露 `status`、`scan`、`change`。
- `change` 的每个操作按 `op` 分支，返回 `{ok=true}` 或 `{error=...}`。
- 配置优先读取 `base.json`；文件缺失时回退到 `base.default.json`，损坏的 `base.json` 不静默回退。随后与 `prefs`、`static-node.json` 合成到 `/etc/homeproxy/config.yaml`，由 `mihomo -t` 校验后重载。
