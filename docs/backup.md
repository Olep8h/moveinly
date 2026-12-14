# Weekly backup of production

Decisions: `docs/PLAN.md` (section 7, item 6; decision log of 2026-12-05, 2026-12-11 and 2026-12-14). First plan: `docs/plans/2026-12-11-weekly-backup.md`.

The backup runs on the owner's Mac, started by launchd; a small Worker on Cloudflare's free plan watches that there is a fresh one (owner, 2026-12-14: no Workers Paid). The same job in a container on Cloudflare is kept in the code for later ("The container, in reserve").

## What happens

launchd starts the job every day at 09:00, right after waking up when the Mac slept at that time, and at sign-in. The job makes a backup only when none has been made since the last Sunday 09:00, so in practice on Sunday morning; a Sunday when the Mac was off, or a run that failed, is made up for at the next start. It waits up to ten minutes for a network, then (`scripts/backup/job.ts`):

1. `pg_dump` of production as `backup_reader` (read only), without the rows of `public.catalogue_*`, `neon_auth.session`, `neon_auth.verification`, `neon_auth.jwks` and `neon_auth.project_config` (their tables stay in, empty).
2. A test restore into a throwaway Postgres 18 on the Mac (a temporary cluster, reached through a socket in its own folder, no network port): the same tables as production, every table's rows counted.
3. The plan images from Neon's bucket `plan-images` (not `feedback/`), into one tar file.
4. A manifest: the row counts and each image's size and SHA-256.
5. The three files encrypted with the owner's public `age` key (`scripts/backup/mac/defaults.ts`); the plain files deleted.
6. Uploaded to the R2 bucket `moveinly-backups` (EU jurisdiction) as `<UTC time>/db.dump.age`, `images.tar.age`, `manifest.json.age`; a file is never overwritten.

**Unencrypted data** is only ever in one temporary folder of the account (`moveinly.<process>.<random>`, mode 700, not in Time Machine), the throwaway database included. `lib.sh` removes the folder and stops that database however the run ends: done, failed, Ctrl+C, sign-out. Only a kill that cannot be caught or a power cut can leave it; the next start, at sign-in at the latest, removes it first.

Only the owner's private key (password manager and paper; never on the Mac's disk except during a restore check) decrypts a backup.

## Who tells when it fails

| What went wrong | Who tells |
| --- | --- |
| A step failed, a setting is missing, 12 minutes passed | the job: a mail through Resend that names the step, and a notification on the Mac |
| The mail cannot go (no network), Node or Postgres is gone, the job crashed | a notification on the Mac |
| The Mac was off, lost or broken; launchd does not start the job | the Worker `moveinly-backup-watch`: every day at 09:41 UTC it looks in R2, and mails once a day while the newest whole backup is over 8 days old or there is none |
| The watch itself is broken | nobody: the monthly restore check shows how old the newest backup is |

The log is `~/Library/Logs/moveinly-backup.log`: the steps, versions, sizes, the number of tables, the names of the uploaded files. Never row counts, image keys (they carry account ids), anything `pg_restore` or a Postgres server prints (it may quote a row), secrets.

## Where the secrets are

In `~/Library/Application Support/moveinly-backup/.env`, beside the installed job (the folder 700, the file 600; the job refuses to run when others can read it), not in the Keychain. No working copy of the repository is read when the job runs, so any of them can be removed or moved (since 2026-12-14; before that the file was `.env.backup.local` in one of them). FileVault encrypts the disk, so the file is safe on a stolen Mac. Against a program that runs as the same user the Keychain would not add much: a job that runs unattended needs items that the `security` tool may read without asking, and then any program of the user can read them the same way. In return the Keychain can ask for a password in the middle of an unattended run, and the file is the one place the restore check reads too.

What the secrets can do, should they leak: read the database and the plan images (they cannot write), add files to the backup bucket (the bucket lock keeps anyone from changing or removing a backup for 56 days), and send mail from `moveinly.app`. They cannot decrypt a backup.

## Setting up (the owner, once)

Skip what is there already. Keep every value in the password manager; none goes into the repository, the chat or a terminal's history. The commands are run in any working copy of the repository with its packages installed.

1. **Tools.** `brew install postgresql@18 age`. Do not start the Postgres service: the job starts its own for a minute.
2. **A trial with stand-ins.** Docker running: `pnpm backup:rehearse` ends with `rehearsal passed`. Nothing real is touched.
3. **R2 bucket** (R2 must be turned on in the account; the free 10 GB are plenty). Its place in the EU cannot be changed later:

   ```sh
   pnpm exec wrangler r2 bucket create moveinly-backups --jurisdiction eu
   pnpm exec wrangler r2 bucket lock add moveinly-backups keep-8-weeks "" --retention-days 56 --jurisdiction eu
   pnpm exec wrangler r2 bucket lifecycle add moveinly-backups delete-after-57-days "" --expire-days 57 --abort-multipart-days 1 --jurisdiction eu
   ```

4. **The job's R2 token.** Dashboard → R2 object storage → Manage API tokens → Create Account API token: name `moveinly-backup-job`, permission **Object Read & Write**, apply to **specific bucket** `moveinly-backups` only, no expiry. Note the Access Key ID and the Secret Access Key. The S3 endpoint for the EU jurisdiction is `https://<account id>.eu.r2.cloudflarestorage.com`.
5. **The database role.** Neon → the production branch → SQL Editor (as `neondb_owner`): run `scripts/backup/role.sql` with a long random password of your own (for example `openssl rand -base64 32 | tr -d '/+='`). Then remove that statement from the editor's history. **Not** through Neon's "Roles" page: a role made there joins `neon_superuser`, which can write.
6. **Its connection string.** Neon → Connect → role `backup_reader`, database `neondb`, **connection pooling off** (the host has no `-pooler`): `postgresql://backup_reader:<password>@ep-….eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`.
7. **Neon storage, read only.** Neon → the project → Settings → Credentials → Create credential: name `moveinly-backup`, scope **storage:read** only, on the production branch. Note its Access Key ID and Secret. The endpoint and region are production's `STORAGE_ENDPOINT` and `STORAGE_REGION`.
8. **Resend.** A separate API key: Resend → API Keys → Create: name `moveinly-backup`, permission **Sending access**, domain `moveinly.app`.
9. **The settings.** Make the file, then fill it in (a value with `#`, `&` or spaces goes in double quotes):

   ```sh
   D="$HOME/Library/Application Support/moveinly-backup"
   mkdir -p "$D" && chmod 700 "$D" && touch "$D/.env" && chmod 600 "$D/.env" && open -e "$D/.env"
   ```

   ```
   BACKUP_DATABASE_URL=<step 6>
   BACKUP_STORAGE_ENDPOINT=<step 7>
   BACKUP_STORAGE_REGION=<step 7>
   BACKUP_STORAGE_ACCESS_KEY_ID=<step 7>
   BACKUP_STORAGE_SECRET_ACCESS_KEY=<step 7>
   BACKUP_R2_ENDPOINT=https://<account id>.eu.r2.cloudflarestorage.com
   BACKUP_R2_ACCESS_KEY_ID=<step 4>
   BACKUP_R2_SECRET_ACCESS_KEY=<step 4>
   RESEND_API_KEY=<step 8>
   BACKUP_ALERT_TO=<your address>
   ```

   The bucket's name, the sender and the public `age` key are not secret and come from the code.

10. **The watch**, before the first backup: the bucket is still empty, so its mail is tested on the way.

    ```sh
    pnpm backup:watch:deploy --triggers "*/5 * * * *"
    pnpm exec wrangler secret put RESEND_API_KEY -c workers/backup-watch/wrangler.jsonc
    pnpm exec wrangler secret put BACKUP_ALERT_TO -c workers/backup-watch/wrangler.jsonc
    ```

    Within about 20 minutes "moveinly: no fresh backup" comes. Then put it on its daily time: `pnpm backup:watch:deploy`.

11. **The job.** `pnpm backup:install`. It copies the job beside its settings, writes `~/Library/LaunchAgents/app.moveinly.backup.plist` and loads it. There has been no backup yet, so the first one starts at once, under launchd as every later one; follow it with `tail -f ~/Library/Logs/moveinly-backup.log` until `Backup done`. macOS says that a background item was added: leave it allowed.
12. **The failure mail and notification.** `pnpm backup:alert-test`: a mail and a notification come. No notification: System Settings → Notifications → Script Editor → allow.
13. **The restore check** below, with the key from the password manager.

A read-only R2 token for the restore check (`BACKUP_R2_READ_ACCESS_KEY_ID`, `BACKUP_R2_READ_SECRET_ACCESS_KEY`) is used when it is set; on the same Mac, beside the job's own token, it adds nothing.

## Day to day

- `pnpm backup:now` makes a backup right away (the installed job, in the terminal).
- After a change to `scripts/backup`: `pnpm backup:rehearse`, then `pnpm backup:install` again. launchd runs the installed copy, not the working tree, so the branch that is checked out does not matter.
- A changed setting counts from the next run; nothing is installed again for it. To look at or change them: `open -e ~/Library/"Application Support"/moveinly-backup/.env`.
- `pnpm backup:uninstall` takes the job off the Mac; the settings, the log and the backups stay.

## Monthly restore check

1. Copy the private key from the password manager into the clipboard, then: `(umask 077; pbpaste > ~/restore-key.txt)`.
2. `pnpm backup:restore-check --identity ~/restore-key.txt` (the newest backup; `--folder <2026-12-13T0517Z>` for another).
3. It downloads the three files, decrypts them, restores the dump into a throwaway Postgres 18, compares every table's rows with the manifest and every image's size and SHA-256, counts the plan images the projects name that the copy lacks, fails when the newest backup is older than 8 days, and removes everything, also when it is interrupted. It passes only when nothing differs.
4. `rm -P ~/restore-key.txt` and clear the clipboard.

## When a backup fails

The mail names the step; the log has the lines around it. The job tries again at the next start (the next day at 09:00 or the next sign-in), or at once with `pnpm backup:now`. Common causes:

- a secret changed (the database password, a rotated token): put the new one into the settings file;
- `initdb was not found`, or Node: `brew install postgresql@18 age`, and `pnpm backup:install` with the Node in use;
- Neon moved to Postgres 19 (`pg_dump 18 does not match the server's 19`): `brew install postgresql@19`, change the version in `scripts/backup/mac/lib.sh` and the container's Dockerfile, rehearse, install;
- a new schema or table the role cannot read.

A run that failed halfway may leave a folder with only some files in R2: the watch and the restore check pass over it, and the lifecycle rule removes it.

## A real restore

1. `pnpm backup:restore-check --identity <key file> --keep` keeps the decrypted files and the restored database, and prints how to reach and how to remove them.
2. Make a new Neon branch (or project) and restore the dump into it: `pg_restore --no-owner --no-privileges -d <its connection string> db.dump`.
3. Make the roles again: `scripts/catalogue/role.sql`, `scripts/backup/role.sql`. Start the catalogue import (`catalogue-import.yml`, by hand): its tables come empty.
4. Neon Auth: its settings (`project_config`: Google's client, the mail provider, trusted domains) are set again in Neon's console; everyone signs in again (sessions are not in a backup).
5. Plan images: put `images/<owner>/<image id>` back into the bucket `plan-images` under the same keys.
6. Accounts closed after the backup's date are in it: close them again (the account page's log of closed accounts is not kept; ask the owner's records).
7. Point the app at the new branch (`DATABASE_URL`, `STORAGE_*`) and deploy.

## Rehearsal

`pnpm backup:rehearse` (Docker, `postgresql@18`, `age`): stand-ins for production in Docker (Postgres 18 with a `neon_auth` schema and `role.sql`'s role, versitygw for Neon's storage and R2), a throwaway key, and the job installed into a temporary folder by `install.sh` itself, launchd left alone. A run with a wrong password must fail without showing it and tell the screen; a run killed during its test restore must leave no file and no server; a run must succeed with no data in its log; a second one in the same week must not happen; the restore check must pass with the left-out tables empty; and the uninstall must keep the settings. Run it after any change to `scripts/backup`.

## The container, in reserve

`workers/backup`: the Worker `moveinly-backup` starts a container on Cloudflare every Sunday (Postgres 18's tools, Node, `age`; the same `job.ts`) and mails when it cannot start or stops without a word. It needs Workers Paid (5 $ a month) and is not deployed: the owner decided on 2026-12-14 to leave it until there are paying users. It would not need the Mac to be on.

To switch: Workers Paid; every value of step 9 as a secret of that Worker (`pnpm exec wrangler secret put <NAME> -c workers/backup/wrangler.jsonc`), and `BACKUP_TRIGGER_TOKEN` (`openssl rand -hex 32`); `pnpm backup:container:rehearse`; `pnpm backup:container:deploy`; `BACKUP_WORKER_URL` and `BACKUP_TRIGGER_TOKEN` in the settings file for `pnpm backup:container:trigger [--alert-test]`; `pnpm backup:uninstall`; and the privacy policy says again where the backup is made. The watch stays as it is.

## Costs

Nothing, inside the free plans (Cloudflare's pages read on 2026-12-14): the watch is one of 5 cron triggers of an account, runs for a moment once a day (the limit is 10 ms of CPU; it lists about 30 names and sends at most one mail, 2 of 50 allowed requests); R2 gives 10 GB, 1 million listings or uploads a month and free downloads, against 8 backups of a few MB and some 45 such requests.
