# First users milestone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make moveinly ready for its first 5–10 people: a feedback form (signed in and guest), mail to the owner, the owner's list and a weekly funnel, own funnel events, Cloudflare Web Analytics, Workers Logs, automatic retention, and product pictures served through our Worker.

**Architecture:** Server logic as plain functions over a database and storage handle, tested on PGlite and stand-ins (as `src/server/taste/api.ts`); thin file routes under `src/routes/api/`; UI in `src/features/feedback/` and `src/features/admin/` (hooks + one component per file). Retention runs as a Worker cron (`scheduled` in `src/server.ts`), so it uses the secrets the Worker already has.

**Tech Stack:** TanStack Start, Drizzle (Postgres on Neon, PGlite in tests), Zod, Cloudflare Workers (Cache API, rate limiter, cron), Neon object storage through `aws4fetch`, Resend over plain `fetch`, Playwright + axe.

**Spec:** `docs/plans/2026-12-03-first-users.md` with the owner's answers (decision log, 2026-12-03); the form's look: https://claude.ai/artifact/PSosE1mp2oMduZfdDdn1tk (accepted). Legal texts: another branch (`feat/legal-texts`), merged before inviting anyone.

## Global Constraints

- No new dependencies (Resend is called with `fetch`; metadata is stripped by our own code).
- Every message key in `messages/en.json` and `messages/cs.json`; data states through `src/components/states/` (loading, error, empty kept apart).
- Feedback topics, in this order: `country` ("No products or shops from my country"), `kind` ("A kind of furniture or a function is missing"), `how` ("I do not understand how to do something"), `bug` ("I found a bug"), `other` ("Something else").
- Message 1–4000 characters; screenshot optional, PNG/JPEG/WebP by first bytes, at most 5 MB, metadata (EXIF, XMP, IPTC, text chunks) removed before storing; reply address optional when signed in (default the account's), required for a guest; a guest passes Turnstile.
- Sent with every message and shown in "What will be sent with it": page path, locale, viewport width and height, device pixel ratio, build commit.
- Country (topic `country` only): required ISO 3166-1 alpha-2, default `request.cf.country`; shops optional, at most 300 characters.
- Retention: a message until marked done plus 365 days; screenshots 90 days; funnel events 13 months (proposal; the owner confirms with the legal texts); removed by a nightly job.
- Owner only: `/admin/feedback` and its APIs answer only when the session's user id is in the Worker secret `OWNER_USER_IDS` (comma-separated); anyone else gets 404, never a hint the page exists.
- Mail to the owner through Resend (`RESEND_API_KEY`, `FEEDBACK_NOTIFY_TO`, sender `onboarding@resend.dev`); a failed mail never fails the form.
- Funnel steps (event names): `signed_up`, `email_confirmed`, `quiz_done`, `project_created`, `room_drawn`, `item_added`, `product_added_by_link`, `product_chosen_from_catalogue`, `budget_set`, `budget_applied`, `shopping_list_opened`, `view_3d_opened`, `project_exported`, `shop_opened`, `feedback_sent`, `returned`. No plan content in an event.
- Analytics: Cloudflare Web Analytics beacon only (no cookies), token in the public Worker variable `CF_BEACON_TOKEN`; none on the preview Worker or locally.
- Migrations only after a Neon snapshot, green CI and the owner's "yes".

## Review Focus

1. A guest who fails Turnstile, or sends a token twice, stores nothing and is told to try again (Task 4 test `refuses a guest without a valid token`).
2. A JPEG whose EXIF holds a GPS position comes out with no APP1 segment and still decodes (Task 3 test `drops EXIF and keeps the image`).
3. Someone signed in who is not the owner opening `/admin/feedback` or calling its API gets 404 (Task 7 tests `answers 404 to a non-owner`, e2e `a non-owner sees not found`).
4. The product picture proxy refuses a host that is not a shop's and a response that is not an image, and never forwards the visitor's IP (Task 10 tests).
5. The nightly job deletes a screenshot file and its key together; a failed storage delete keeps the key so the next night tries again (Task 9 test `keeps the key when the file could not be deleted`).

---

### Task 1: Workers Logs and Cloudflare Web Analytics

**Files:**
- Modify: `wrangler.jsonc` (`observability: { enabled: true }` at the top level; `CF_BEACON_TOKEN: ""` in production `vars`, not in `env.preview`)
- Create: `src/lib/analytics.ts`, `src/lib/analytics.test.ts`
- Modify: `src/routes/__root.tsx` (head scripts), `vite.config.ts` only if the token has to be compiled in for prerendered pages

**Interfaces:**
- Produces: `beaconScript(token: string | null): { src: string; type: 'module'; 'data-cf-beacon': string } | null`

- [ ] Test: `beaconScript(null)` and `beaconScript('')` are null; `beaconScript('abc')` gives `type` `module` (as Cloudflare's snippet of 2026-12-03), `src` `https://static.cloudflareinsights.com/beacon.min.js` and `data-cf-beacon` `{"token":"abc"}`.
- [ ] Run, see it fail; implement; run, see it pass.
- [ ] The root head adds the script when the token is set at build time (`define` like the build commit); the prerendered home page carries it. Check `pnpm build` output for the tag with a dummy token, and its absence with none.
- [ ] Commit `feat(analytics): Cloudflare Web Analytics beacon and Workers Logs`.

### Task 2: Tables and stores

**Files:**
- Modify: `src/db/schema.ts`; generate `drizzle/0007_*.sql` with `pnpm db:generate`
- Create: `src/server/feedback/store.ts` (+ test), `src/server/events/store.ts` (+ test)

**Interfaces:**
- Produces:
  - table `feedback`: `id uuid pk`, `owner_id text null` (null for a guest), `created_at`, `topic text`, `country char(2) null`, `shops text null`, `message text`, `reply_email text null`, `page text`, `locale text`, `viewport_w int`, `viewport_h int`, `dpr real`, `build text`, `screenshot_key text null`, `screenshot_at timestamptz null`, `done_at timestamptz null`; indexes on `(done_at)`, `(created_at)`.
  - table `product_events`: `id bigserial pk`, `owner_id text`, `name text`, `day date`, `created_at`, unique `(owner_id, name, day)`; index `(name, created_at)`.
  - `saveFeedback(db, row: NewFeedback): Promise<{ id: string }>`; `listFeedback(db, filter: { topic?: Topic; country?: string; state: 'new' | 'done' | 'all' }): Promise<FeedbackRow[]>` newest first, at most 200; `markFeedbackDone(db, id: string): Promise<boolean>`.
  - `recordEvent(db, ownerId: string, name: EventName, now: Date): Promise<void>`: first time per account per name, except `returned` and `shop_opened`, which are once per account per day (`on conflict do nothing`).
  - `weeklyFunnel(db, weeks: number, now: Date): Promise<Array<{ week: string; counts: Record<EventName, number> }>>`: distinct accounts per name per ISO week (`to_char(date_trunc('week', created_at), 'IYYY-"W"IW')`), newest week first.
  - `EVENT_NAMES` and `type EventName` in `src/server/events/names.ts` (the list in Global Constraints).

- [ ] Tests on PGlite (as `src/server/taste/store.test.ts`): save and list with each filter; mark done; `recordEvent` twice keeps one row, `returned` on two days keeps two; `weeklyFunnel` counts distinct accounts per week.
- [ ] Run, fail; implement; pass. `pnpm db:generate`; read the SQL (two `CREATE TABLE`, indexes, nothing else).
- [ ] Commit `feat(db): feedback and product events tables`.

### Task 3: Strip picture metadata

**Files:** Create `src/server/feedback/stripMetadata.ts` (+ test); export `sniff` from `src/server/images/api.ts` as `sniffImageType`.

**Interfaces:**
- Produces: `stripMetadata(bytes: Uint8Array, type: 'image/png' | 'image/jpeg' | 'image/webp'): Uint8Array | null` (null when the file's structure cannot be walked).

- [ ] Tests, files built in the test from byte arrays: JPEG keeps SOI, APP0, DQT…EOI and drops APP1 (EXIF and XMP), APP13 and COM (`drops EXIF and keeps the image`: the output starts `FF D8`, ends `FF D9`, has no `FF E1`); PNG drops `tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME`, keeps `IHDR`, `IDAT`, `IEND` and their CRCs; WebP drops `EXIF` and `XMP ` chunks, clears the EXIF and XMP flags in `VP8X` and fixes the RIFF size; a truncated file gives null.
- [ ] Fail, implement (segment and chunk walks, no decoding), pass.
- [ ] Commit `feat(feedback): strip metadata from screenshots`.

### Task 4: `POST /api/feedback` and `GET /api/feedback/context`

**Files:** Create `src/server/feedback/api.ts` (+ test), `src/server/feedback/schema.ts`, `src/server/turnstile.ts` (move `isPerson` from `src/server/auth.ts`, export `checkTurnstile(request: Request): Promise<boolean>`; `auth.ts` imports it), `src/routes/api/feedback.ts`, `src/routes/api/feedback_.context.ts`. Modify `wrangler.jsonc` (`FEEDBACK_LIMITER`: 5 per 60 s, both envs).

**Interfaces:**
- Consumes: Task 2 `saveFeedback`, Task 3 `stripMetadata`, `sniffImageType`, `imageStorage()` (key `feedback/<feedback id>`), `readUpTo`.
- Produces: `answerFeedbackRequest(request, ctx: { userId: string | null; db; storage; limiter; checkPerson: (r: Request) => Promise<boolean>; notify: (row: FeedbackRow) => Promise<void>; waitUntil: (p: Promise<unknown>) => void }): Promise<Response>`; body `multipart/form-data` with field `data` (JSON by `feedbackSchema`) and optional file `screenshot`; answers `{ status: 'ok' }` 201, else: 400 `invalid`, 403 `forbidden` (origin) / `not-a-person`, 413 `too-large`, 429 `slow-down`, 503 `unavailable`. `answerFeedbackContext(request): Response` → `{ country: string | null }` from `request.cf?.country`.

- [ ] Tests: a signed-in message is stored with `owner_id`; `refuses a guest without a valid token` (403, nothing stored); a guest without a reply address is 400; a message of 4001 characters is 400; topic `country` without a country is 400; a 5 MB + 1 byte screenshot is 413; a screenshot that is a PDF renamed is 400; a JPEG with EXIF is stored without APP1; another origin is 403; the limiter's refusal is 429; `notify` runs through `waitUntil` after the row is stored, and its rejection still answers 201.
- [ ] Fail, implement, pass. The limiter key is the user id, else `cf-connecting-ip`.
- [ ] Commit `feat(feedback): the feedback endpoint`.

### Task 5: The form, the dialog and the entry points

**Files:** Create in `src/features/feedback/`: `topics.ts`, `countries.ts` (ISO codes; names through `Intl.DisplayNames` in the current locale, sorted by name), `sentContext.ts` (+ tests for both pure modules), `remote.ts`, `useFeedbackForm.ts`, `components/FeedbackForm.tsx`, `TopicCards.tsx`, `CountryFields.tsx`, `MessageField.tsx`, `ScreenshotField.tsx`, `ReplyField.tsx`, `WhatIsSent.tsx`, `FeedbackThanks.tsx`, `FeedbackDialog.tsx`, `FeedbackButton.tsx`, `FeedbackSection.tsx`. Modify the header (`src/components/layout/`, and the editor's header) to hold `FeedbackButton`; `/account` (`AccountScreen`) to hold `FeedbackSection`; `NothingFound` (page and panel) to add "Nothing found? Tell us" opening the dialog with topic `kind` (or `country` when a market filter shows nothing). `e2e/feedback.spec.ts`; a line in `e2e/a11y.spec.ts`.

**Interfaces:**
- Consumes: Task 4 endpoints; `useSignedInState`; `Turnstile` component; `buildInfo` from `src/lib/build.ts`.
- Produces: `openFeedback(topic?: Topic)` (a small store or context the header and empty states call).

- [ ] Pure tests: `sentContext({ path, locale, width, height, dpr, build })` gives the rows shown under "What will be sent with it"; `countryOptions('cs')` holds `CZ` named "Česko" and is sorted; `validateFeedback` mirrors the server's rules.
- [ ] e2e (fixtures answer `/api/feedback*`): the header icon opens the dialog, the focus goes into it, Escape closes it back to the icon; picking "country" shows country (preselected from the context answer) and shops; sending shows the thank-you (`role="status"`); a 503 shows `ErrorState` with "Try again" and keeps the text; a guest sees the Turnstile and a required address; "Nothing found? Tell us" opens it with the topic picked; the `/account` section is the same form; Czech on `/cs/account`.
- [ ] Look as in the mockup (topic cards with icons, fields by topic, the thank-you with the tick drawn once, nothing moving under reduced motion).
- [ ] Commit in slices; `feat(feedback): ...`.

### Task 6: Mail to the owner

**Files:** Create `src/server/feedback/notify.ts` (+ test); wire it in `src/routes/api/feedback.ts`.

**Interfaces:**
- Produces: `notifyOwner(row: FeedbackRow, options: { apiKey: string | null; to: string | null; fetch: typeof fetch; origin: string }): Promise<void>`; does nothing without key or address.

- [ ] Tests: posts to `https://api.resend.com/emails` with `from` `moveinly <onboarding@resend.dev>`, `to` the owner, subject `Feedback: <topic> (<country>)`, a text body with the first 500 characters and a link `<origin>/admin/feedback`; a non-2xx answer rejects (the route logs it); no key → no request.
- [ ] Commit `feat(feedback): mail the owner through Resend`.

### Task 7: The owner's list and the weekly funnel

**Files:** Create `src/server/admin/owner.ts` (`isOwner(userId: string | null, ids: string | undefined): boolean`), `src/server/admin/api.ts` (+ tests), routes `src/routes/api/admin.feedback.ts`, `src/routes/api/admin.feedback_.$id.ts` (POST done, GET screenshot), `src/routes/api/admin.funnel.ts`, `src/routes/admin.feedback.tsx`; UI in `src/features/admin/` (`useFeedbackList.ts`, `useFunnel.ts`, `components/FeedbackList.tsx`, `FeedbackFilters.tsx`, `FunnelTable.tsx`, `AdminScreen.tsx`).

- [ ] Tests: `answers 404 to a non-owner` (and to nobody); the owner gets the list with filters; "done" sets `done_at`; the screenshot streams with `content-type` and `cache-control: private, no-store`; the funnel answers 12 weeks.
- [ ] e2e: the owner (fixture user in `OWNER_USER_IDS` stand-in) sees the table and the funnel; `a non-owner sees not found`.
- [ ] Commit `feat(admin): the owner's feedback list and weekly funnel`.

### Task 8: Funnel events from the app

**Files:** Create `src/server/events/api.ts` (+ test), `src/routes/api/events.ts`, `src/features/events/track.ts` (+ test). Call `track(name)` at: sign-up done, address confirmed, quiz saved, project created, the first room committed, the first item added, a product saved by link, "Choose" in the catalogue, a room budget set, "Apply all", the shopping list opened, the 3D view opened, export, a "Shop" link followed (every partner link: `usePartnerLink`'s anchors), feedback sent, and `returned` once per tab session on any signed-in page.

**Interfaces:**
- Produces: `track(name: EventName): void` (fire-and-forget `POST /api/events` with `x-owner-id`, `keepalive: true`, never throws, nothing for a guest); server `answerEventRequest(request, ctx)` validates the name against `EVENT_NAMES`, origin, owner, its own limiter `EVENTS_LIMITER` (30 per 60 s per account, both envs in `wrangler.jsonc`).
- [ ] Tests: unknown names are 400; a guest is 401 and `track` sends nothing for one; each call site has a unit or e2e check that the request is made once (the e2e fixture records `/api/events` bodies).
- [ ] Commit `feat(events): funnel events`.

### Task 8b: An account's events and messages go with it (the privacy text promises this)

**Files:** Modify `src/server/events/store.ts` (`removeEventsOf(db, ownerId: string): Promise<number>`), `src/server/feedback/store.ts` (`removeFeedbackOf(db, storage, ownerId: string): Promise<number>`: rows and their screenshot files), `src/server/events/api.ts` (`DELETE /api/events`: the signed-in account's own events, origin and `x-owner-id` checked); `src/features/account/closeAccount.ts` (after the taste profile: events, then feedback; a failure stops the rest, as the other steps); `src/server/admin/api.ts` (the owner can remove one account's events on a written objection: `POST /api/admin/events/remove { ownerId }`).

- [ ] Tests: `removeEventsOf` leaves other accounts' rows; `removeFeedbackOf` deletes files before rows and keeps a row whose file could not be deleted; closing an account calls both in order and stops on a failure (`closeAccount.test.ts`); `DELETE /api/events` of another account is 409; the admin remove is 404 for a non-owner.
- [ ] Commit `feat(privacy): an account's events and messages are removed with it`.

### Task 9: Nightly retention

**Files:** Create `src/server/retention.ts` (+ test); modify `src/server.ts` (export `scheduled`), `wrangler.jsonc` (`triggers.crons: ["17 2 * * *"]`, production only).

**Interfaces:**
- Produces: `runRetention(db, storage, now: Date): Promise<{ feedback: number; screenshots: number; events: number }>`.

- [ ] Tests: messages done more than 365 days ago go, open ones stay; screenshots older than 90 days: the file goes, then the key is cleared; `keeps the key when the file could not be deleted`; events older than 13 months go; the run logs its counts.
- [ ] Commit `feat(retention): nightly removal of old feedback, screenshots and events`.

### Task 10: Product pictures through the Worker

**Files:** Create `src/server/productImages/proxy.ts` (+ test), `src/server/productImages/hosts.ts` (the shops' picture hosts, from the catalogue's `image_url` values on the preview branch, as data with a test), `src/routes/api/product-image.ts`; `src/features/catalogue/productImage.ts` (`productImageSrc(url: string | null): string | null`, + test); use it wherever a shop's picture is shown (`ProductPhoto`, the product view's gallery, the shopping list, the item's product block).

**Interfaces:**
- Produces: `answerProductImage(request, ctx: { cache: Cache; fetch: typeof fetch }): Promise<Response>`; `GET /api/product-image?u=<encoded https URL>`.

- [ ] Tests: a host not in the list is 404; `http:` is refused; a cached answer is served without a fetch; a fresh fetch sends no `cf-connecting-ip`, `x-forwarded-for`, cookie or referrer, follows no redirect to another host, refuses a non-image `content-type` or more than 5 MB, and is stored with `cache-control: public, max-age=604800`; the browser URL helper leaves our own paths alone.
- [ ] CPU: deploy to the preview Worker, load `/catalog` twice (cold and cached), and read the requests' CPU time in Workers Logs (`pnpm exec wrangler tail moveinly-preview --format json`, field `cpuTime` where present); write the numbers into the spec's "Speed" note. Target: under 2 ms per picture.
- [ ] Commit `feat(catalogue): product pictures through our Worker`.

### Task 11: Docs and rollout

- [ ] `CLAUDE.md` (the feedback, admin, events, retention, proxy lines; Commands if a script is added), `docs/PLAN.md` status, `.env.example` (`RESEND_API_KEY`, `FEEDBACK_NOTIFY_TO`, `OWNER_USER_IDS`).
- [ ] Rollout, in order, each step only with the owner: every feature the privacy text describes is on `dev` (the picture proxy, the form with metadata stripping and the nightly job, the funnel with removal, the mail); then the legal texts merged; a Neon snapshot; `pnpm db:migrate:production` (0007); Worker secrets `RESEND_API_KEY`, `FEEDBACK_NOTIFY_TO`, `OWNER_USER_IDS` (`wrangler secret put`, by the owner); `CF_BEACON_TOKEN` from the owner's Web Analytics site; merge to `main`, green CI in three browsers, deploy; check on the site: send a message signed in and as a guest, the mail arrives, `/admin/feedback` shows it, the funnel has this week's row, a product picture comes from `/api/product-image`.
