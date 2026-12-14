#!/bin/bash
# The weekly backup's job on the Mac, as launchd starts it (docs/backup.md). `pnpm backup:install`
# copies it, lib.sh and the bundled job into ~/Library/Application Support/moveinly-backup, so it
# does not depend on the branch that is checked out. Arguments: see main.ts.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/lib.sh"

# A notification on the screen: it needs no network, unlike the mail.
notify() {
  osascript -e 'on run argv' \
    -e 'display notification (item 1 of argv) with title "moveinly backup" sound name "Basso"' \
    -e 'end run' "$1" >/dev/null 2>&1 || true
}
fail() {
  echo "Backup failed: $1" >&2
  notify "$1"
  exit 1
}

# NODE, written by install.sh.
[ -f "$HERE/config.sh" ] || fail "Not installed: run pnpm backup:install"
. "$HERE/config.sh"
SETTINGS="$HERE/.env"
# nvm removes a version's folder on an update: any other Node 22 or newer does.
if [ ! -x "$NODE" ]; then
  NODE=
  for candidate in "$HOME"/.nvm/versions/node/v*/bin/node /opt/homebrew/bin/node /usr/local/bin/node; do
    [ -x "$candidate" ] && [ "$("$candidate" -p 'process.versions.node.split(".")[0] >= 22')" = true ] && NODE=$candidate
  done
  [ -n "$NODE" ] || fail "Node 22 or newer was not found. See docs/backup.md"
fi
check_tools || fail "Postgres 18 or age is missing: brew install postgresql@18 age"
check_settings_file "$SETTINGS" || fail "The settings file is missing or open to others. See the log"

export BACKUP_STATE_DIR="$HERE"
code=0
in_private_tmp "$NODE" --env-file="$SETTINGS" "$HERE/job.mjs" "$@" || code=$?
case "$code" in
  0) [ "${1:-}" = --alert-test ] && notify "A test: nothing failed" ;;
  2) notify "The weekly backup failed. The reason is in the mail and the log" ;;
  *) notify "The weekly backup failed, and no mail could be sent. See ~/Library/Logs/moveinly-backup.log" ;;
esac
exit "$code"
