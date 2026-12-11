# Weekly backup of production

Decisions: `docs/PLAN.md` (section 7, item 6; decision log of 2026-12-05 and 2026-12-11). Plan: `docs/plans/2026-12-11-weekly-backup.md`.

Every Sunday at 05:17 UTC the Worker `moveinly-backup` (`workers/backup`) starts a container on Cloudflare (Containers, instance `basic`). The container (`workers/backup/container/Dockerfile`: Postgres 18's tools, Node, `age` 1.4) runs `scripts/backup/run.ts`:

1. `pg_dump` of production as `backup_reader` (read only), without the rows of `public.catalogue_*`, `neon_auth.session`, `neon_auth.verification`, `neon_auth.jwks` and `neon_auth.project_config` (their tables stay in, empty).
2. A test restore into a throwaway Postgres 18 in the container: the same tables as production, every table's rows counted.
3. The plan images from Neon's bucket `plan-images` (not `feedback/`), into one tar file.
4. A manifest: the row counts and each image's size and SHA-256.
5. The three files encrypted with the owner's public `age` key (`BACKUP_AGE_RECIPIENT` in `workers/backup/wrangler.jsonc`); the plain files deleted.
6. Uploaded to the R2 bucket `moveinly-backups` (EU jurisdiction) as `<UTC time>/db.dump.age`, `images.tar.age`, `manifest.json.age`; a file is never overwritten.

Only the owner's private key (password manager and paper; never in Cloudflare, GitHub or the repository) decrypts a backup. Nothing of it runs on GitHub: CI only runs the unit tests with stand-ins.

## What the log shows

Workers Logs of `moveinly-backup` (dashboard → Workers → moveinly-backup → Logs, 7 days; or `pnpm exec wrangler tail -c workers/backup/wrangler.jsonc`): the steps, `age` and Postgres versions, sizes, the number of tables, the names of the uploaded files. Never row counts, image keys (they carry account ids), anything `pg_restore` or a Postgres server prints (it may quote a row), secrets.

## Mail when it fails

- The job fails (a step, the settings, 12 minutes passed): the container mails the owner itself (`BACKUP_ALERT_TO`, through Resend) and exits 2.
- The container stops in any other way (exit 1: its mail did not go; killed): the Durable Object that watches it mails.
- The container cannot start: the Worker mails.
- Before each Sunday run the Worker looks for last week's backup; when the newest whole one is over 8 days old, it mails (a run that died without a word).
- `pnpm backup:trigger --alert-test` sends the mail as a test.

## Setting up (the owner, once)

Do these in order. Keep every value in the password manager; none goes into the repository, the chat or a terminal's history.

1. **Cloudflare Workers Paid** (5 $ a month; Containers need it).
2. **R2 bucket.** Dashboard → R2 object storage → Create bucket: name `moveinly-backups`, Location: **Specify jurisdiction → European Union (EU)** (cannot be changed later). Public access stays off.
3. **Bucket lock.** The bucket → Settings → Bucket lock rules → Add rule: name `keep-8-weeks`, prefix empty (all objects), retention **56 days** → Save.
4. **Lifecycle.** The bucket → Settings → Object lifecycle rules → Add rule: name `delete-after-57-days`, prefix empty, delete objects **57 days** after upload (and abort incomplete multipart uploads after 1 day, if offered) → Save.
5. **The job's R2 token.** R2 object storage → Manage API tokens → Create Account API token: name `moveinly-backup-job`, permission **Object Read & Write**, apply to **specific bucket** `moveinly-backups` only, no expiry → Create. Note the Access Key ID, the Secret Access Key and the S3 endpoint for the EU jurisdiction (`https://<account id>.eu.r2.cloudflarestorage.com`).
6. **The restore check's R2 token.** The same, name `moveinly-backup-restore`, permission **Object Read only**, the same bucket only. It goes only into `.env.backup.local` (step 12).
7. **The database role.** Neon → the production branch → SQL Editor (as `neondb_owner`): run `scripts/backup/role.sql` with a long random password of your own (for example `openssl rand -base64 32 | tr -d '/+='`). Then remove that statement from the editor's history. **Not** through Neon's "Roles" page: a role made there joins `neon_superuser`, which can write.
8. **Its connection string.** Neon → Connect → role `backup_reader`, database `neondb`, **connection pooling off** (the host has no `-pooler`): `postgresql://backup_reader:<password>@ep-….eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`.
9. **Neon storage, read only.** Neon → the project → Settings → Credentials → Create credential: name `moveinly-backup`, scope **storage:read** only, on the production branch. Note its Access Key ID and Secret. The endpoint and region are production's `STORAGE_ENDPOINT` and `STORAGE_REGION`.
10. **Resend.** A separate API key for the backup: Resend → API Keys → Create: name `moveinly-backup`, permission **Sending access**, domain `moveinly.app`.
11. **The trigger token.** `openssl rand -hex 32` (64 characters): it lets you start a run or the test mail by hand.
12. **`.env.backup.local`** in the repository's folder (git-ignored), then `chmod 600 .env.backup.local`:

    ```
    BACKUP_R2_ENDPOINT=https://<account id>.eu.r2.cloudflarestorage.com
    BACKUP_R2_BUCKET=moveinly-backups
    BACKUP_R2_READ_ACCESS_KEY_ID=<step 6>
    BACKUP_R2_READ_SECRET_ACCESS_KEY=<step 6>
    BACKUP_WORKER_URL=https://moveinly-backup.<your subdomain>.workers.dev
    BACKUP_TRIGGER_TOKEN=<step 11>
    ```

13. **The Worker's secrets**, before its first deploy (wrangler offers to create the Worker; answer yes). Each one: `pnpm exec wrangler secret put <NAME> -c workers/backup/wrangler.jsonc`, paste the value at the prompt:

    | Name | Value |
    | --- | --- |
    | `BACKUP_DATABASE_URL` | step 8 |
    | `BACKUP_STORAGE_ENDPOINT` | production's `STORAGE_ENDPOINT` |
    | `BACKUP_STORAGE_REGION` | production's `STORAGE_REGION` |
    | `BACKUP_STORAGE_ACCESS_KEY_ID` | step 9 |
    | `BACKUP_STORAGE_SECRET_ACCESS_KEY` | step 9 |
    | `BACKUP_R2_ENDPOINT` | step 5's endpoint |
    | `BACKUP_R2_ACCESS_KEY_ID` | step 5 |
    | `BACKUP_R2_SECRET_ACCESS_KEY` | step 5 |
    | `RESEND_API_KEY` | step 10 |
    | `BACKUP_ALERT_TO` | your address for the failure mail |
    | `BACKUP_TRIGGER_TOKEN` | step 11 |

    `BACKUP_R2_BUCKET`, `MAIL_FROM` and `BACKUP_AGE_RECIPIENT` (the public key) are variables in `workers/backup/wrangler.jsonc`.

14. **GitHub:** nothing. The repository variable `BACKUP_AGE_RECIPIENT` is no longer read (the key is in `workers/backup/wrangler.jsonc`); it may be deleted.

## Deploy and the first run (on the owner's "yes")

1. Docker running; `pnpm backup:rehearse` passes.
2. `pnpm backup:deploy` (bundles `run.mjs`, builds the image for linux/amd64, deploys the Worker, its cron and the container).
3. `pnpm backup:trigger --alert-test` → `200 sent`, and the mail comes.
4. `pnpm backup:trigger` → `202 started`. The log shows `Backup done` within a few minutes; R2 shows the folder with three files.
5. The restore check below, with the key from the password manager.

## Monthly restore check

On the Mac, Docker running, `age` 1.3 or newer (`brew install age`):

1. Put the private key from the password manager into a temporary file outside the repository: `umask 077; pbpaste > ~/restore-key.txt` (copy it into the clipboard first), `chmod 600 ~/restore-key.txt`.
2. `pnpm backup:restore-check --identity ~/restore-key.txt` (the newest backup; `--folder <2026-12-13T0517Z>` for another).
3. It downloads the three files with the read-only token, decrypts them, restores the dump into a throwaway `postgres:18` in Docker, compares every table's rows with the manifest and every image's size and SHA-256, counts the plan images the projects name that the copy lacks, says when the newest backup is older than 8 days, and removes everything. It passes only when nothing differs.
4. `rm -P ~/restore-key.txt` and clear the clipboard.

## When a backup fails

The mail names the step. The log (above) has the lines around it. Common causes: a secret changed (the database password, a rotated token), Neon moved to Postgres 19 (`pg_dump … does not match the server's …`: change `POSTGRES_IMAGE` in `scripts/backup/settings.ts` and the Dockerfile's `FROM postgres:18-trixie`, rehearse, deploy), a new schema or table the role cannot read. Start a run again with `pnpm backup:trigger`. A run that failed halfway may leave a folder with only some files: the restore check passes over it, and the lifecycle rule removes it.

## A real restore

1. `pnpm backup:restore-check --identity <key file> --keep` keeps the decrypted files and the restored database in Docker.
2. Make a new Neon branch (or project) and restore the dump into it: `pg_restore --no-owner --no-privileges -d <its connection string> db.dump`.
3. Make the roles again: `scripts/catalogue/role.sql`, `scripts/backup/role.sql`. Start the catalogue import (`catalogue-import.yml`, by hand): its tables come empty.
4. Neon Auth: its settings (`project_config`: Google's client, the mail provider, trusted domains) are set again in Neon's console; everyone signs in again (sessions are not in a backup).
5. Plan images: put `images/<owner>/<image id>` back into the bucket `plan-images` under the same keys.
6. Accounts closed after the backup's date are in it: close them again (the account page's log of closed accounts is not kept; ask the owner's records).
7. Point the app at the new branch (`DATABASE_URL`, `STORAGE_*`) and deploy.

## Rehearsal

`pnpm backup:rehearse` (Docker, `age`): stand-ins for production in Docker (Postgres 18 with a `neon_auth` schema and `role.sql`'s role, versitygw for Neon's storage and R2), a throwaway key, the real container image built for this Mac; a run with a wrong password must fail without showing it, a run must succeed with no data in its log, and `backup:restore-check` must pass with the left-out tables empty. Nothing outside Docker and a temporary folder is touched. Run it after any change to `scripts/backup` or `workers/backup`.

## Costs

Workers Paid includes, every month, 25 GiB-hours of memory, 375 vCPU-minutes and 200 GB-hours of disk for Containers, and 1 TB of egress in Europe. A run on `basic` (1/4 vCPU, 1 GiB, 4 GB) takes a few minutes; even at 5 minutes and 5 runs a month it uses 0.42 GiB-hours, at most 6.25 vCPU-minutes and 1.7 GB-hours: under 2 % of each. The image is about 0.9 GB of the account's 50 GB. R2: 8 backups of a few MB, inside the free 10 GB.
