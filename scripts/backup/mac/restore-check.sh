#!/bin/bash
# `pnpm backup:restore-check --identity <key file> [--folder <name>] [--keep]` (restoreCheck.ts) in a
# private temporary folder that is removed however the check ends.
set -uo pipefail
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
NODE=$(command -v node) || { echo "Node was not found" >&2; exit 1; }
. "$ROOT/scripts/backup/mac/lib.sh"
SETTINGS=${BACKUP_SETTINGS:-$ROOT/.env.backup.local}
check_tools && check_settings_file "$SETTINGS" || exit 1
in_private_tmp "$NODE" --env-file="$SETTINGS" --import "file://${ROOT// /%20}/node_modules/tsx/dist/loader.mjs" \
  "$ROOT/scripts/backup/restoreCheck.ts" "$@"
