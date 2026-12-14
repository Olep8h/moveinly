# Shared by the scripts here (sourced, for macOS's bash 3.2): where the job lives, a private temporary
# folder for everything that is ever unencrypted, removed however the work ends, and the tools' place.

# The installed job and its settings, outside every working copy of the repository, so none of them
# is needed by it. BACKUP_INSTALL_DIR: rehearse.sh.
BACKUP_HOME=${BACKUP_INSTALL_DIR:-$HOME/Library/Application Support/moveinly-backup}
SETTINGS="$BACKUP_HOME/.env"

# Homebrew's Postgres 18 is keg-only, and launchd gives a short PATH. BACKUP_REHEARSAL_PATH: rehearse.sh.
export PATH="${BACKUP_REHEARSAL_PATH:+$BACKUP_REHEARSAL_PATH:}/opt/homebrew/opt/postgresql@18/bin:/usr/local/opt/postgresql@18/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export LC_ALL=C

# The account's own temporary folder (700, not in Time Machine); short names, for macOS allows 103
# bytes for the path of Postgres's socket inside.
TMP_BASE=$(getconf DARWIN_USER_TEMP_DIR)
PRIVATE_TMP=
CHILD=

is_postgres() {
  case "$(ps -o command= -p "$1" 2>/dev/null)" in *postgres*) return 0 ;; *) return 1 ;; esac
}

# Stops the throwaway Postgres of a folder, if one still runs, and removes the folder.
remove_private() {
  local pid_file pid attempt
  for pid_file in "$1"/pg-*/data/postmaster.pid; do
    [ -f "$pid_file" ] || continue
    pid=$(head -1 "$pid_file")
    is_postgres "$pid" || continue
    kill -QUIT "$pid" 2>/dev/null || true
    for attempt in 1 2 3 4 5 6 7 8 9 10; do
      is_postgres "$pid" || break
      sleep 0.5
    done
    is_postgres "$pid" && kill -KILL "$pid" 2>/dev/null
  done
  # Its children may write for a moment more.
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    rm -rf "$1" 2>/dev/null && [ ! -e "$1" ] && return 0
    sleep 0.5
  done
  echo "Could not remove $1" >&2
  return 1
}

# Folders of a run that could not clean up after itself (killed, the power went): named by the
# process that made them, so one still at work is left alone, as is one kept on purpose.
sweep_private() {
  local folder owner
  for folder in "$TMP_BASE"moveinly.*.*; do
    [ -d "$folder" ] && [ ! -e "$folder/keep" ] || continue
    owner=${folder##*/moveinly.}
    owner=${owner%%.*}
    case "$(ps -o command= -p "$owner" 2>/dev/null)" in
      *run.sh* | *restore-check.sh*) continue ;;
    esac
    remove_private "$folder" || true
  done
}

# Also on the signals launchd sends at sign-out and Ctrl+C; bash runs the EXIT trap after `exit`.
clean_up() {
  trap '' HUP INT TERM
  if [ -n "$CHILD" ]; then
    kill -TERM "$CHILD" 2>/dev/null || true
    wait "$CHILD" 2>/dev/null || true
    CHILD=
  fi
  if [ -n "$PRIVATE_TMP" ] && [ -d "$PRIVATE_TMP" ]; then
    if [ -e "$PRIVATE_TMP/keep" ]; then
      echo "  when done: kill -QUIT \$(head -1 '$PRIVATE_TMP'/pg-*/data/postmaster.pid); rm -rf '$PRIVATE_TMP'"
    else
      remove_private "$PRIVATE_TMP"
    fi
  fi
}
trap clean_up EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# Runs a command with TMPDIR in a private folder; answers its exit code. In the background, for
# bash leaves a signal waiting until a command in the foreground ends.
in_private_tmp() {
  umask 077
  sweep_private
  PRIVATE_TMP=$(mktemp -d "${TMP_BASE}moveinly.$$.XXXX") || return 1
  # The Mac does not fall asleep from idleness meanwhile.
  caffeinate -i -w $$ &
  TMPDIR="$PRIVATE_TMP" "$@" &
  CHILD=$!
  local code=0
  wait "$CHILD" || code=$?
  CHILD=
  return "$code"
}

# The settings hold secrets: only their owner may read them.
check_settings_file() {
  if [ ! -f "$1" ]; then
    echo "No settings file $1 (docs/backup.md)" >&2
    return 1
  fi
  if [ "$(stat -f %Lp "$1")" != 600 ]; then
    echo "The settings file can be read by others: chmod 600 '$1'" >&2
    return 1
  fi
}

check_tools() {
  local tool
  for tool in initdb pg_ctl pg_dump pg_restore psql age; do
    command -v "$tool" >/dev/null && continue
    echo "$tool was not found: brew install postgresql@18 age" >&2
    return 1
  done
}
