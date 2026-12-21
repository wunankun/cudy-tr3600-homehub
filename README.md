# Cudy TR3600 HomeHub

这是 Cudy TR3600 v1.0 路由器上的 OpenWrt 定制面板与配置源码项目。路由器运行 OpenWrt 25.12-SNAPSHOT，代理核心为 Homeproxy/Mihomo，面板名为 **HomeHub**。

项目已经把界面、后端管理脚本、测试、预览工具、备份与部署脚本集中整理，后续可以直接在 Codex 里继续修改。

## 当前功能

- 首页运行概览、一键体检与自动修复
- 有线 WAN、无线中继、无线中继配置记忆
- 国内直连、国外代理的规则模式
- 全局自动选速、按国家自动选速
- OpenAI / Claude / Google / Gemini 独立固定节点开关
- 美国固定 ISP（Proxiware）专用 SOCKS5 出口，经洛杉矶节点中转
- 国内广告过滤与国外广告过滤独立开关，规则每 24 小时更新
- 自定义分流规则、白名单、黑名单、按设备直连或跳过广告
- 局域网设备固定内网 IP，支持输入最后三位
- 风扇控制、温度与资源状态
- Tailscale 远程访问控制
- iPhone / Android USB 联网、USB 存储共享、自动备份

## 目录结构

```text
.
├── README.md
├── AGENTS.md                         # 给后续 Codex 会话的项目约定
├── package.json                      # 测试、预览、部署命令
├── src/router/                       # 路由器文件的正式源码副本
│   ├── www/luci-static/resources/view/cudyhub.js
│   ├── etc/homehub/manager.lua
│   ├── etc/homehub/fan
│   ├── etc/homehub/maintenance
│   ├── etc/homehub/tailscale-ctl
│   ├── etc/homehub/usb-disk
│   ├── etc/homehub/usb-net
│   ├── etc/init.d/homehub
│   ├── etc/init.d/homeusb
│   ├── etc/hotplug.d/...
│   ├── usr/libexec/rpcd/cudyhub
│   └── usr/share/{luci,rpcd}/...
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
│   └── static-node.example.json      # 固定 ISP 节点字段示意
├── docs/                             # 架构、修改指南、配置、运维说明
├── backups/                          # 私有备份，不提交
├── outputs/                          # 历史截图与私有登录信息
└── work/                             # 历史工作目录、原始固件、构建缓存
```

`src/router` 与路由器线上文件已逐个校验一致。`work/panel/root` 现在是指向 `src/router` 的兼容软链接，旧脚本仍可使用。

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

# 只部署界面文件 cudyhub.js
npm run panel:deploy:ui

# 部署全部运行时代码，自动先备份
npm run panel:deploy

# 对比源码与路由器线上哈希
npm run panel:verify
```

预览生成在 `preview/homehub-{home,network,proxy,rules,filter,devices,remote,usb}.html`。预览会加载与实机一致的 LuCI 全局样式，避免本地看起来正常、路由器上却出现复选框勾号遮罩之类的问题。

## 我该改哪里

| 想改的内容 | 修改位置 |
| --- | --- |
| 界面颜色、开关、图标、卡片布局 | `src/router/www/luci-static/resources/view/cudyhub.js` 顶部的 `css` 字符串 |
| 页面内容、按钮交互、固定 IP 编辑栏 | `src/router/www/luci-static/resources/view/cudyhub.js` 的 `paint()` |
| 后端接口、代理规则生成、体检、USB、风扇 | `src/router/etc/homehub/manager.lua` |
| 默认代理结构、DNS、规则库地址 | `/etc/homehub/base.json`，参考 `config/base.example.json` |
| 固定 ISP 节点账号 | `/etc/homehub/static-node.json`，参考 `config/static-node.example.json` |
| 稳定节点分组和国家分类 | `manager.lua` 的 `stable_services` 与 `country_defs` |
| 部署与回滚 | [docs/router-operations.md](docs/router-operations.md) |

详细说明见：

- [docs/architecture.md](docs/architecture.md)：系统结构、文件职责和数据流
- [docs/editing-guide.md](docs/editing-guide.md)：以后怎么改界面、开关、图标和固定 IP
- [docs/configuration.md](docs/configuration.md)：代理、DNS、规则库、固定 ISP 配置
- [docs/router-operations.md](docs/router-operations.md)：连接、测试、部署、备份、回滚
- [docs/changelog.md](docs/changelog.md)：已经做过的改动与设计取舍

## 私密文件

下面这些文件包含凭据或运行状态，已经加入 `.gitignore`，不要发到聊天、提交到 Git 或公开分享：

- `src/router/etc/homehub/base.json`：含订阅地址与 token
- 路由器上的 `/etc/homehub/static-node.json`：含固定 ISP 账号密码
- 路由器上的 `/etc/homehub/prefs`、`profiles`、`last-good`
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

修改这些基线前，先看 [docs/editing-guide.md](docs/editing-guide.md)。
