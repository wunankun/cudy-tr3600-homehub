#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SSH="$ROOT/scripts/router-ssh.sh"
SRC="$ROOT/src/router"

# shellcheck source=scripts/panel-files.sh
. "$ROOT/scripts/panel-files.sh"

MODE=all
if [ "${1:-}" = "--ui-only" ]; then
  MODE=ui
fi

if [ "$MODE" = ui ]; then
  FILES=$PANEL_UI_FILES
else
  FILES=$PANEL_RUNTIME_FILES
fi

# shellcheck disable=SC2086
set -- $FILES
LOCAL=$(cd "$SRC" && shasum -a 256 "$@" | sed 's#  \./#  #')
REMOTE=$("$SSH" "cd / && sha256sum $*" | sed 's#  /#  #')

if [ "$LOCAL" != "$REMOTE" ]; then
  echo "文件校验不一致：" >&2
  printf '%s\n' "--- 本地 ---" "$LOCAL" "--- 路由器 ---" "$REMOTE" >&2
  exit 1
fi

printf '%s\n' "$LOCAL"

if [ "$MODE" = all ]; then
  SERVED=$("$SSH" 'curl -fsS http://127.0.0.1/luci-static/resources/view/cudyhub.js | sha256sum' | awk '{print $1}')
  LOCAL_UI=$(cd "$SRC" && shasum -a 256 www/luci-static/resources/view/cudyhub.js | awk '{print $1}')
  if [ "$SERVED" != "$LOCAL_UI" ]; then
    echo "路由器 HTTP 提供的 cudyhub.js 与源码不一致：$SERVED != $LOCAL_UI" >&2
    exit 1
  fi
  echo "HTTP served cudyhub.js: $SERVED"
fi
