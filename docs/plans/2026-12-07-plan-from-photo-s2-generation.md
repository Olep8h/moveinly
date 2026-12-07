# Plan from a photo, S2: the generation backend

Parent: `docs/plans/2026-12-06-plan-from-photo.md`. Builds on S1 (`ai_access`, `ai_generations`, migration 0009, applied 2026-12-07) and S3 (`src/domain/draft`).
Written at night by the executor; the owner asked for decisions by the recommendation, recorded in `docs/PLAN.md` as the executor's (2026-12-07).

## What it does

A signed-in, confirmed account with attempts left sends the prepared tiles of one plan (the whole sheet and four enlarged quarters, cut in the browser, S4).
The server reserves one attempt, asks Opus for a draft with a stream and structured output, keeps the answer on the server for 30 days, and the browser follows the
progress and fetches the result by the generation's id. A closed tab loses nothing: the answer is offered when the person comes back.

## Decisions (executor, 2026-12-07)

1. **Where the call runs: a Durable Object per generation (`PlanDraftRun`, SQLite-backed, available on the free plan).** A Worker request lives only while the tab is connected,
   and `waitUntil` gives 30 s after a disconnect (Cloudflare limits page, checked 2026-12-07); an answer takes 27-40 s, up to 90 s. A Durable Object stays alive while its
   outgoing `fetch` is in flight, with no client connected (changelog 2026-10-01). Options weighed: (a) stream through the Worker and keep reading in `waitUntil` (a tab closed
   early loses the answer; the attempt would be given back), (b) the Messages Batches API (minutes to hours, no progress), (c) the Durable Object (chosen). No new dependency;
   `wrangler.jsonc` gets the binding and a `new_sqlite_classes` migration (a Cloudflare class migration, not a database one), for both environments.
2. **The tiles travel inline, as base64 made by the browser; no copy of them is stored by us.** The parent plan preferred our storage plus signed URLs, but the preview has no
   storage (owner, 2026-12-02: production's bucket is never given to it), so the owner could not try the path there, and query-signed GETs of Neon's storage are not verified.
   The Worker and the object only pass the strings on (no decoding: CPU). Limits: 5 tiles, each at most 4 MB of base64, 12 MB in all (lowered in review, see "As built"); only `image/jpeg`, `image/png`, `image/webp`
   (checked by the first bytes of each tile after decoding its first 16 characters). Signed URLs stay an option for later; the privacy text then says the picture is not kept by us.
3. **The answer is kept in the object's own storage, not in Postgres** (no new migration tonight): `ai_generations.result_key` holds the object's name (the generation id).
   The object sets an alarm 30 days after the answer and removes everything it holds then; closing an account asks each of its objects to forget at once.
   The `ai_generations` row (status, model, tokens, cost, times) stays as the record of spend; its rows go with the account (`removeAiAccessOf`, S1).
4. **What counts (S1 rule: counts once the model has started).** Counted: the API answered 200 and the stream began, whatever comes after (a full draft, "not a plan",
   a refusal, `max_tokens`, an answer that fails the schema, a stream that breaks). Given back (`used - 1`, status `refunded`): the API refused before starting (429, 529, 5xx,
   a 400 about usage or spend limits, a network error), our own failure before the call, a run that never finished (status `running` for over 10 minutes, swept when the
   account next asks and by the nightly retention: status `lost`, given back). Refused with nothing reserved: the switch off, our monthly cap reached (`aiSpendThisMonth`
   at or over `AI_MONTHLY_CAP_MICRO_USD` less the worst case of one call), no access, no attempts left.
   Every answer from the API, counted or not, records its usage and cost on the row, so the cap sees real spend.
5. **The person's words for each failure** (S4 shows them, en and cs): `unavailable` ("temporarily unavailable, nothing was counted": switch off, cap, Console limit, API
   overloaded or down), `no-access`, `no-attempts`, `failed` (counted, "try again (N left)"), `not-a-plan` (counted).
6. **The switch is a Worker variable `PLAN_DRAFTS`**: `on` in `env.preview.vars`, absent in production (off). Changing it is a config change and a deploy, no code.
   The key is the Worker secret `ANTHROPIC_API_KEY` (preview: put from the measure key's file without printing, `scripts/preview/put-secrets.sh` gains the key; production: none until the owner says).
7. **The call** (plain `fetch` and Zod, no SDK in the Worker, as the parent plan says): `POST https://api.anthropic.com/v1/messages`, `anthropic-version: 2023-06-01`,
   `model: claude-opus-5-5`, `max_tokens: 16000`, `thinking: {type: 'adaptive'}`, `output_config: {effort: 'high', format: {type: 'json_schema', schema}}`, `stream: true`.
   `schema` is the JSON schema the SDK's `zodOutputFormat(draftSchema)` produces, committed as `src/server/planDrafts/draftJsonSchema.json`; a unit test (the SDK is a dev
   dependency) fails when the two differ. The prompt moves from `scripts/measure/plans/prompts.ts` to `src/server/planDrafts/prompt.ts` (prompt A with the tiles note); the measure
   scripts import it from there, so the regression set always runs the product's prompt.
8. **Prompt change at the same time** (owner, 2026-12-07): a warning code `scale-doubt` ("check the scale": the sheet's numbers disagree with each other or with the areas) is added to
   `DRAFT_WARNING_CODES`, with its text in S4; then the regression run on the 11 plans (about 2 USD; bar: cover 95%, openings 90%, all valid).
9. **Progress from the stream**: the object counts rooms and openings in the partial JSON text as it comes (`progressOf(text)`: a tolerant scan, no parse of partial JSON),
   and the phase (`waiting` before the first byte, `thinking` while thinking deltas come, `writing` while text comes). The browser asks every 1.5 s.

## The browser's interface (S4 builds on it; e2e answers it with recorded answers)

- `POST /api/plan-drafts` (own origin, `x-owner-id`, JSON `{ tiles: [{ role: 'whole' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right', mediaType, data, x, y, width, height }], width, height }`;
  `x..height` place each tile on the whole sheet in its pixels; `width`/`height` are the whole sheet's) → `202 { id, attemptsLeft }`, or `{ status }` with 400 `invalid`, 401 `signed-out`,
  409 `other-user`, 403 `no-access`, 403 `no-attempts`, 413 `too-large`, 503 `unavailable`.
- `GET /api/plan-drafts/<id>` → `{ state: 'running', phase, rooms, openings, startedAt }` | `{ state: 'done', draft, attemptsLeft }` | `{ state: 'failed', reason: 'unavailable' | 'failed', counted, attemptsLeft }`
  (`draft` is the model's answer, parsed by `draftSchema` in the browser again; `not-a-plan` is a done draft of that kind). 404 for another account's id or one past 30 days.
- `GET /api/plan-drafts` → `{ enabled, drafts: [{ id, state, startedAt }] }`: `enabled` is the switch (`PLAN_DRAFTS` is `on`) and a key (S4 hides the whole entry when it is false: production with the switch off shows nothing; nothing is read then and `drafts` is empty); `drafts` are the account's generations of the last 30 days, newest first, so a person who closed the tab is offered the answer. 401 signed out, 409 `other-user` (coordinator, 2026-12-07).
- Closing the account: `DELETE /api/ai-access` (S1) also asks each generation's object to forget.

## Tests

- Pure: `progressOf`, the error map (`outcomeOf(status, body)`), the request checks, the stream reader (`readMessageStream` over recorded SSE: a full answer, a refusal, `max_tokens`,
  a break), the cost from usage (`costOf`, Opus 5.5 prices).
- The route and the object's logic with PGlite and a stand-in `fetch` that plays recorded streams (synthetic plans in the repo; no real plan or answer is committed).
- One live run locally with the measure key (a plan of the owner's dataset outside the repo), within 3 USD for the night together with the regression run; the key is never printed.

## As built (2026-12-07), where it differs from the above

- The tiles are exactly five, one of each role (the tiles note names pictures 2 to 5). Picture 1 must be the sheet itself: at 0, 0, and its own pixels equal to `width` × `height`
  (every coordinate is in them). Each tile's type and size are read from its first bytes: up to 48 KB are decoded (a JPEG's frame header can sit after its tables), not 16 characters;
  the size gives "shown N times larger" in the caption, as the measurement wrote it.
- The Worker does not read the body (JSON.parse of up to 12 MB is far over the free plan's 10 ms of CPU): it checks the session, the switch, the access, the cap and the stated
  length, then streams the body to the generation's object, which parses and checks the tiles and only then takes the attempt (one statement: the reservation and the row).
  A request that fails the checks takes nothing.
- An `error` event before `message_start` (the API refused inside the stream before the model started) is given back like a refusal before the stream; after `message_start`
  everything counts. A stream that breaks before the final `message_delta` has no output count: the row gets the input tokens and the cost of every output token the call
  could write (16 000), so the cap never sees less than was paid.
- No server-side `fallbacks` (the API skill's default for Opus 5.5): the measured variant did not use them and a fallback model would bill at other prices.
- Closing the account: `DELETE /api/ai-access` asks every object of the account to forget before the rows go; one that cannot be told answers 503 and removes nothing.
- Review of 2026-12-07 (coordinator): the tiles are at most 4 MB of base64 each and 12 MB in all (not 5 and 20: an object holds a few copies while it reads and sends);
  the object decodes the body as it comes and drops it once parsed, and the call lets go of the tiles once the request is built. The month's spend counts a row with no cost
  yet (running, or lost) as the worst case of one call (0.428 USD), a lost row is given that cost, and the reservation itself refuses (`over-cap`, 503 `unavailable`) when the
  spend plus one worst case would pass the cap; two accounts starting in the same instant can still each pass it by one call. Closing an account keeps its generations as
  anonymous spend (`owner_id` `removed`, no object name, no error) instead of deleting them, so the month's sum never drops. A start is limited to 6 a minute per account
  (`PLAN_DRAFTS_LIMITER`, 429 `slow-down`).
- Not fixed (review finding 4): an account closed while a start is between the Worker and its object can leave that object's answer behind; its 30-day alarm removes it.
- The object keeps progress in memory only; a watchdog alarm 11 minutes after the start marks a run that never finished as lost (the database's sweep gives the attempt back).

## Not in S2

The browser's tiling, the flow and its texts (S4), the privacy lines (S5), storage and signed URLs (later, if wanted), production's key and switch (the owner's yes).
