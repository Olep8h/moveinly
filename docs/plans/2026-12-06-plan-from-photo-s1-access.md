# Plan from a photo, S1: access (requests, approval, limit)

Status: the owner answered 2026-12-06 (Q1-Q4: A each); built on `feat/ai-access`, migration 0009 not applied. Parent plan: `docs/plans/2026-12-06-plan-from-photo.md` (S1).
Model choice is settled (`docs/reviews/2026-12-06-plan-recognition-measure.md`): Opus 5.5 high, tiles in one request, about 0.15 USD per attempt.

## What S1 delivers

- A confirmed account asks for access to "Plan from a picture (beta)", with an optional note; it sees its status in the app.
- The owner gets an e-mail, opens `/admin/ai-requests`, approves with a number of attempts (default 5), rejects, adds more, or revokes;
  the page shows the month's spend.
- The tables S2 needs: the grant with `used` and `granted` (so S2 reserves an attempt with one `UPDATE ... WHERE used < granted`),
  and the generations log (model, tokens, cost, status, result reference, timestamps). S1 creates both tables; S2 writes the generations.
- No call to the model in S1. No entry in the project flow yet (S4 adds it); S1's way in is a section on `/account`.

## What exists (recon of `dev`)

- Confirmed only is free: `currentUserId()` is null for an unconfirmed address (`userIdFromCookies` checks `emailVerified`).
- The server never reads the user's e-mail (it is in Neon Auth's session answer, thrown away); the app's database has no copy.
- The owner's pages: the door `src/server/admin/gate.ts` covers any `/admin*` and `/api/admin*`; `forOwner` in `src/server/admin/api.ts`
  is the second lock; `src/features/admin` is one screen (feedback and funnel). A second page is little work; a shared admin header with links is new.
- Mail: `notifyOwner` (Resend, `onboarding@resend.dev`, only to the owner's address) is typed to a feedback row; it splits into a generic
  `sendOwnerMail` and two message builders.
- Migrations: the last is `0008`; S1 adds `0009`. Production driver is `neon-http` (one statement per request, no transactions), so every
  state change must be one statement.
- Closing an account (`closeAccount.ts`) removes each kind of data in turn; S1 adds a step for its rows.

## The owner's answers (2026-12-06)

- Q1: A. The address is stored on the request, read from the server session, removed with the account. The line in the privacy policy (en, cs)
  comes in S5, before anything of the feature is released (S1 is not released alone).
- Q2: A. No new request after a rejection; the owner can still approve from the list; a revoke ends the remaining attempts at once.
- Q3: A. Not counted when the attempt never reached the model; counted once the model started.
- Q4: A. Our cap is 85 USD of generations a month.
- Claude's calls below: no objection.

## Decisions taken (options and recommendation, as asked)

### Q1. The requester's e-mail address

The owner approves people, so the list must say who they are; the server does not know addresses today.
- **A. Store the address on the request (recommended).** The server reads it from the same session answer when the request is made
  (never from the browser). Shown in the list and the mail. Personal data: a line in the privacy policy (en, cs) in the same slice;
  deleted with the account and with the request.
- B. Show only the account id and the note. Nothing new stored, but the owner cannot tell who asks unless they write it in the note.
- C. Look the address up at view time from Neon Auth. No copy kept, but Neon's hosted auth has no admin lookup we can call from the Worker today (not verified); likely not possible.

### Q2. A rejected or revoked person

- **A. No new request after a rejection; the owner can still approve them later from the list (recommended).** The person sees "Not approved for now".
  Revoke ends the remaining attempts at once (an attempt already running finishes); the person sees "Access ended".
- B. A new request is allowed 30 days after a rejection.
- C. A new request any time (the owner may get repeated mails).

### Q3. Which attempts count (the parent plan asks the owner to confirm this in S1)

Every attempt counts, successful or not (owner's rule). Claude's reading, to confirm:
- **A. Not counted when the attempt never reached the model**: our server failed before the call, the model service refused or was unavailable
  before it started, our monthly cap or the kill switch stopped it. Counted once the model started answering, also when the answer is
  unusable or the tab was closed (the result is kept and offered later). **Recommended.**
- B. Everything counts once the request left the browser (simpler, but our own failures cost people attempts).

### Q4. The monthly cap of our own (enforced in S2, shown in S1)

The Console limit is 100 USD a month including our tests; one regression run of the 11 plans costs about 1.7 USD.
- **A. Our cap 85 USD of generations a month; above it "temporarily unavailable", nothing counted (recommended).** Leaves 15 USD for
  regression runs and the owner's tests outside the app. The page shows "spent this month / 85 USD" and the attempts left in all grants.
- B. 95 USD: more for people, less room for tests.
- C. No cap of ours; the Console limit stops everything (people would see errors, and so would our tests).

The owner's own test accounts (`FUNNEL_EXCLUDED_IDS`) count in the spend: it is real money (my call, not a question unless the owner disagrees).

## Claude's calls (tell me if any is wrong)

- Tables (my call over a separate requests table plus a grants table: one row per account carries the whole story, and "add more" is
  one statement): `ai_access` (one row per account: `owner_id` primary key, `email`, `note`, `status` requested/approved/rejected/revoked,
  `granted`, `used`, `requested_at`, `decided_at`) and `ai_generations` (`id` uuid, `owner_id`, `status`, `model`, `input_tokens`,
  `output_tokens`, `cost_micro_usd`, `result_key`, `error`, `started_at`, `finished_at`). The month's spend is a sum over `ai_generations`.
- `/account` gets a section "Plan from a picture (beta)": request (with an optional note, at most 500 characters), then the status:
  waiting, "N of M attempts left", not approved, access ended. S4 adds the entry in the project flow.
- `/admin/ai-requests`: a list newest first with filters (waiting, approved, all), each row: address, note, date, status, used / granted,
  actions approve (number, default 5), reject, add (number), revoke; the month's spend on top. A small admin header links the two admin pages.
- Mail to the owner on a new request (address, note, link to the page), through the shared `sendOwnerMail`, to `FEEDBACK_NOTIFY_TO`,
  run in `waitUntil` like the feedback mail: a failed mail never fails the request.
- Endpoints: `GET/POST/DELETE /api/ai-access` (own status, request, remove mine), `GET /api/admin/ai-requests`,
  `POST /api/admin/ai-requests/<owner id>/<approve|reject|add|revoke>`; the usual order of checks (origin, signed in, `x-owner-id`, database).
  No new rate limiter: a request is one row per account, asking twice changes nothing.
- No new funnel events in S1 (each widens the owner's funnel table); S2 may add one for a finished generation.
- Closing an account and `DELETE /api/ai-access` remove the account's request (S2 adds its stored pictures and answers). Changed in S2 (review, 2026-12-07): the generations are not deleted but kept as anonymous spend (`owner_id` `removed`, no object name, no error), so the month's spend, and with it the cap, does not drop when an account goes.
- Privacy policy en and cs: the request with the address and the note, kept until the account is closed; written in S5 together with the AI provider (owner, 2026-12-06).
- The person is not e-mailed when approved (Resend can mail only the owner until we have our own domain); they see it on `/account`.

## Left for S5

- The privacy policy's lines (en, cs) and the account's data download (`accountExport`): the request with its address and note.

## Rollout

Migration `0009` (two new tables, nothing changed in existing ones): a Neon snapshot, green CI, the owner's "yes", then `pnpm db:migrate:production`;
the preview branch `preview-d1` the same way, with the owner's "yes". Code that reads the tables reaches `main` only after the migration.
Branch `feat/ai-access` from `dev`; tests first for the stores and endpoints (PGlite), e2e for the account section and the admin page
(the fixture answers `/api/ai-access` and `/api/admin/ai-requests`), axe on both.
