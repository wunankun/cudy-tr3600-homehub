#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)

# 可用 ROUTER_SSH=work/home-ssh 强制指定本地通道，或指定其他可执行包装脚本。
if [ -n "${ROUTER_SSH:-}" ]; then
  case "$ROUTER_SSH" in
    /*) exec "$ROUTER_SSH" "$@" ;;
    *) exec "$ROOT/$ROUTER_SSH" "$@" ;;
  esac
fi

if command -v route >/dev/null 2>&1 &&
   route -n get 192.168.88.1 2>/dev/null | grep -q 'gateway: 192.168.88.1' &&
   [ -x "$ROOT/work/home-ssh" ]; then
  exec "$ROOT/work/home-ssh" "$@"
fi

TAILSCALE=/opt/homebrew/opt/tailscale/bin/tailscale
if [ -x "$ROOT/work/home-ssh-ts" ] &&
   [ -x "$TAILSCALE" ] &&
   "$TAILSCALE" --socket=/tmp/tailscaled.sock status >/dev/null 2>&1; then
  exec "$ROOT/work/home-ssh-ts" "$@"
fi

echo "找不到路由器 SSH 通道。请确认 Mac 已接入 192.168.88.1，或本机 Tailscale 正在运行。" >&2
echo "也可以用 ROUTER_SSH=work/home-ssh 或 ROUTER_SSH=work/home-ssh-ts 指定通道。" >&2
exit 1
