#!/bin/bash
# `pnpm backup:install`: puts the weekly backup's job on this Mac and has launchd start it
# (docs/backup.md). Run it again after a change to scripts/backup: launchd runs the copy made here,
# not the working tree. Signed-in user only, no sudo.
# With BACKUP_INSTALL_DIR set (rehearse.sh) it only writes the files there.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
NODE=$(command -v node)
LABEL=app.moveinly.backup
TARGET=${BACKUP_INSTALL_DIR:-$HOME/Library/Application Support/moveinly-backup}
SETTINGS=${BACKUP_SETTINGS:-$ROOT/.env.backup.local}
LOG="$HOME/Library/Logs/moveinly-backup.log"
. "$ROOT/scripts/backup/mac/lib.sh"

check_tools
check_settings_file "$SETTINGS"

mkdir -p "$TARGET"
chmod 700 "$TARGET"
(cd "$ROOT" && "$NODE" --import tsx scripts/backup/bundle.ts mac "$TARGET")
cp "$ROOT/scripts/backup/mac/lib.sh" "$ROOT/scripts/backup/mac/run.sh" "$TARGET/"
printf 'NODE=%q\nSETTINGS=%q\n' "$NODE" "$SETTINGS" >"$TARGET/config.sh"

PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
[ -z "${BACKUP_INSTALL_DIR:-}" ] || PLIST="$TARGET/$LABEL.plist"
# Every day at 09:00, after a start missed in sleep on waking up, and at sign-in: the job itself
# runs only when this week's backup is still to be made (schedule.ts).
rm -f "$PLIST"
plutil -create xml1 "$PLIST"
plutil -insert Label -string "$LABEL" "$PLIST"
plutil -insert ProgramArguments -json '["/bin/bash"]' "$PLIST"
plutil -insert ProgramArguments.1 -string "$TARGET/run.sh" "$PLIST"
plutil -insert StartCalendarInterval -json '{"Hour":9,"Minute":0}' "$PLIST"
plutil -insert RunAtLoad -bool true "$PLIST"
# Time for the clean-up at sign-out before launchd kills the job.
plutil -insert ExitTimeOut -integer 30 "$PLIST"
plutil -insert StandardOutPath -string "$LOG" "$PLIST"
plutil -insert StandardErrorPath -string "$LOG" "$PLIST"
plutil -lint -s "$PLIST"
[ -z "${BACKUP_INSTALL_DIR:-}" ] || exit 0

launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
# bootout returns before the old job is gone.
for _ in 1 2 3 4 5 6 7 8 9 10; do
  launchctl print "gui/$UID/$LABEL" >/dev/null 2>&1 || break
  sleep 1
done
launchctl bootstrap "gui/$UID" "$PLIST"
echo "Installed. A backup that is due starts right now; follow it with: tail -f '$LOG'"
