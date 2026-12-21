# 配置示例

这里的 JSON 都是**示例模板**，不包含真实订阅 token 或固定 ISP 凭据。

- `base.example.json`：Mihomo 基础配置结构。`proxy-providers.provider.url` 已替换为占位地址。
- `prefs.example.json`：运行时偏好结构示例，用于理解 `prefs` 字段。
- `static-node.example.json`：固定 ISP SOCKS5 节点字段示例，IP 使用 RFC 5737 文档地址。

真实配置只保存在路由器本地：

- `/etc/homehub/base.json`
- `/etc/homehub/static-node.json`
- `/etc/homehub/prefs`

本机同步副本 `src/router/etc/homehub/base.json` 已在 `.gitignore` 中排除。不要把真实 token 复制到示例文件或文档里。

字段含义和修改流程见 [../docs/configuration.md](../docs/configuration.md)。
