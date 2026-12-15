# moveinly.app: the switch

Owner's decision of 2026-12-10 (`docs/PLAN.md`): https://moveinly.app is the address for everyone. Branch `feat/moveinly-app-domain`.

## What the code does

- One setting: `vars.APP_ORIGIN` in `wrangler.jsonc`, per environment. The Worker reads it per request (`src/server/site.ts`); the build reads the same file (`vite.config.ts` → `__APP_ORIGIN__`, `src/lib/site.ts`) for canonical, hreflang and Open Graph (`src/lib/seo.ts`) on the six prerendered pages.
- `LEGACY_HOSTS`: hosts that answer a 301 to the same path and query on `APP_ORIGIN` (`src/server/siteRequests.ts`). `LEGACY_API_UNTIL`: until then `/api/` and `/_serverFn/` on a legacy host are still answered, so a tab open at the switch can send what it holds.
- The prerendered pages (`src/lib/prerendered.ts`) go through the Worker (`assets.run_worker_first`), which serves their files through `ASSETS`: otherwise an old address could not be moved. Every other static file (`/assets/*`, icons, quiz photos) is still served before the Worker, on any host, so an old tab keeps its chunks.
- Origin checks compare the `Origin` header with the request's own origin (unchanged): they hold on any host, also localhost and e2e; a legacy host's pages never reach them.
- `robots.txt` and `sitemap.xml` come from the Worker. Production (`SEARCH_INDEXING: on`) lists the six pages; the preview says `Disallow: /` and every answer carries `x-robots-tag: noindex, nofollow`.
- Mails to the owner: from `MAIL_FROM` (`moveinly <noreply@moveinly.app>`), with the link on `APP_ORIGIN`. Legal texts: contact `hello@moveinly.app`; the terms name moveinly.app.
- Sessions: the auth cookie is host-only (`ownSetCookie` drops `Domain`), and `workers.dev` is a public suffix, so the old address's cookie is never sent to moveinly.app. Browser storage (IndexedDB, `localStorage`) is per origin: on moveinly.app everyone starts signed out, with no account remembered, and signs in once. Projects come from the account; only what an old tab never sent stays on the old origin, hence the API window.

## Before deploy 1 (done by the owner, 2026-12-10)

- Neon (production) Auth → Domains: `https://moveinly.app` (the workers.dev address kept).
- Turnstile widget → Hostname management: `moveinly.app` (the old one kept). `www` is not added anywhere: it only redirects.
- Email Routing: `hello@moveinly.app` → the owner's mailbox. Resend: `moveinly.app` verified; `_dmarc` `p=none`.
- Google Search Console: the domain verified.
- Web Analytics: a site `moveinly.app` with the JS snippet (automatic setup off). Its token is `PRODUCTION_BEACON_TOKEN` (`src/lib/analytics.ts`) since 2026-12-10.

## Deploy 1 (owner's "yes")

`LEGACY_HOSTS: "www.moveinly.app"`, `LEGACY_API_UNTIL: ""`. Merge into `dev`, then `main`; CI in three browsers; `pnpm run deploy`. Wrangler creates the custom domains (DNS records and certificates; the apex has only MX and TXT). If it refuses, stop.

Check on https://moveinly.app: the home page and `/cs`, `/robots.txt`, `/sitemap.xml`, a canonical tag; `www.moveinly.app/x` → 301 to `moveinly.app/x`; the old address still works as before. The owner signs in by e-mail and with Google, opens a project, changes it, sees it saved; sends a feedback message and gets the mail from `noreply@moveinly.app` with a moveinly.app link.

Done 2026-12-11: `main` `fac7826` (CI run 48771139888, WebKit green on the re-run of its job: `docs/reviews/flaky-tests.md`), version `1dc47e79`. Checked: https://moveinly.app 200 (certificate by Google Trust Services, `moveinly.app` and `*.moveinly.app`, until 2027-02-09; canonical, the new analytics token), `/cs`, `/robots.txt`, `/sitemap.xml`, `/editor`, `/api/auth/get-session` 200; `www.moveinly.app/` and `/cs/terms?x=1` 301 to the same path on moveinly.app; https://moveinly.moveinly.workers.dev/ and `/cs/terms` 200, no redirect.

## Deploy 2 (a separate "yes", after the owner's check)

`LEGACY_HOSTS: "www.moveinly.app,moveinly.moveinly.workers.dev"`, `LEGACY_API_UNTIL: "2026-12-26T00:00:00Z"` (14 days: the old address answers `/api/` and `/_serverFn/` through 25 December 2026, UTC). The owner checked on moveinly.app on 2026-12-11 before the "yes": sign-in by e-mail and with Google, a project saved and synced, the feedback mail from `noreply@moveinly.app` with a moveinly.app link. Commit, merge, `pnpm run deploy`.

Done 2026-12-11: `main` `f604357` (CI run 48786226061, green at the first attempt), version `e85d61d5`. Checked: the old address's `/`, `/cs/terms?x=1` and `/editor` answer 301 to the same path and query on moveinly.app (`cache-control: public, max-age=86400`); its `/api/auth/get-session` answers 200 without a redirect, and so do `/assets/index-DE_J6kht.js` and `/favicon.svg`; moveinly.app's `/`, `/cs/terms`, `/editor` 200; `www.moveinly.app/cs/terms?x=1` 301 to moveinly.app.

Check: `https://moveinly.moveinly.workers.dev/cs/terms?x=1` → 301 to `https://moveinly.app/cs/terms?x=1`; `/` too; `/api/auth/get-session` on the old host still answers.

Sign-in never breaks: until deploy 2 both addresses work, and the old one stays in Neon Domains and Turnstile through the window.

## After

- eHUB: add moveinly.app as the promotional web in the profile.
- Google OAuth: production has had its own Google client since 2026-12-04 (Neon's shared credentials only on the preview branch). Done by the owner on 2026-12-11 in Google Auth Platform: the home page, `/privacy` and `/terms` on moveinly.app; authorised domains moveinly.app and neon.tech; the logo uploaded; branding sent for Google's review.
- Neon Auth (production), done by the owner on 2026-12-11: its own SMTP through Resend, sender `moveinly <noreply@moveinly.app>`, a Resend key of its own (`neon-auth-smtp`). "Verify at Sign-up" (method "Verification code") is on on every branch: the service sends the code after a sign-up, and the gate asks for none then (`forwardToAuth`; with both, two mails came and only the later code worked). The owner checked on production on 2026-12-11 with an address of their own: a sign-up gave two mails (the gate before this fix), the sign-in of the unconfirmed account one (Neon sends no code on sign-in, so the gate keeps sending that one).
- Search Console: `https://moveinly.app/sitemap.xml` submitted by the owner on 2026-12-11.
- When `LEGACY_API_UNTIL` has passed (from 26 December 2026): remove the workers.dev address from Neon Domains and Turnstile; `LEGACY_API_UNTIL` may then be emptied (the old host then moves everything).
- `og:image`: done 2026-12-11 (`public/og/`, `pnpm og:images`).

## SEO and the one code mail (2026-12-11)

Released: `main` `6f0188b` (CI run 48801945587, green at the first attempt), version `3cad0093`. Checked with curl: the titles of `/` and `/cs`, their `og:image` (`/og/moveinly-en.png` and `-cs.png`, 200, `image/png`) and `seznam-wmt`; `x-robots-tag: noindex, nofollow` on `/editor` and `/cs/editor`, none on `/` and `/privacy`; the home page's JSON-LD holds Organization and SoftwareApplication. Left to the owner then: Google's Rich Results Test and Seznam Webmaster's verification.

Done by the owner (reported 2026-12-15): the Rich Results Test finds 2 valid items; Seznam Webmaster is confirmed by the meta tag; Bing Webmaster is confirmed and has the sitemap; the site is in Google's index and is the first result for "moveinly" in Czechia.

Open after the audit of 2026-12-15 (`docs/reviews/2026-12-15-seo-web-quality-audit.md`): `http://moveinly.app` answered 200 without a redirect until the owner turned on Always Use HTTPS in Cloudflare the same day (301 now); links to `/cs/` (a 307 to `/cs`) are fixed on `fix/locale-link-no-slash`.
