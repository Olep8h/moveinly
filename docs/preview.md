# The shared preview

One preview for looking at work before it reaches production (owner, 2026-12-02; the "one shared preview" of Phase 2's decisions). First use: D1 (the room budget) with plan schema 7.

- **Worker:** `moveinly-preview`, https://moveinly-preview.moveinly.workers.dev (`env.preview` in `wrangler.jsonc`: its own rate limits and variables).
- **Database:** the Neon branch `preview-d1`, a copy of the production database (catalogue, accounts, projects as they were when it was made), with its own auth service. Migrations for the preview go only there; nothing from the preview reaches the production database.
- **Publishing:** `pnpm run deploy:preview` builds with `CLOUDFLARE_ENV=preview` and publishes `moveinly-preview` only. It refuses to build while `env.preview.vars.NEON_AUTH_URL` is a placeholder or the production auth URL (`scripts/preview/check-config.mjs`). `pnpm run deploy` (production) is unchanged.
- **Secrets:** in `.env.preview` (git-ignored, the keys of `.env.example`), put on the Worker by `scripts/preview/put-secrets.sh`, which never prints them.

## Setting it up (once)

Owner, in the Neon console (project of the production database):

1. **Branches → New branch:** name `preview-d1`, parent the production branch, "current data".
2. On `preview-d1`, **Auth**: if it is not on yet, turn it on. Copy its auth URL (public, like `https://ep-….neonauth….aws.neon.tech/neondb/auth`) and send it to me: it goes into `env.preview.vars.NEON_AUTH_URL`.
3. On `preview-d1`, **Auth → Configuration → Domains:** add `https://moveinly-preview.moveinly.workers.dev`. Leave "Allow Localhost" on for this branch (the local fallback below needs it).
4. Create `.env.preview` in the repository root (it is git-ignored) with, for `preview-d1`:
   - `DATABASE_URL=` the branch's connection string (pooled), the same role as production's Worker uses;
   - `STORAGE_ENDPOINT=`, `STORAGE_ACCESS_KEY_ID=`, `STORAGE_SECRET_ACCESS_KEY=`, `STORAGE_REGION=` the branch's object storage, if Neon gives the branch its own. With production's values instead, the preview writes plan images into production's bucket: they are immutable files keyed by account and image id, so it can only add files, never change production's, but they stay there after the branch is reset.
5. Optional, for e-mail sign-in on the preview: Cloudflare dashboard → **Turnstile** → the widget → Hostname management: add `moveinly-preview.moveinly.workers.dev`. Google sign-in does not need it.

Google: the app signs in through Neon's shared Google credentials, so nothing is added at Google; the address that matters is the trusted domain in step 3.

Then I run `scripts/preview/put-secrets.sh` and `pnpm run deploy:preview`.

## Resetting the branch to production's data

Neon console → Branches → `preview-d1` → **Reset from parent** (it takes the parent's data as of now; everything done on the preview is gone). Before that, sign out on the preview (or clear the site's data in the browser), so the browser's copies of preview projects are not offered back to the account. The auth URL and the domains stay.

## Fallback: local development on the same branch

If sign-in on the preview does not work: `CLOUDFLARE_ENV=preview pnpm dev` runs the app on http://localhost:3000 against `preview-d1` (variables of `env.preview`). Wrangler reads `.env`, then `.env.preview` over it, so **every** secret must be in `.env.preview` (`DATABASE_URL` above all): a key missing there is taken from `.env`, which is production's. Without a `.dev.vars` file in the root (it would be read instead of both). Sign in with Google there.
