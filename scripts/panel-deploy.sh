#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SSH="$ROOT/scripts/router-ssh.sh"
SRC="$ROOT/src/router"

# shellcheck source=scripts/panel-files.sh
. "$ROOT/scripts/panel-files.sh"

MODE=all
SKIP_BACKUP=0
for arg in "$@"; do
  case "$arg" in
    --ui-only) MODE=ui ;;
    --no-backup) SKIP_BACKUP=1 ;;
    *)
      echo "用法: $0 [--ui-only] [--no-backup]" >&2
      exit 2
      ;;
  esac
done

if [ "$MODE" = ui ]; then
  FILES=$PANEL_UI_FILES
else
  FILES=$PANEL_RUNTIME_FILES
fi

node --check "$SRC/www/luci-static/resources/view/cudyhub.js"

if [ "$SKIP_BACKUP" -eq 0 ]; then
  sh "$ROOT/scripts/panel-backup.sh" >/dev/null
fi

if [ "$MODE" = ui ]; then
  # shellcheck disable=SC2086
  (
    cd "$SRC"
    COPYFILE_DISABLE=1 tar -cf - $FILES
  ) | "$SSH" '
  cd / || exit 1
  busybox tar -xf -
  chmod 644 /www/luci-static/resources/view/cudyhub.js
  '
else
  # shellcheck disable=SC2086
  (
    cd "$SRC"
    COPYFILE_DISABLE=1 tar -cf - $FILES
  ) | "$SSH" '
  cd / || exit 1
  busybox tar -xf -
  chmod 600 /etc/homehub/manager.lua
  chmod 755 /etc/homehub/fan /etc/homehub/maintenance /etc/homehub/tailscale-ctl \
    /etc/homehub/usb-disk /etc/homehub/usb-net /etc/init.d/homehub /etc/init.d/homeusb \
    /etc/hotplug.d/block/92-homeusb /etc/hotplug.d/iface/92-homeusb /etc/hotplug.d/net/92-homeusb \
    /usr/libexec/rpcd/cudyhub
  chmod 644 /usr/share/luci/menu.d/cudyhub.json /usr/share/rpcd/acl.d/cudyhub.json \
    /www/luci-static/resources/view/cudyhub.js
  '
fi

if [ "$MODE" = ui ]; then
  sh "$ROOT/scripts/panel-verify.sh" --ui-only
else
  sh "$ROOT/scripts/panel-verify.sh"
fi
echo "部署完成。未改动 base.json / static-node.json / prefs，未重启路由器。"
