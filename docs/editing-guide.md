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

搜索 `page === 5`。这一页负责局域网设备列表。

关键逻辑：

- `POOL_MIN = 100`、`POOL_MAX = 249`：允许的末三位范围。
- `canEditFix`：判断该设备是否可固定 IP。
- `trigger`：名称旁唯一的入口按钮，文案为“固定 IP”或“已固定 IP · 编辑”。
- `buildEditor()`：点击后动态创建编辑栏。
- `closeEditor()`：收起编辑栏并把焦点还给入口。
- `closeOpenFix`：保证同时只展开一台设备。
- `applyFix()`：如果开关还有未保存状态，会先保存设备开关，再调用 `fixip`。

编辑栏结构：

```text
固定为 192.168.88.[输入框]      [保存] [取消] [解除固定]
```

交互细节：

- 输入时只保留数字并截断到 3 位。
- 保存前校验 `100–249`。
- 回车保存，Esc 取消。
- 已固定设备才显示“解除固定”。
- 保存成功后由 `act()` 重新加载状态并重绘页面。

如果要改网段，需要同时修改：

1. 前端提示里的 `192.168.88.`
2. `tailOf` 与 `fixedIp` 相关显示
3. `manager.lua` 的 `fix_ip()` 与 `lan_ip()`
4. 页面说明文字
5. `tests/panel.test.cjs` 中的预期 IP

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
7 USB
```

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

修改页面文案时直接搜索中文即可。页面标题与副标题在 `pageMeta`，顶部导航在 `navItems`。

### 新增配置项的一般步骤

1. 在前端页面加控件，使用 `act('新操作名', ...)` 提交。
2. 在 `manager.lua` 的 `change(a)` 中增加 `k == '新操作名'` 分支。
3. 做输入校验，成功返回 `{ok=true}`，失败返回 `err('原因')`。
4. 如果需要持久化，写入 `prefs` 或其他运行时文件，并在 `rebuild()` 中使用。
5. 在 `state()` 返回对应状态，前端 `render(data)` 或 `reload()` 才能读到。
6. 在 `tests/panel.test.cjs` 中增加测试。
7. 运行 `npm test`、`npm run preview`，最后部署。

### 新增页面

需要同时更新：

- `pageMeta`
- `navItems`
- `nav.length` 相关测试
- `paint()` 的 `page === n` 分支
- 移动端底部导航列数（当前 `repeat(4, ...)`）

## 6. 修改后端逻辑

`manager.lua` 是 Lua 单文件，通过 `arg[1]` 接收 `status`、`scan`、`change`。

主要修改点：

- 新增或修改状态字段：`state()`
- 新增写操作：`change(a)`
- 调整代理规则：`rebuild()`
- 调整稳定节点分组：`stable_services`
- 调整国家分类：`country_defs`
- 调整广告规则：`ad_rule()`、`rebuild()` 里的 `ads` 与 `adsForeign`
- 调整固定 IP：`fix_ip()`
- 调整诊断：`diagnose()`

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

也可以使用实时状态生成预览，但文件会包含当前节点名称、内网地址等信息，不要公开分享：

```sh
sh scripts/router-ssh.sh 'ubus call cudyhub status' > /tmp/status.json
node tools/preview.cjs /tmp/status.json /tmp/homehub-live-
```

## 8. 部署界面修改

只改 `cudyhub.js` 时：

```sh
npm test
npm run preview
npm run panel:deploy:ui
```

`panel:deploy:ui` 会先备份，再覆盖 `/www/luci-static/resources/view/cudyhub.js`，最后核对本地与线上哈希。浏览器可能需要强制刷新一次才能看到新样式。

改了 `manager.lua` 或启动脚本时：

```sh
npm run panel:deploy
```

更完整的连接、备份和回滚见 [router-operations.md](router-operations.md)。
