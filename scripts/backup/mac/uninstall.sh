#!/bin/bash
# `pnpm backup:uninstall`: takes the job off this Mac. The settings (.env in the job's folder), the
# log and the backups in R2 stay. With BACKUP_INSTALL_DIR set (rehearse.sh) launchd is left alone.
set -uo pipefail
LABEL=app.moveinly.backup
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
if [ -z "${BACKUP_INSTALL_DIR:-}" ]; then
  launchctl bootout "gui/$UID/$LABEL" 2>/dev/null
  rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
fi
for file in config.sh job.mjs last-success lib.sh run.sh; do rm -f "$BACKUP_HOME/$file"; done
if [ -f "$SETTINGS" ]; then
  echo "Removed. The settings stay: $SETTINGS"
else
  rmdir "$BACKUP_HOME" 2>/dev/null
  echo "Removed"
fi
