#!/bin/bash
# `pnpm backup:uninstall`: takes the job off this Mac. The settings (.env.backup.local), the log and
# the backups in R2 stay.
set -uo pipefail
LABEL=app.moveinly.backup
launchctl bootout "gui/$UID/$LABEL" 2>/dev/null
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
rm -rf "$HOME/Library/Application Support/moveinly-backup"
echo "Removed"
