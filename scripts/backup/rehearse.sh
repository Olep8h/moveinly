#!/usr/bin/env bash
# `pnpm backup:rehearse`: a local trial of the whole backup (docs/backup.md, "Rehearsal"). Stand-ins
# for production in Docker (Postgres 18 with a neon_auth schema and the role of role.sql; versitygw
# for Neon's image storage and for R2), a throwaway age key; then the job runs against them as it
# would for real: `mac` installs it into a temporary folder and starts its run.sh (Homebrew's
# postgresql@18 does the test restore), `container` builds and runs the container kept in reserve. A
# run with a wrong password must fail without showing it, a run that is killed must leave nothing
# behind, and the restore check must pass on the backup.
# Touches nothing outside Docker and temporary folders: launchd is left alone and no mail is sent.
# Run after any change to scripts/backup. Needs Docker, postgresql@18 and age 1.3+.
set -euo pipefail

cd "$(dirname "$0")/../.."
KIND=${1:-mac}
case "$KIND" in mac | container) ;; *) echo "rehearse.sh mac | container" >&2; exit 1 ;; esac
TMP=$(mktemp -d)
PG=moveinly-rehearsal-pg
S3=moveinly-rehearsal-s3
JOB_IMAGE=moveinly-backup-rehearsal
PG_PORT=55432
S3_PORT=59000
IMAGE_ID=0f8e2c1a-1b2c-4d5e-8f90-1234567890ab
OWNER=user-1
IMAGE_ID_UPPER=$(printf %s "$IMAGE_ID" | tr a-f A-F)

cleanup() {
  docker rm --force "$PG" "$S3" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT
cleanup
mkdir -p "$TMP"

echo "== stand-ins"
docker run --detach --rm --name "$PG" -p "127.0.0.1:$PG_PORT:5432" \
  -e POSTGRES_PASSWORD=rehearsal postgres:18 >/dev/null
# versitygw (an S3 gateway over a folder) stands in for Neon's image storage and for R2; a bucket is
# a folder, so the images are put in before it starts.
docker run --detach --rm --name "$S3" -p "127.0.0.1:$S3_PORT:7070" --entrypoint sh versity/versitygw -c "
  mkdir -p /data/moveinly-backups /data/plan-images/$OWNER /data/plan-images/feedback &&
  printf 'a plan image' > /data/plan-images/$OWNER/$IMAGE_ID &&
  printf 'a screenshot' > /data/plan-images/feedback/$IMAGE_ID &&
  exec versitygw --access rehearsal --secret rehearsal-secret --region auto posix /data" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$PG" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done

docker exec -i "$PG" psql -q -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres <<SQL
CREATE ROLE neon_auth LOGIN;
CREATE SCHEMA neon_auth AUTHORIZATION neon_auth;
SET ROLE neon_auth;
CREATE TYPE neon_auth.member_role AS ENUM ('owner', 'member');
CREATE TABLE neon_auth."user" (id uuid PRIMARY KEY, email text NOT NULL, role neon_auth.member_role);
CREATE TABLE neon_auth.account (id uuid PRIMARY KEY, "userId" uuid REFERENCES neon_auth."user", password text);
CREATE TABLE neon_auth.session (id uuid PRIMARY KEY, token text);
CREATE TABLE neon_auth.verification (id uuid PRIMARY KEY, value text);
CREATE TABLE neon_auth.jwks (id uuid PRIMARY KEY, "privateKey" text);
CREATE TABLE neon_auth.project_config (id uuid PRIMARY KEY, social_providers jsonb);
INSERT INTO neon_auth.jwks VALUES ('00000000-0000-4000-8000-0000000000e1', '"signing-key"');
INSERT INTO neon_auth.project_config VALUES ('00000000-0000-4000-8000-0000000000f1', '[{"clientSecret": "oauth-secret"}]');
INSERT INTO neon_auth."user" VALUES
  ('00000000-0000-4000-8000-000000000001', 'ann@example.com', 'owner'),
  ('00000000-0000-4000-8000-000000000002', 'bob@example.com', NULL);
INSERT INTO neon_auth.account VALUES ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001', 'hash');
INSERT INTO neon_auth.session VALUES ('00000000-0000-4000-8000-0000000000b1', 'session-token');
INSERT INTO neon_auth.verification VALUES ('00000000-0000-4000-8000-0000000000c1', '123456');
RESET ROLE;
CREATE SCHEMA drizzle;
CREATE TABLE drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL);
INSERT INTO drizzle.__drizzle_migrations (hash) VALUES ('a'), ('b');
CREATE TABLE public.projects (id uuid PRIMARY KEY, owner_id text NOT NULL, name text NOT NULL, plan jsonb NOT NULL, deleted_at timestamptz);
INSERT INTO public.projects VALUES
  ('00000000-0000-4000-8000-0000000000d1', '$OWNER', 'Flat', '{"underlay": {"imageId": "$IMAGE_ID_UPPER"}}', NULL),
  ('00000000-0000-4000-8000-0000000000d2', '$OWNER', 'Empty', '{}', NULL);
CREATE TABLE public.feedback (id serial PRIMARY KEY, message text);
INSERT INTO public.feedback (message) VALUES ('a line with a tab	inside and ''quotes''');
CREATE TABLE public.catalogue_products (id text PRIMARY KEY, name text);
INSERT INTO public.catalogue_products SELECT 'p' || g, 'product ' || g FROM generate_series(1, 1000) g;
SQL
docker exec -i "$PG" psql -q -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres \
  < <(sed "s/replace-with-a-long-random-password/rehearsal-reader/" scripts/backup/role.sql)
if docker exec "$PG" psql -q -X -h 127.0.0.1 -U backup_reader -d postgres \
  -c "INSERT INTO public.feedback (message) VALUES ('x')" >/dev/null 2>&1; then
  echo "backup_reader could write: role.sql is wrong" >&2
  exit 1
fi
echo "backup_reader cannot write: ok"

age-keygen -o "$TMP/key.txt" 2>/dev/null
chmod 600 "$TMP/key.txt"
RECIPIENT=$(age-keygen -y "$TMP/key.txt")

[ "$KIND" = mac ] && HOST=127.0.0.1 || HOST=host.docker.internal
# The job's settings, pointed at the stand-ins. A rehearsal never mails (the job then exits 1 on a
# failure).
settings() {
  cat <<ENV
BACKUP_REHEARSAL=on
BACKUP_STORAGE_ENDPOINT=http://$HOST:$S3_PORT
BACKUP_STORAGE_REGION=auto
BACKUP_STORAGE_ACCESS_KEY_ID=rehearsal
BACKUP_STORAGE_SECRET_ACCESS_KEY=rehearsal-secret
BACKUP_R2_ENDPOINT=http://$HOST:$S3_PORT
BACKUP_R2_BUCKET=moveinly-backups
BACKUP_R2_ACCESS_KEY_ID=rehearsal
BACKUP_R2_SECRET_ACCESS_KEY=rehearsal-secret
BACKUP_AGE_RECIPIENT=$RECIPIENT
RESEND_API_KEY=re_rehearsal
BACKUP_ALERT_TO=owner@example.invalid
MAIL_FROM=moveinly <noreply@moveinly.app>
BACKUP_DATABASE_URL=postgresql://backup_reader:$1@$HOST:$PG_PORT/postgres
ENV
}
umask 077
APP="$TMP/app folder"
# The job and its settings live in one folder, as on the real Mac.
export BACKUP_INSTALL_DIR="$APP"
mkdir "$APP"
SETTINGS="$APP/.env"
settings rehearsal-reader >"$SETTINGS"

if [ "$KIND" = mac ]; then
  echo "== the job, installed into a temporary folder"
  # Notifications go into a file instead of the screen.
  mkdir "$TMP/bin"
  printf '#!/bin/bash\necho "${@: -1}" >>%q\n' "$TMP/notified" >"$TMP/bin/osascript"
  chmod +x "$TMP/bin/osascript"
  export BACKUP_REHEARSAL_PATH="$TMP/bin${BACKUP_REHEARSAL_PATH:+:$BACKUP_REHEARSAL_PATH}"
  scripts/backup/mac/install.sh
  start_job() { /bin/bash "$APP/run.sh" "${1:---now}"; }
else
  echo "== the container"
  pnpm --silent exec tsx scripts/backup/bundle.ts container
  docker build --quiet -t "$JOB_IMAGE" workers/backup/container >/dev/null
  start_job() { docker run --rm --env-file "$SETTINGS" "$JOB_IMAGE"; }
fi

# The private temporary folders of runs on this Mac, and the Postgres servers in them.
left_behind() {
  ls -d "$(getconf DARWIN_USER_TEMP_DIR)"moveinly.*.* 2>/dev/null || true
  ps -axo command= | grep -E 'postgres.*/moveinly\.[0-9]+\.' | grep -v grep || true
}
nothing_left() {
  [ "$KIND" = mac ] || return 0
  if [ -n "$(left_behind)" ]; then
    echo "Left behind after $1:" >&2
    left_behind >&2
    exit 1
  fi
  echo "nothing left behind after $1: ok"
}

echo "== a run with a wrong password fails, without showing it"
settings wrong-password-x >"$SETTINGS"
if start_job >"$TMP/fail.log" 2>&1; then
  echo "The run with a wrong password did not fail" >&2
  exit 1
fi
settings rehearsal-reader >"$SETTINGS"
if grep -qF wrong-password-x "$TMP/fail.log"; then
  echo "The failed run's log shows the password" >&2
  exit 1
fi
cat "$TMP/fail.log"
nothing_left "a failed run"
if [ "$KIND" = mac ]; then
  grep -q "no mail could be sent" "$TMP/notified"
  echo "the screen was told: ok"

  echo "== a run killed during its test restore leaves nothing"
  /bin/bash "$APP/run.sh" --now >"$TMP/killed.log" 2>&1 &
  KILLED=$!
  for _ in $(seq 1 600); do
    ls "$(getconf DARWIN_USER_TEMP_DIR)"moveinly."$KILLED".*/pg-*/data/postmaster.pid >/dev/null 2>&1 && break
    kill -0 "$KILLED" 2>/dev/null || { cat "$TMP/killed.log" >&2; echo "It ended before it could be killed" >&2; exit 1; }
    sleep 0.05
  done
  kill -TERM "$KILLED"
  wait "$KILLED" && { echo "The killed run says it is done" >&2; exit 1; }
  nothing_left "a killed run"
fi

echo "== the job"
start_job 2>&1 | tee "$TMP/job.log"
grep -q '^Backup done$' "$TMP/job.log"

for leak in ann@example.com session-token 123456 signing-key oauth-secret 'a plan image' "$OWNER/" 'product 1'; do
  if grep -qF "$leak" "$TMP/job.log"; then
    echo "The job's log shows data: $leak" >&2
    exit 1
  fi
done
echo "the job's log shows no data: ok"
nothing_left "a good run"
if [ "$KIND" = mac ]; then
  [ -z "$(start_job --if-due 2>&1)" ] || { echo "A second backup was made in one week" >&2; exit 1; }
  echo "no second backup in the same week: ok"
fi

echo "== the restore check"
HOST=127.0.0.1
settings rehearsal-reader >"$SETTINGS"
scripts/backup/mac/restore-check.sh --identity "$TMP/key.txt" | tee "$TMP/check.log"
KIND=mac nothing_left "the restore check"
for empty in neon_auth.session neon_auth.verification neon_auth.jwks neon_auth.project_config public.catalogue_products; do
  grep -qF "  $empty: 0 rows, ok" "$TMP/check.log" || { echo "$empty was not left empty" >&2; exit 1; }
done
echo "the left-out tables are there, empty: ok"

if [ "$KIND" = mac ]; then
  scripts/backup/mac/uninstall.sh
  [ -f "$SETTINGS" ] && [ ! -e "$APP/run.sh" ] && [ ! -e "$APP/job.mjs" ] ||
    { echo "The uninstall removed the settings, or left the job" >&2; exit 1; }
  echo "the uninstall keeps the settings: ok"
fi

echo "== rehearsal passed (stand-ins removed on exit)"
