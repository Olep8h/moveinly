# The shared preview

One preview for looking at work before it reaches production (owner, 2026-12-02; the "one shared preview" of Phase 2's decisions). First use: D1 (the room budget) with plan schema 7.

- **Worker:** `moveinly-preview`, https://moveinly-preview.moveinly.workers.dev (`env.preview` in `wrangler.jsonc`: its own rate limits and variables).
- **Database:** the Neon branch `preview-d1`, a copy of the production database (catalogue, accounts, projects as they were when it was made), with its own auth service. Migrations for the preview go only there; nothing from the preview reaches the production database.
- **Publishing:** `pnpm run deploy:preview` builds with `CLOUDFLARE_ENV=preview` and publishes `moveinly-preview` only. It refuses to build while `env.preview.vars.NEON_AUTH_URL` is a placeholder or the production auth URL (`scripts/preview/check-config.mjs`). `pnpm run deploy` (production) is unchanged.
- **Secrets:** in `.env.preview` (git-ignored): `DATABASE_URL` of `preview-d1` and `TURNSTILE_SECRET`, put on the Worker by `scripts/preview/put-secrets.sh`, which never prints them. No `STORAGE_*` (step 4).
- **Set up on 2026-12-02:** branch `preview-d1` (no auto-delete), its auth URL in `env.preview.vars.NEON_AUTH_URL`, the preview's address among the branch's trusted domains.

## Setting it up (once)

Owner, in the Neon console (project of the production database):

1. **Branches → New branch:** name `preview-d1`, parent the production branch, "current data".
2. On `preview-d1`, **Auth**: if it is not on yet, turn it on. Copy its auth URL (public, like `https://ep-….neonauth….aws.neon.tech/neondb/auth`) and send it to me: it goes into `env.preview.vars.NEON_AUTH_URL`.
3. On `preview-d1`, **Auth → Configuration → Domains:** add `https://moveinly-preview.moveinly.workers.dev`. Leave "Allow Localhost" on for this branch (the local fallback below needs it).
4. Create `.env.preview` in the repository root (it is git-ignored) with, for `preview-d1`:
   - `DATABASE_URL=` the branch's connection string (pooled), the same role as production's Worker uses;
   - no `STORAGE_*`: Neon's object storage belongs to the project, not to a branch (checked 2026-12-02: the branch sees the same bucket `plan-images` as production), and production's storage is never given to the preview (owner, 2026-12-02). So the preview has no image storage: a plan image stays in the browser and is not sent to the account. Keep the four `STORAGE_*` keys in `.env.preview` **empty** (`STORAGE_ENDPOINT=` and so on): an empty value means "no storage" to the app, is skipped by `put-secrets.sh`, and in the local fallback hides production's values in `.env`.
5. Optional, for e-mail sign-in on the preview: Cloudflare dashboard → **Turnstile** → the widget → Hostname management: add `moveinly-preview.moveinly.workers.dev`. Google sign-in does not need it.

Google: the app signs in through Neon's shared Google credentials, so nothing is added at Google; the address that matters is the trusted domain in step 3.

Then I run `scripts/preview/put-secrets.sh` and `pnpm run deploy:preview`.

## Resetting the branch to production's data

Neon console → Branches → `preview-d1` → **Reset from parent** (it takes the parent's data as of now; everything done on the preview is gone). Before that, sign out on the preview (or clear the site's data in the browser), so the browser's copies of preview projects are not offered back to the account. The auth URL and the domains stay.

## Fallback: local development on the same branch

If sign-in on the preview does not work: `CLOUDFLARE_ENV=preview pnpm dev` runs the app on http://localhost:3000 against `preview-d1` (variables of `env.preview`). Wrangler reads `.env`, then `.env.preview` over it, so **every** secret must be in `.env.preview` (`DATABASE_URL` above all): a key missing there is taken from `.env`, which is production's. Without a `.dev.vars` file in the root (it would be read instead of both). Sign in with Google there.
