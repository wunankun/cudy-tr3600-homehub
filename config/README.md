# 配置示例

这里的 JSON 都是**示例模板**，不包含真实订阅 token 或固定出口凭据。

- `base.example.json`：Mihomo 基础配置结构，`proxy-providers.provider.url` 已替换为占位地址。它与运行时回退模板 `src/router/etc/homehub/base.default.json` 内容一致，修改时需同步，`npm test` 会校验两者一致。
- `prefs.example.json`：运行时偏好结构示例，只保留通用默认值，不包含个人节点或国家选择。
- `static-node.example.json`：固定出口 SOCKS5 节点字段示例，IP 使用 RFC 5737 文档地址；`label` 可选，用于界面显示名称，`relay` 可选，按节点名称中的字面关键字选择中转节点。

真实配置只保存在路由器本地：

- `/etc/homehub/base.json`
- `/etc/homehub/base.default.json`（部署时提供的通用回退模板）
- `/etc/homehub/static-node.json`
- `/etc/homehub/prefs`

首次安装且 `base.json` 不存在时会读取 `base.default.json`，用户保存订阅、完成导入后才会生成个人 `base.json`。本机同步副本 `src/router/etc/homehub/base.json` 已在 `.gitignore` 中排除。不要把真实 token 复制到示例文件或文档里。

字段含义和修改流程见 [../docs/configuration.md](../docs/configuration.md)。
