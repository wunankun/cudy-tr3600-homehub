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
  set -eu
  mkdir -p /www/luci-static/resources/homehub
  busybox tar -xf -
  chown 0:0 /www/luci-static/resources/homehub
  chmod 755 /www/luci-static/resources/homehub
  [ -f /www/luci-static/resources/view/cudyhub.js ] || exit 1
  for file in /www/luci-static/resources/view/cudyhub.js \
    /www/luci-static/resources/homehub/manifest.json \
    /www/luci-static/resources/homehub/icon.svg \
    /www/luci-static/resources/homehub/icon-180.png \
    /www/luci-static/resources/homehub/icon-192.png \
    /www/luci-static/resources/homehub/icon-512.png \
    /www/luci-static/resources/homehub/icon-maskable-512.png; do
    if [ -f "$file" ]; then
      chown 0:0 "$file"
      chmod 644 "$file"
    fi
  done
  if [ -f /lib/apk/db/installed ]; then
    touch /lib/apk/db/installed
  elif [ -f /usr/lib/opkg/status ]; then
    touch /usr/lib/opkg/status
  fi
  '
else
  # shellcheck disable=SC2086
  (
    cd "$SRC"
    COPYFILE_DISABLE=1 tar -cf - $FILES
  ) | "$SSH" '
  cd / || exit 1
  set -eu
  mkdir -p /etc/homehub /www/luci-static/resources/homehub
  busybox tar -xf -
  chown 0:0 /etc/homehub /www/luci-static/resources/homehub
  chmod 700 /etc/homehub
  chmod 755 /www/luci-static/resources/homehub
  [ -f /etc/homehub/manager.lua ] || exit 1
  [ -f /www/luci-static/resources/view/cudyhub.js ] || exit 1
  chown 0:0 /etc/homehub/manager.lua /etc/homehub/base.default.json \
    /etc/homehub/fan /etc/homehub/maintenance /etc/homehub/traffic /etc/homehub/tailscale-ctl \
    /etc/homehub/usb-disk /etc/homehub/usb-net /etc/init.d/homehub /etc/init.d/homeusb \
    /etc/hotplug.d/block/92-homeusb /etc/hotplug.d/iface/92-homeusb /etc/hotplug.d/net/92-homeusb \
    /usr/libexec/rpcd/cudyhub /usr/share/luci/menu.d/cudyhub.json \
    /usr/share/rpcd/acl.d/cudyhub.json /www/luci-static/resources/view/cudyhub.js
  chmod 600 /etc/homehub/manager.lua
  chmod 755 /etc/homehub/fan /etc/homehub/maintenance /etc/homehub/traffic /etc/homehub/tailscale-ctl \
    /etc/homehub/usb-disk /etc/homehub/usb-net /etc/init.d/homehub /etc/init.d/homeusb \
    /etc/hotplug.d/block/92-homeusb /etc/hotplug.d/iface/92-homeusb /etc/hotplug.d/net/92-homeusb \
    /usr/libexec/rpcd/cudyhub
  chmod 644 /usr/share/luci/menu.d/cudyhub.json /usr/share/rpcd/acl.d/cudyhub.json \
    /www/luci-static/resources/view/cudyhub.js /etc/homehub/base.default.json
  for file in /www/luci-static/resources/homehub/manifest.json \
    /www/luci-static/resources/homehub/icon.svg \
    /www/luci-static/resources/homehub/icon-180.png \
    /www/luci-static/resources/homehub/icon-192.png \
    /www/luci-static/resources/homehub/icon-512.png \
    /www/luci-static/resources/homehub/icon-maskable-512.png; do
    if [ -f "$file" ]; then
      chown 0:0 "$file"
      chmod 644 "$file"
    fi
  done
  if [ -f /lib/apk/db/installed ]; then
    touch /lib/apk/db/installed
  elif [ -f /usr/lib/opkg/status ]; then
    touch /usr/lib/opkg/status
  fi
  /etc/init.d/homehub enable >/dev/null
  /etc/init.d/homeusb enable >/dev/null
  /usr/libexec/rpcd/cudyhub croninit >/dev/null
  ls /etc/rc.d/S*homehub >/dev/null 2>&1
  ls /etc/rc.d/S*homeusb >/dev/null 2>&1
  ls /etc/rc.d/S*cron >/dev/null 2>&1
  grep -v "^[[:space:]]*#" /etc/crontabs/root | grep -q "/etc/homehub/maintenance # homehub-maintenance"
  '
fi

if [ "$MODE" = ui ]; then
  sh "$ROOT/scripts/panel-verify.sh" --ui-only
else
  sh "$ROOT/scripts/panel-verify.sh"
fi
echo "部署完成。未改动 base.json / static-node.json / prefs，未重启路由器。"
