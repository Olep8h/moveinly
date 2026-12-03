# Security review, 2026-12-02

Read-only review of `dev` at `01b2ed5` (worktree `docs/security-review`). Nothing was run against production or any network service; Neon Auth's own configuration is not in the repository, so the items marked "verify" depend on it.

## Summary

| Severity | Count | Items |
| --- | --- | --- |
| Critical | 0 | - |
| High | 0 | - |
| Medium | 2 | M1 the auth service is reachable directly, so the gate's Turnstile and allow-list can be bypassed; M2 the Google return token can sign a victim into the attacker's account (login CSRF), verify Neon's binding |
| Low | 7 | L1 session token readable by JS; L2 no security headers; L3 product lookup open to anonymous callers; L4 bodies read before size checks; L5 Turnstile fails open; L6 projects server function has no Origin check; L7 per-account limits race, no write rate limits |
| Info | 8 | query passthrough, e-mail enumeration, `.gitignore`, DB role, orphaned data, project id oracle, HSTS on a custom domain, dev-only SSRF / limiter fail-open |

Top 3: M1, M2, L1 (with L2: together they decide how bad any future XSS would be).

---

## Findings

### M1 (Medium) The auth service is public: the gate's Turnstile, allow-list and Origin check only guard the app's own route

- Where: `wrangler.jsonc:25` (`NEON_AUTH_URL` is public, by design), `src/server/auth.ts:14-37` (`ALLOWED_PATHS`, `GUARDED_PATHS`), `src/server/auth.ts:147-149` (`x-forwarded-for`).
- Scenario: a bot skips `/api/auth/*` and POSTs straight to `https://ep-…neonauth…/neondb/auth/email-otp/send-verification-otp` with `Origin: https://moveinly.moveinly.workers.dev` (a header a non-browser client can set to anything) and any victim's address, in a loop. No Turnstile token is asked for. The same works for `sign-in/email` (password guessing, credential stuffing), `sign-up/email` (mass accounts, each with a disposable verified address, which then feed L7) and `forget-password/email-otp`. If Neon's limiter keys on `x-forwarded-for`, the bot can also set that header to a fresh value on every request and never hit a per-IP limit. Result: e-mail bombing from the app's sender (its reputation suffers), brute force limited only by Neon's own defaults, account spam.
- Fix (do not implement here):
  1. Find out whether Neon Auth can check the captcha itself (Better Auth's `captcha` plugin with the Turnstile secret, on the service). If it can, move the check there and keep the gate's check as a second layer.
  2. Ask Neon (or test against a development branch) how its rate limits key clients: by the TCP peer, or by `x-forwarded-for`. If it trusts the header, the gate's per-client limit is the only one, and it covers only traffic that goes through the gate.
  3. Set the trusted domains in the Neon console to the production origin only (see M2).
  4. Write the answer into `docs/PLAN.md`. If Neon offers neither, record it as an accepted risk and watch the OTP volume.

#### M1: Neon settings to change (owner changes them; I check after)

Decided 2026-12-02: option A, the Neon console only, no code. The owner changes the settings in the Neon console (project of the production branch; the auth URL in `wrangler.jsonc`); I check each one after from outside, without signing in and without creating accounts. Names follow Neon's documentation of 2026-12-02 (Console: Settings → Better Auth, and Auth → Configuration → Domains; the same settings are in `neon neon-auth config email-password` and `neon neon-auth domain`). Write down the value each setting had before changing it: that value is the way back. Nothing in the table deletes data or cannot be undone. "Auth → Configuration" and "Settings → Better Auth" are the two paths Neon's pages give for the auth settings of the branch; in a console where only one exists, the setting is on that page.

**Before rows 1 and 2: local development uses the production auth service.** `wrangler.jsonc` holds the only `NEON_AUTH_URL`, and `.env` points at the production database; the gate passes `Origin: http://localhost:3000` on, and Google's `callbackURL` is built on the page's own origin. With rows 1 and 2 applied, signing in on `pnpm dev` / `pnpm start` stops working (the e2e tests do not notice: `e2e/fixtures.ts` answers `/api/auth/**` itself). So first make a Neon branch for development (it has its own auth service, where `localhost` stays allowed), and I point local development at it (`NEON_AUTH_URL` and `DATABASE_URL` in `.dev.vars` / `.env`, `.env.example` updated). The same branch is where the owner looks at D1 (plan schema 7) without touching the production projects.

| # | What | Where | Change to | Why | How I check after |
| --- | --- | --- | --- | --- | --- |
| 1 | Trusted domains | Auth → Configuration → Domains | exactly `https://moveinly.moveinly.workers.dev`; remove every other entry, wildcards above all (`*.workers.dev`, `*.vercel.app` and the like) | Neon accepts an `Origin` and redirects back only to these; a wildcard lets someone else's site receive the Google return token (M2, scenario B) | `sign-in/social` straight to Neon (no cookie, no password, creates nothing), varied: `callbackURL` on another site with our `Origin`; our `callbackURL` with another site's `Origin`; both ours. The first two refused (a 4xx; the code may not be exactly `INVALID_ORIGIN`), the third answers a Google address |
| 2 | Allow Localhost | Settings → Better Auth → Allow Localhost | off | On by default: any page on any `localhost` port passes the origin check of the production service, and the return token can be sent to a local page | the same request with `callbackURL` `http://localhost:3000/account`, then with `Origin: http://localhost:3000`: both refused |
| 3 | Email verification | Settings → Better Auth → Verify at Sign-up (`--require-email-verification`) | on, method: Verification code (as now; PLAN.md 2026-11-14) | an unconfirmed account gets no session (`currentUserId` is null), so a bot's account made straight at Neon is useless until it reads the code | the owner signs in on the site with an unconfirmed test account: the site asks for a code and opens no projects (I type no password on production); he closes the test account afterwards |
| 4 | Send the code on sign-up / on sign-in (`--send-verification-email-on-sign-up`, `--send-verification-email-on-sign-in`) | Settings → Better Auth (or the CLI flags) | **read the current values first and send them to me**; the target is off for both | the gate sends the code itself after a sign-up and after a 403 sign-in (`src/server/auth.ts`, "The code that confirms an address is sent from here"); if Neon sends one too, a bot signing up or in straight at Neon makes Neon send mail without Turnstile. The setting may also be what lets the gate's own request through, so change it only together with the check, and turn it back on if the check fails | right after the change the owner signs up a fresh address of his own on the site: exactly one code arrives (none: turn the setting back on). Then he closes that test account on the account page |
| 5 | Revoke sessions on password reset (`--revoke-sessions-on-password-reset`) | Settings → Better Auth | on | a reset after a guessed password ends the guesser's session | read back from the console page together with the owner |
| 6 | Sender of e-mails | Settings → Better Auth → Email provider | stays the shared Neon sender for now | the shared sender is rate-limited by Neon: today that limit is the cap on mail bombing. A custom SMTP sender (needed before launch, PLAN.md 2026-11-14) removes that cap, so it comes together with the `send.otp` webhook below, not before | - |
| 7 | Webhooks | Settings → Better Auth → Webhooks | nothing now | `send.otp` (Neon stops sending codes and calls our Worker, which can limit per address and per IP) and `user.before_create` (blocking: can refuse sign-ups that did not pass the gate) are the only way to close M1 fully. Both are code and, for `send.otp`, an e-mail provider: a separate decision (options in the report) | - |

#### M1: state on 2026-12-02 (night; the owner let me change the settings of this list, row 1 without removing anything, row 4 untouched)

Production branch (`production`, auth `ep-fragrant-dew-b99iks39`), read in the console before any change:

| # | Was | Now | Check |
| --- | --- | --- | --- |
| 1 | trusted domains: only `https://moveinly.moveinly.workers.dev` | unchanged: already exactly the target, nothing to remove | `sign-in/social` with `callbackURL` `https://evil.example/account` and our `Origin`: 403 `INVALID_CALLBACKURL`. With our `callbackURL` and `Origin: https://evil.example`: 200 with a Google address (Neon checks the return address, not the `Origin`, on this endpoint; the token still goes only to our domain) |
| 2 | Allow Localhost: on | unchanged (owner decides in the morning) | `callbackURL` `http://localhost:3000/account`, and `Origin: http://localhost:3000`: both 200. Localhost **is** needed today for signing in on `pnpm dev` / `pnpm start` against production's auth (`wrangler.jsonc` top level). It stops being needed if local development signs in through the branch `preview-d1` instead (`CLOUDFLARE_ENV=preview pnpm dev`, `docs/preview.md`, where Allow Localhost stays on) |
| 3 | Verify at Sign-up: on, Verification code | unchanged (already the target) | read in the console |
| 4 | not shown in the console (CLI flags only) | untouched (owner, 2026-12-02) | - |
| 5 | Revoke sessions on password reset: **off** | **on** (way back: switch it off in Settings → Better Auth) | read back from the console after a reload: on |
| 6 | Email provider: Shared | unchanged | - |
| 7 | Webhooks: none | unchanged | - |

Google sign-in uses Neon's shared keys on both branches. Branch `preview-d1`: trusted domains `https://moveinly.moveinly.workers.dev` (copied) and `https://moveinly-preview.moveinly.workers.dev` (added), Allow Localhost on, Revoke sessions off (as copied).

Not in the console (Neon's documentation names no setting for them): rate limits and how Neon tells clients apart (`x-forwarded-for` or the TCP peer), and a captcha on the service itself. Question for Neon support, to send as is: "Managed Better Auth: are the rate limits on `sign-in/email`, `sign-up/email`, `email-otp/send-verification-otp` and `forget-password/email-otp` keyed by the TCP peer address or by `X-Forwarded-For`, what are the limits, and can a captcha plugin (Cloudflare Turnstile) be enabled on the service?" Until the answer: accepted risk, watch the number of codes sent.

### M2 (Medium, verify) Google return token: login CSRF and token capture depend on Neon properties nobody has checked

- Status: fixed 2026-12-02 on `fix/google-sign-in-state`: state in `sessionStorage` + `gs` in the callback (fix step 1); Neon's own binding not verified (step 2 open; step 3 not done).
- Where: `src/features/account/session.ts:233` (`neon_auth_session_verifier`), `:275-297` (`startRedirectSignIn`, `exchangeToken`), `src/server/auth.ts:153` (the query string is passed on verbatim), `session.ts:239-248` (`callbackURL`).
- Scenario A (login CSRF): the attacker starts a Google sign-in with their own Google account, stops at the redirect back, and copies `https://moveinly…/account?neon_auth_session_verifier=XYZ`. They send that link to the victim ("look at my flat"). On every page `fetchSession` calls `startRedirectSignIn`, which exchanges any verifier it finds in the address, so the victim's browser takes the attacker's session cookie. Neon may bind the verifier to a challenge cookie set in the browser that started the sign-in; if it does not, the victim is now signed in as the attacker. `MoveProjectsDialog` then offers to move the victim's projects that belong to nobody into "their" account, and new projects and products sync there. The attacker reads the victim's apartment plan and shopping list.
- Scenario B (token capture): if the trusted domains in Neon accept a pattern the attacker can host on (for example `*.workers.dev`, or a wildcard added during development), the attacker calls `sign-in/social` on Neon directly with `callbackURL=https://evil.workers.dev/`, then sends the victim the Google consent URL that comes back. After the victim consents, the verifier lands on the attacker's page and can be exchanged for the victim's session (account takeover). That depends on the same binding as in A.
- Fix:
  1. In this code, whatever Neon does: in `signInWithGoogle`, set a one-shot `sessionStorage` flag (a random nonce works too). In `startRedirectSignIn`, exchange the verifier only when that flag is present, then clear it; otherwise drop the parameter unused. A link from someone else then signs no one in.
  2. Verify with Neon: the verifier is single-use, short-lived (minutes) and bound to the initiating browser (the challenge cookie, which `ownCookies` already forwards). The trusted domains are exactly the production origin, plus `localhost` only on development branches.
  3. Optional: in `forwardToAuth`, for `sign-in/social`, refuse a body whose `callbackURL`, `errorCallbackURL` or `newUserCallbackURL` is not on `url.origin` (defence in depth; A and B go to Neon directly anyway).

### L1 (Low) The session token is handed to JavaScript, so HttpOnly protects nothing

- Where: `src/server/auth.ts:184-193`: the body of `get-session` is passed through as it is.
- Scenario: Better Auth's `get-session` answers `{ session: { token, … }, user }`. Any script running on the app's origin (one XSS, a compromised dependency, a browser extension with page access) reads `/api/auth/get-session` and sends `session.token` away. If the cookie is only the token plus a signature, or Neon has the bearer plugin on, the attacker holds the session from their own machine. With no CSP (L2), nothing slows an exfiltration down.
- Fix: for `path === 'get-session'` with a 200 JSON answer, rewrite the body to what the browser uses, `{ user: { id, email, name, emailVerified } }` plus `session.expiresAt` if wanted, and leave out `token` and the session id. First confirm on a development branch which fields Neon returns.

### L2 (Low) No security headers on pages or API answers

- Where: nothing sets them. `src/server.ts:5-9` wraps every response; static and prerendered files have no `public/_headers`. Only `src/server/images/api.ts:85-97` sets CSP and nosniff.
- Scenario: there is no XSS sink today (no `dangerouslySetInnerHTML`; product links are http(s) only through `webAddress` in `schema.ts:234-266` and `productForm.ts:112`; feed links through `feedValues.ts:35-39`). Without a CSP, though, a future sink, or a malicious dependency, runs with full access to the session (L1). Without `frame-ancestors`, any site can frame the app. The cookies are `SameSite=Lax`, so a cross-site frame is signed out and clickjacking of account actions mostly fails; the signed-out forms can still be framed and redressed.
- Fix: in `src/server.ts` (dynamic answers) and `public/_headers` (assets, the prerendered home page), add:
  - `Content-Security-Policy` with `default-src 'self'`; `script-src 'self' https://challenges.cloudflare.com` (plus the hashes or nonce Start's inline scripts need); `frame-src https://challenges.cloudflare.com`; `img-src 'self' https: data: blob:` (shop pictures are https); `connect-src 'self'`; `frame-ancestors 'none'`; `base-uri 'none'`; `form-action 'self'`. Start in `-Report-Only`.
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (pinned, not left to the browser default), and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

### L3 (Low) The product lookup is open to anyone; its Origin check stops browsers only

- Where: `src/features/products/lookup.ts:15-35`, `src/server/products/guard.ts:36-50`, `src/server/products/fetch.ts:84-129`.
- Scenario: a script with no account POSTs to the server function's `/_serverFn/…` address with `Origin` and `Host` set to the same value; `mayLookUp` compares those two headers, so it passes. Each request makes the Worker fetch any public https/http site (up to 4 hops, 7 s each, 2 MB read), parse it, and return the parsed product. The only brake is 10 a minute per `cf-connecting-ip`, and Cloudflare's simple limiter counts per location, so a botnet gets a free fetcher and parser under the app's IPs, which shops may then block. SSRF itself is well contained (see "Checked and sound").
- Fix: require `currentUserId()` in the handler (the editor is signed-in only since 2026-11-30), key the limiter by user id, and keep the IP limit as a second key. Optionally also check `sec-fetch-site: same-origin`.

### L4 (Low) Bodies are read whole before their size is checked

- Where: `src/server/auth.ts:132-136` (`request.arrayBuffer()`, then the 16 KB check). The projects server function (`src/features/projects/cloud/remote.ts:25-31`): Start runs `request.json()` with no limit, and `putProject` runs `parsePlan` (`src/server/projects/store.ts:166-171`) before the 500 KB check (`:176`).
- Scenario: an anonymous POST of 90 MB to `/api/auth/sign-in/email` (with the right Origin) is held in the isolate's memory, up to the 128 MB limit, before it is refused. A signed-in user sends a 50 MB plan: validation and `parsePlan` burn CPU first. On the free plan that request is simply killed, so the impact is per-request resource exhaustion and noisy errors, not data loss.
- Fix: in the gate, reject on `content-length` first, then read with `readUpTo(request, MAX_BODY_BYTES)` (it already exists in `images/api.ts:129`). For server functions, add a Start request middleware (or a check in `src/server.ts` for `/_serverFn/`) that refuses a `content-length` above about 600 KB, and measure `JSON.stringify(input.plan)` before `parsePlan`.

### L5 (Low) Turnstile fails open when the secret is missing

- Where: `src/server/auth.ts:42-44`.
- Scenario: a redeploy to a new Worker, a renamed secret or a `wrangler secret delete` leaves `TURNSTILE_SECRET` unset. Every guarded endpoint is then open without any sign, and nothing in CI or at deploy time notices.
- Fix: when `NEON_AUTH_URL` is set and the request's host is not `localhost`, treat a missing secret as "not a person" and log it once (`console.error`, visible in Workers observability). Or add a `/api/health` check that the deploy script calls.

### L6 (Low) The projects server function relies on SameSite alone against CSRF

- Where: `src/features/projects/cloud/remote.ts:25-45` (actions `put`, `remove`, `purge`). The REST writes check `Origin` (`images/api.ts:108`, `taste/api.ts:34`, `catalogue/settings.ts:72`, `account/gettingStarted.ts:79`); this endpoint does not.
- Scenario: today a cross-site form cannot do harm. Start parses `multipart/form-data` and `x-www-form-urlencoded` bodies as `FormData`, which the strict Zod validator refuses, and the session cookie is `SameSite=Lax`, so it is not sent on a cross-site POST. One change breaks that: a future server function whose validator accepts `FormData`, a cookie that becomes `SameSite=None` (embedding, a mobile shell), or a same-site page (another Worker under `moveinly.workers.dev`). After that, `purge`, which deletes every project and image of the account, is one form away.
- Fix: one Start middleware for all server functions that refuses state-changing calls whose `Origin` is not the app's own (or whose `sec-fetch-site` is present and not `same-origin`). It is the same rule the REST routes follow.

### L7 (Low) Per-account limits are check-then-write, and writes have no rate limit

- Where: `src/server/projects/store.ts:181-193` (count, then insert), `src/server/images/api.ts:118-125` (list, then put), `MAX_IMAGE_BYTES` 25 MB times `MAX_IMAGES_PER_OWNER` 60 (`images/api.ts:8-10`). Taste, market, getting-started and project writes have no limiter.
- Scenario: one account sends 60 image PUTs in parallel. Each sees fewer than 60 files, so all are stored. With accounts made outside the gate (M1), every throwaway account holds about 1.5 GB of object storage plus 50 × 500 KB of `jsonb`, on the owner's bill. Every API request also costs one `get-session` call to Neon, with no cap per user.
- Fix: add a `WRITE_LIMITER` rate-limit binding keyed by user id for image PUTs and project puts. Cap the total bytes per account (sum the sizes from `list`). Consider 10 MB per plan image, since a plan scan rarely needs more. The count races can stay (the caps are technical ceilings); the rate limit removes the parallel burst.

---

## Info

- I1 `src/server/auth.ts:153`: the query string goes to the service as it is, for every allowed path. Pass it on only for `get-session` (`neon_auth_session_verifier`, `disableCookieCache`) and drop it elsewhere, to keep the allow-list closed in parameters too.
- I2 `src/features/account/session.ts:43`: sign-up answers `…ALREADY_EXISTS`, so registered addresses can be enumerated (behind Turnstile at the gate; not at Neon, see M1). Accepted trade-off for a clear form; note it in the decision log.
- I3 `.gitignore` lists `.env` only. `.env.local`, `.dev.vars` and `.dev.vars.production` (the Cloudflare plugin reads `.dev.vars`) would be committed. Add `.env*`, `!.env.example` and `.dev.vars*`.
- I4 `src/server/db.ts:11-14`: the Worker's `DATABASE_URL` is presumably the owner role, which can run DDL and touch every table. Like `scripts/catalogue/role.sql`, give the app its own role: `SELECT/INSERT/UPDATE/DELETE` on `projects`, `taste_profiles` and `account_settings`, and `SELECT` on the catalogue tables. Verify which role production uses.
- I5 `src/features/account/closeAccount.ts:36-44`: the browser drives the deletion. An account deleted at Neon in another way, or a run that stops between steps, leaves rows in `projects`, `taste_profiles` and `account_settings`, and images under `<owner>/`, keyed by an id nobody can sign in as again (GDPR retention). Later: one server action that purges everything, or a periodic sweep of owners Neon no longer knows.
- I6 `src/server/projects/store.ts:181-193`: `projects.id` is a global primary key, so a `put` with `baseRevision: null` and someone else's id answers `not-found` instead of creating. That is an existence oracle and a way to squat on an id, but only for someone who already knows a random UUIDv4. Acceptable; the same holds for `remove`.
- I7 Headers: `*.workers.dev` is on the HSTS preload list (the `.dev` TLD), so HSTS adds nothing today. Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` when a custom domain arrives.
- I8 `src/server/products/fetch.ts:28-31` and `guard.ts:48-50`: under `pnpm dev`, a name that resolves to 127.0.0.1 (for example `*.nip.io`) reaches the developer's own ports 80 and 443. This is documented; keep the dev server on `localhost` only. A limiter that throws lets the lookup through (fail open, a stated choice).

---

## Checked and sound

- Auth gate, endpoints: exact-match allow-list (`auth.ts:14-26`). No path tricks (`..`, encoded slashes) can reach admin or token endpoints, and the route has only GET and POST.
- Auth gate, Origin: every non-GET request needs `Origin === url.origin` (`auth.ts:129`). `null` and missing are refused.
- Auth gate, cookies: only `neon-auth.*` cookies go upstream (`auth.ts:70-79`). Set-Cookie loses `Domain`, `Path` and `SameSite` and gets `Path=/; SameSite=Lax`; `Secure` and `HttpOnly` are kept (`auth.ts:86-92`). No `Location` or other upstream header is passed back (`auth.ts:185-189`), and `redirect: 'manual'` is set.
- Auth gate, confirmation code: it is sent only after a guarded request, either a successful sign-up or a sign-in refused with `EMAIL_NOT_VERIFIED`, and only to the address in that same body (`auth.ts:166-182`). It cannot be aimed at a third address.
- Turnstile (when the secret is set): token length is capped, `remoteip` is sent, errors fail closed, and there is a timeout (`auth.ts:42-63`).
- `currentUserId` / `userIdFromCookies`: asked of the service per request, unverified addresses get null, and errors give null (`auth.ts:197-219`).
- Open redirect via `next`: `safeNextPath` (`nextPath.ts:4`) refuses `//`, `/\`, schemes, whitespace and over-long values, and both `/account` and `/style` re-check it. `navigate({ href })` stays on the origin. Paraglide's redirects are built from the request URL on the same origin.
- Projects, ownership: every query in `store.ts` filters on `owner_id`, and a foreign id reads as not found. Writes are conditional on `revision` (`store.ts:215-229, 254-265`), so conflicts are never overwritten. The server stores only `parsePlan` output, with the NUL and lone-surrogate guards, and errors become a bare `unavailable` (`api.ts:79-84`).
- `ownerId` / `x-owner-id` / `other-user`: compared with the session's id before anything else in every endpoint (`projects/api.ts:77`, `images/api.ts:63`, `taste/api.ts:29`, `catalogue/api.ts:39`, `productApi.ts:27`, `settings.ts:67`, `gettingStarted.ts:75`). The custom header also blocks cross-site reads of the GET endpoints, and there are no CORS headers anywhere.
- Claiming nobody's projects and sync: purely local, and every server write goes through the owner-filtered store. The browser's `ownedRepository` is not relied on for security.
- REST writes: Origin is checked on taste, market, getting-started and image PUTs. Bodies are capped with `content-length` and `readUpTo`, then validated with strict Zod schemas. The profile is computed on the server, never taken from the body.
- SQL: Drizzle's builder and `sql` templates parameterise every value. `sql.raw` appears only with constant column names (`catalogue/store.ts:115-156`). The search's `ilike` escapes `\ % _` (`search.ts:309`). The keyset cursor is base64 JSON validated by a Zod tuple with a filters hash, and its values are bound parameters (`search.ts:180-244, 380`). The taste SQL interpolates only numbers and constants. The product id is checked by regex before the database (`productApi.ts:13, 36`).
- Error messages: every catch returns a fixed code. No query, host or stack reaches the browser.
- Images: the id is a strict UUID, so there is no traversal. The key is `encodeURIComponent(owner)/id`, and each segment is encoded again in the S3 address. Type comes from the first bytes (PNG, JPEG, WebP only); the size is capped by header and by streaming. The image is served only as one of the three types, with `nosniff`, `CSP: default-src 'none'; sandbox`, `Content-Disposition: attachment` and `private, no-store`. SVG and HTML can never be stored or served as images. The `x-image-name` header is limited to a safe character set. The sweep deletes only the caller's own unreferenced files.
- Product lookup SSRF: http(s) only. No userinfo and no port. Hostnames must be DNS names with an alphabetic TLD, which excludes every IP notation, and internal suffixes are refused. Every redirect hop is re-validated (at most 3), with a 7 s timeout, a 2 MB read cap, an HTML content type, and no cookies or visitor IP sent. A deployed Worker cannot reach private networks, which covers DNS rebinding.
- Rate limits: `CATALOGUE_LIMITER` is keyed by user and applied after authentication to both search and product detail. `LOOKUP_LIMITER` is keyed by IP (see L3).
- Partner links: templates must start with `https://` and contain `{url}` (`affiliate.ts:18-21`). The product address is `encodeURIComponent`-ed into them. Only listed shop domains are wrapped (`partnerLinks.ts:26-34`), and every outbound link has `noopener noreferrer`, plus `sponsored` on partner links. eHUB's own redirect is the partner's, not an open redirect of the app.
- Secrets: `wrangler.jsonc` holds only public values (auth URL, eHUB templates, limiter ids). `DATABASE_URL`, `STORAGE_*` and `TURNSTILE_SECRET` are Worker secrets, and `.env.example` lists them empty. CI and the catalogue workflows pass `workflow_dispatch` inputs through `env`, not into `run:` (no script injection), and the catalogue jobs use the limited `catalogue_writer` role.
