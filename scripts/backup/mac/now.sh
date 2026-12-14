#!/bin/bash
# `pnpm backup:now` and `pnpm backup:alert-test`: the installed job, in this terminal.
RUN="$HOME/Library/Application Support/moveinly-backup/run.sh"
[ -f "$RUN" ] || { echo "Not installed: pnpm backup:install" >&2; exit 1; }
exec /bin/bash "$RUN" "${1:---now}"
