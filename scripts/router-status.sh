#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SSH="$ROOT/scripts/router-ssh.sh"

"$SSH" '
printf "homeproxy: "
/etc/init.d/homeproxy status 2>&1 || true
printf "route-10990: "
ip route show table 10990 2>/dev/null | head -1 || true
ubus call cudyhub status 2>/dev/null | jsonfilter \
  -e "online=$.online" \
  -e "mode=$.mode" \
  -e "ads=$.ads" \
  -e "adsForeign=$.adsForeign" \
  -e "adsPaused=$.adsPaused" \
  -e "staticAvailable=$.static.available" \
  -e "staticOk=$.static.ok" \
  -e "usbEnabled=$.usb.enabled" \
  -e "usbUp=$.usb.up" \
  -e "tailscaleOnline=$.tailscale.online" \
  -e "job=$.job"
'
