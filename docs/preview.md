# The shared preview

One preview for looking at work before it reaches production (owner, 2026-12-02; the "one shared preview" of Phase 2's decisions). First use: D1 (the room budget) with plan schema 7.

- **Worker:** `moveinly-preview`, https://moveinly-preview.moveinly.workers.dev (`env.preview` in `wrangler.jsonc`: its own rate limits and variables; `APP_ORIGIN` is this address, `routes` is empty so production's domains never point here, and `SEARCH_INDEXING: off` keeps it out of search results; `check-config.mjs` refuses a preview build with routes or another `APP_ORIGIN`).
- **Database:** the Neon branch `preview-d1`, a copy of the production database (catalogue, accounts, projects as they were when it was made), with its own auth service. Migrations for the preview go only there; nothing from the preview reaches the production database.
- **Publishing:** `pnpm run deploy:preview` builds with `CLOUDFLARE_ENV=preview` and publishes `moveinly-preview` only. It refuses to build while `env.preview.vars.NEON_AUTH_URL` is a placeholder or the production auth URL (`scripts/preview/check-config.mjs`). `pnpm run deploy` (production) is unchanged.
- **Secrets:** in `.env.preview` (git-ignored): `DATABASE_URL` of `preview-d1`, `TURNSTILE_SECRET`, `ANTHROPIC_API_KEY` and `OWNER_USER_IDS`, put on the Worker by `scripts/preview/put-secrets.sh`, which never prints them. No `STORAGE_*` (step 4). The checklist below says which must be there before a deploy.
- **Set up on 2026-12-02:** branch `preview-d1` (no auto-delete), its auth URL in `env.preview.vars.NEON_AUTH_URL`, the preview's address among the branch's trusted domains.

## Setting it up (once)

Owner, in the Neon console (project of the production database):

1. **Branches → New branch:** name `preview-d1`, parent the production branch, "current data".
2. On `preview-d1`, **Auth**: if it is not on yet, turn it on. Copy its auth URL (public, like `https://ep-….neonauth….aws.neon.tech/neondb/auth`) and send it to me: it goes into `env.preview.vars.NEON_AUTH_URL`.
3. On `preview-d1`, **Auth → Configuration → Domains:** add `https://moveinly-preview.moveinly.workers.dev`. Leave "Allow Localhost" on for this branch (the local fallback below needs it).
4. Create `.env.preview` in the repository root (it is git-ignored) with, for `preview-d1`:
   - `DATABASE_URL=` the branch's connection string (pooled), the same role as production's Worker uses;
   - no `STORAGE_*`: Neon's object storage belongs to the project, not to a branch (checked 2026-12-02: the branch sees the same bucket `plan-images` as production), and production's storage is never given to the preview (owner, 2026-12-02). So the preview has no image storage: a plan image stays in the browser and is not sent to the account (the plan is: since 2026-12-13 the server answers 501 `no-storage`, and the project's card says its image is only in this browser; before, such a project was never sent and the page said "No connection to your account"). Keep the four `STORAGE_*` keys in `.env.preview` **empty** (`STORAGE_ENDPOINT=` and so on): an empty value means "no storage" to the app, is skipped by `put-secrets.sh`, and in the local fallback hides production's values in `.env`.
5. Optional, for e-mail sign-in on the preview: Cloudflare dashboard → **Turnstile** → the widget → Hostname management: add `moveinly-preview.moveinly.workers.dev`. Google sign-in does not need it.

Google: the app signs in through Neon's shared Google credentials, so nothing is added at Google; the address that matters is the trusted domain in step 3.

Then I run `scripts/preview/put-secrets.sh` and `pnpm run deploy:preview`.

## Before every preview deploy (checklist)

1. `pnpm exec wrangler secret list --env preview` prints only names. It must list:
   - `DATABASE_URL` (the branch `preview-d1`);
   - `ANTHROPIC_API_KEY`: without it "Plan from a picture" is off on the preview (`GET /api/plan-drafts` answers `enabled: false`), even with `PLAN_DRAFTS` on;
   - `OWNER_USER_IDS`: the owner's account id **in `preview-d1`**, comma-separated if more than one. Without it `/admin/feedback` and `/admin/ai-requests` answer "not found" to everyone, the owner too, so nobody can approve a request for AI on the preview.
   - `TURNSTILE_SECRET` is optional (without it the preview does not check Turnstile).
2. A missing one: put it into `.env.preview` and run `scripts/preview/put-secrets.sh` (it puts every key that has a value and skips empty ones), or put the one key alone: `printf '%s' "$value" | pnpm exec wrangler secret put <KEY> --env preview`. A secret takes effect at once, without a deploy.
3. The owner's id in `preview-d1` comes from the branch's own sign-in (`neon_auth.user`, the owner's address, e-mail verified). Accounts made on the preview after the branch was taken have ids production does not know, so production's `OWNER_USER_IDS` is not copied blindly. Set 2026-12-07 (the preview had no `OWNER_USER_IDS` until then).
4. After `pnpm run deploy:preview`: signed out, `/admin/ai-requests` and `/api/admin/funnel` answer 404; signed in as the owner, `/admin/ai-requests` shows "Plan from a picture".

## Resetting the branch to production's data

Neon console → Branches → `preview-d1` → **Reset from parent** (it takes the parent's data as of now; everything done on the preview is gone). Before that, sign out on the preview (or clear the site's data in the browser), so the browser's copies of preview projects are not offered back to the account. The auth URL and the domains stay. A reset takes production's accounts again: check that `OWNER_USER_IDS` still names the owner's id (checklist, step 3).

## Local development runs on the same branch

Since 2026-12-03 (owner): `pnpm dev` is `CLOUDFLARE_ENV=preview vite dev`, so local work signs in and reads and writes through `preview-d1` (the variables of `env.preview`), never production. Production's auth service does not allow localhost any more.

- Wrangler reads `.env`, then `.env.preview` over it, so **every** secret of `.env` must be set in `.env.preview` too (`DATABASE_URL` the branch's; `STORAGE_*` empty: no storage, plan images stay in the browser), else production's value is used. `scripts/preview/check-local.ts` (run by `pnpm dev` and `pnpm start`, rules in `localEnv.ts`) refuses to start while `.env` holds production secrets and `.env.preview` is missing, leaves one of them out or names production's database host, and while a `.dev.vars` file is in the root (wrangler would read it instead of both).
- Production's values are in `.env.production.local` since 2026-12-03 (owner): neither Vite nor wrangler reads that name in `dev`, `test`, a build or `start` (checked: `pnpm dev` used the branch, `vite dev` bypassing the script and production's build under `vite preview` had no database at all). Only a command that names it reads it: `pnpm db:migrate:production`, `tsx --env-file=.env.production.local …`.
- A tree without `.env` (a worktree, CI, the owner's tree since the rename) has no production secrets to fall through: it starts as it is, with the branch's sign-in.
- `pnpm start` serves the build in `dist`: beside production secrets it serves only a preview build (`CLOUDFLARE_ENV=preview pnpm build`), since production's build carries production's sign-in. CI has no `.env` and serves `pnpm build` as before.
- Checked 2026-12-03 in the owner's tree (a throwaway route that printed only the hosts): `pnpm dev` and a preview build under `pnpm start` use `ep-sweet-band-…` (the branch) for the database and sign-in and no storage; without `CLOUDFLARE_ENV=preview` both used production's.
- Sign in with Google at http://localhost:3000/account: the branch allows localhost (step 3).
