# Weekly encrypted backup of production

> Since 2026-12-14 the job runs on the owner's Mac and the container is kept in reserve: `docs/backup.md`.

Owner's decisions: `docs/PLAN.md`, section 7, item 6 (variant A: Cloudflare R2; key K1; conditions of 2026-12-05) and the answers of 2026-12-11 (below). Branch `chore/weekly-backup`. How it runs and the owner's steps: `docs/backup.md`.

## What was measured (2026-12-11, read only)

- Postgres on Neon: 18 (`server_version_num` 180007). `pg_dump` must be 18.x; the job checks the major versions match and fails when Neon moves on.
- Schemas: `public` (13 tables, 208.8 MB, of which `catalogue_*` 208.2 MB), `neon_auth` (9 tables, 0.5 MB: `user`, `account`, `session`, `verification`, `jwks`, `organization`, `member`, `invitation`, `project_config`), `drizzle` (the migrations' journal). Extensions: only `plpgsql`. No views, row-level security, large objects.
- `neon_auth` belongs to the role `neon_auth`; `neondb_owner` holds `pg_read_all_data` with the admin option (through `neon_superuser`), so it can give a backup role `pg_read_all_data`, which reads every schema, `neon_auth` included.
- `neon_auth.jwks`: the sign-in service's signing key pair, the private key encrypted with the service's own secret (useless without it; the service makes a new pair when there is none). `neon_auth.project_config`: the service's settings, with the Google client secret and the mail provider's password. Neither is the users' data.
- Bucket `plan-images`: plan images 1 file, 0.01 MB (1 account); feedback screenshots 1 file, 0.26 MB. Neon's storage gives credentials with the scope `storage:read` alone.

## Owner's answers (2026-12-11)

- Plan images: И2, a full copy every week, encrypted, next to the dump. Feedback screenshots are not copied.
- Schedule: Sunday 05:17 UTC (`17 5 * * 0`).
- The private key is in the password manager and on paper. The key file is deleted after the first restore check, run by the owner with the key from the password manager in a temporary file (mode 600).
- D1 a: `--exclude-table-data='public.catalogue_*'` (the tables stay, empty; the nightly import refills them).
- D2 a: the R2 bucket in the EU jurisdiction.
- D3 yes: the privacy policy changes (Cloudflare's line, deleting an account, transfers, retention, the date). No 14-day notice: the processor is the same.
- D4 a: a second R2 token, Object Read only, in the owner's `.env.backup.local` (mode 600).
- D5 a: a test restore inside the job every week.
- Also no rows of `neon_auth.session`, `neon_auth.verification` (everyone signs in again after a restore), `neon_auth.jwks`, `neon_auth.project_config` (set again in Neon's console after a real restore).
- The role is made with SQL (`scripts/backup/role.sql`), not in the console.
- G2: the job runs on Cloudflare Containers, not on GitHub's runners (GitHub would be a processor without a DPA for a personal account); the workflow is gone. The owner turns on Workers Paid; no deploy before that.
- Nothing runs on production before the owner's "yes".

## How it runs

The Worker `moveinly-backup` (`workers/backup/src/index.ts`, its own `wrangler.jsonc`): cron `17 5 * * 0`, and `POST /run`, `POST /alert-test` with `Authorization: Bearer <BACKUP_TRIGGER_TOKEN>` (any other request: 404). On the cron it first lists the backup bucket and mails when the newest whole backup is over 8 days old, then asks the Durable Object `BackupRun` named `weekly` to start. The object (one run at a time; 409 while one runs) starts its container (`instance: basic`, `enableInternet: true`, the job's settings as its environment, `CONTAINER_ENV_KEYS` only) and watches it with `monitor()`; an exit other than 0 and 2 (2: the job mailed itself) is mailed.

The container (`workers/backup/container/Dockerfile`): `postgres:18-trixie`, Node 24 from `node:24-trixie-slim`, `age` v1.4.0 built from source (`go install`, the Go checksum database vouches for it), and `run.mjs`, `scripts/backup/run.ts` bundled by `pnpm backup:bundle` (Vite, no new dependency). The job:

1. Checks the settings, `age` (1.3+) and the post-quantum recipient; 12-minute limit (under the 15 minutes `monitor()` keeps the object awake).
2. `pg_dump` 18 of production as `backup_reader` (direct host), `--format=custom --no-owner --no-privileges`, rows of `DATA_LEFT_OUT` left out; Postgres majors must match.
3. Test restore into a throwaway Postgres 18 inside the container (`initdb`, a Unix socket only, `fsync=off`): the same tables as production or the run fails; every table's rows counted. `pg_restore`'s messages are never printed (they may quote a row).
4. Plan images (not `feedback/`) with the read-only storage key, into `images.tar`; size and SHA-256 per file.
5. The manifest (versions, what was left out, row counts, images) and the three files encrypted with `BACKUP_AGE_RECIPIENT`; plain files deleted.
6. Upload to R2 `moveinly-backups` (EU) under `<UTC time>/`, `Content-MD5` and `If-None-Match: *`; a HEAD checks each size.
7. On any failure: the reason in the log, the mail to `BACKUP_ALERT_TO` through Resend, exit 2 (1 when the mail did not go).

## What the log shows

Workers Logs (7 days): versions, steps, sizes, the number of tables, the uploaded files' names, the reason of a failure (the first line of `psql`/`pg_dump`'s message with any connection string cut out). Never row counts, image keys (they carry account ids), `pg_restore`'s or the server's messages, secrets.

## Storage

R2 bucket `moveinly-backups`, EU jurisdiction, private. Bucket lock: all objects, 56 days. Lifecycle: delete 57 days after upload. 8 copies of a few MB: inside the free 10 GB. The job's token: Object Read & Write on this bucket only; it cannot remove the lock.

## Secrets and variables

Worker variables (`workers/backup/wrangler.jsonc`): `BACKUP_R2_BUCKET`, `MAIL_FROM`, `BACKUP_AGE_RECIPIENT` (public key). Worker secrets: `BACKUP_DATABASE_URL`, `BACKUP_STORAGE_ENDPOINT`, `BACKUP_STORAGE_REGION`, `BACKUP_STORAGE_ACCESS_KEY_ID`, `BACKUP_STORAGE_SECRET_ACCESS_KEY`, `BACKUP_R2_ENDPOINT`, `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY`, `RESEND_API_KEY`, `BACKUP_ALERT_TO`, `BACKUP_TRIGGER_TOKEN`. The owner's `.env.backup.local`: `BACKUP_R2_ENDPOINT`, `BACKUP_R2_BUCKET`, `BACKUP_R2_READ_ACCESS_KEY_ID`, `BACKUP_R2_READ_SECRET_ACCESS_KEY`, `BACKUP_WORKER_URL`, `BACKUP_TRIGGER_TOKEN`.

## Costs (Workers Paid, included each month)

|                 | Included     | A run (basic: 1/4 vCPU, 1 GiB, 4 GB disk; 5 min) | 5 runs a month        |
| --------------- | ------------ | ------------------------------------------------ | --------------------- |
| Memory          | 25 GiB-h     | 0.083 GiB-h                                      | 0.42 GiB-h (1.7 %)    |
| CPU             | 375 vCPU-min | at most 1.25 vCPU-min                            | 6.25 vCPU-min (1.7 %) |
| Disk            | 200 GB-h     | 0.33 GB-h                                        | 1.7 GB-h (0.8 %)      |
| Egress (Europe) | 1 TB         | a few MB                                         | well under 1 %        |

The rehearsal's run takes seconds on a tiny database; the real duration is read from the first run's log. The image is about 0.9 GB uncompressed.

## Restore check (monthly, local)

`pnpm backup:restore-check --identity <key file> [--folder <name>] [--keep]` (Docker, `age` 1.3+, `.env.backup.local`): newest whole backup (warns past 8 days), download, decrypt, restore into `postgres:18` in Docker, every table's rows against the manifest, every image's size and SHA-256, plan images the projects name that the copy lacks; removes everything unless `--keep`.

## Code and tests

`scripts/backup/`: pure modules with Vitest tests (folders, listing, image keys, versions, manifest, SQL on PGlite, bucket, settings, alert mail), runners (`run.ts`, `restoreCheck.ts`, `trigger.ts`, `bundle.ts`), `pgNative.ts` (the container) and `pgDocker.ts` (the Mac), `role.sql`, `rehearse.sh`. `workers/backup/`: the Worker, `control.ts` (pure, tested), the Dockerfile. `pnpm backup:rehearse` builds the real image and runs it against stand-ins: a wrong password must fail without showing it, a run must leave no data in its log, the restore check must pass with the left-out tables empty.

## Order

1. Code, tests, rehearsal on the branch; the policy texts shown to the owner before the commit.
2. Whole CI and e2e; merge to `dev`, then `main`.
3. On the owner's "yes": deploy the site (the policy).
4. The owner: Workers Paid and the dashboard steps (`docs/backup.md`, "Setting up").
5. On the owner's "yes": `pnpm backup:deploy`, `pnpm backup:trigger --alert-test` (the mail comes), `pnpm backup:trigger` (the first run).
6. The owner's restore check with the key from the password manager; then the key file is deleted.
7. `docs/PLAN.md`: item 6 solved, decision log; `CLAUDE.md`: commands.

## Outcome (2026-12-14)

Built as "Mac + watch" in place of the container (owner, 2026-12-14; `docs/backup.md` is how it works now) and running on production. Checked by the owner:

- `pnpm backup:install` on 2026-12-14; the first backup is `2026-12-14T1330Z`: 23 tables, the same as in production, the plan images in it.
- `pnpm backup:alert-test`: the mail came.
- `pnpm backup:restore-check` with the key from the owner's password manager: `Restore check passed`, 23 tables, differing 0.
- The watch `moveinly-backup-watch` is on its daily time (`41 9 * * *` UTC); its "no fresh backup" mail came in the trial.
- The monthly restore check: the owner has a reminder of their own for the first Sunday of the month.

Afterwards the settings moved out of the working copy `moveinly-dev` (`.env.backup.local`) into the job's own folder, `~/Library/Application Support/moveinly-backup/.env`, so no working copy is needed by the job. Until the owner has moved the file and installed again, the installed job reads the old place: `moveinly-dev` is not removed before that.

Not seen yet: a Sunday's run started by launchd on its own (the first is due on 2026-12-20).
