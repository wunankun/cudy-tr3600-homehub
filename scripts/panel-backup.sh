#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SSH="$ROOT/scripts/router-ssh.sh"
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="$ROOT/backups/router-$STAMP.tar.gz"

umask 077
mkdir -p "$ROOT/backups"

"$SSH" '
tar -czf - -C / \
  etc/homehub \
  etc/homeproxy \
  etc/init.d/homehub \
  etc/init.d/homeusb \
  etc/hotplug.d/block/92-homeusb \
  etc/hotplug.d/iface/92-homeusb \
  etc/hotplug.d/net/92-homeusb \
  usr/libexec/rpcd/cudyhub \
  usr/share/luci/menu.d/cudyhub.json \
  usr/share/rpcd/acl.d/cudyhub.json \
  www/luci-static/resources/view/cudyhub.js 2>/dev/null
' > "$OUT"

chmod 600 "$OUT"
tar -tzf "$OUT" >/dev/null
echo "$OUT"
