# shellcheck shell=sh
# 默认部署的运行时代码。刻意不包含：
#   etc/homehub/base.json       订阅地址等私密配置
#   etc/homehub/static-node.json 固定出口凭据
#   etc/homehub/prefs / profiles / active 等运行时状态

PANEL_UI_FILES="
www/luci-static/resources/view/cudyhub.js
www/luci-static/resources/homehub/manifest.json
www/luci-static/resources/homehub/icon.svg
www/luci-static/resources/homehub/icon-180.png
www/luci-static/resources/homehub/icon-192.png
www/luci-static/resources/homehub/icon-512.png
www/luci-static/resources/homehub/icon-maskable-512.png
"

PANEL_RUNTIME_FILES="
etc/homehub/manager.lua
etc/homehub/base.default.json
etc/homehub/fan
etc/homehub/maintenance
etc/homehub/traffic
etc/homehub/tailscale-ctl
etc/homehub/usb-disk
etc/homehub/usb-net
etc/init.d/homehub
etc/init.d/homeusb
etc/hotplug.d/block/92-homeusb
etc/hotplug.d/iface/92-homeusb
etc/hotplug.d/net/92-homeusb
usr/libexec/rpcd/cudyhub
usr/share/luci/menu.d/cudyhub.json
usr/share/rpcd/acl.d/cudyhub.json
www/luci-static/resources/view/cudyhub.js
www/luci-static/resources/homehub/manifest.json
www/luci-static/resources/homehub/icon.svg
www/luci-static/resources/homehub/icon-180.png
www/luci-static/resources/homehub/icon-192.png
www/luci-static/resources/homehub/icon-512.png
www/luci-static/resources/homehub/icon-maskable-512.png
"
