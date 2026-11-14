# Phase 2: projects in the cloud

Date: 2026-11-14. Status: written by the implementer under the owner's standing instruction to proceed; the choices marked "chosen" await the owner's confirmation.
Owner's decisions this builds on (see `docs/PLAN.md`, 2026-11-14): Cloudflare Workers on the free plan, Neon in Frankfurt, sign-in through Neon's built-in auth, work without an account stays as it is,
local projects move into the account at first sign-in, the browser database stays as a cache, a second device never overwrites silently, at most 50 projects per account.

## Intent

A signed-in user sees the same projects on every device. Someone who is not signed in loses nothing: the editor keeps working from the browser database exactly as in Phase 1.

## Goals, non-goals, anti-goals

- Goals: one server copy per project; no silent loss when two devices edit; the editor stays ignorant of where projects live (`ProjectRepository`).
- Non-goals: merging two people's edits, sharing, history of versions, quotas by plan.
- Anti-goals: a save that can fail without the user noticing; a server that trusts the browser's plan document.

## Data

One table for now (plan images get theirs with the R2 step).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid, primary key | Made in the browser: a local project keeps its id when it moves to the account |
| `owner_id` | text | The id the auth service gives the user |
| `name` | text | Cleaned like in the browser (trimmed, 80 characters) |
| `plan` | jsonb | Always the output of `parsePlan`: the server never stores what it could not read |
| `schema_version` | integer | Copied from the plan, for migrations and support |
| `revision` | integer | Starts at 1, goes up by one with every accepted write |
| `created_at`, `updated_at` | timestamptz | |
| `deleted_at` | timestamptz, null | Deleting hides; a later sweep removes for good |

## The rule for two devices

A write names the revision it was made from. The server accepts it only when that is still the current revision, as one `UPDATE ... WHERE revision = $base`.
Otherwise it answers "conflict" with the current revision and nothing is written. The browser then offers: take the server's version, or keep mine as a copy.

Approaches considered:

1. Revision check, whole document per write (chosen). Simple, one statement, works over Neon's HTTP driver with no transaction.
2. Last write wins. Rejected by the owner: silent loss.
3. Operation log or CRDT. Rejected: a rewrite of how the editor stores plans, for a case (one person, two devices at once) that a clear message handles.

## Server shape

- `src/db/schema.ts`: the Drizzle table. Migrations are generated into `drizzle/` and applied with `pnpm db:migrate`.
- `src/server/projects/store.ts`: plain functions over a Drizzle database and an owner id (`listProjects`, `getProject`, `putProject`, `renameProject`, `removeProject`). No HTTP, no auth: tested against an in-memory Postgres (PGlite).
  Every function filters by owner; a project of another user is indistinguishable from one that does not exist.
- Server functions (next step) wrap the store: they find out who is asking, and nothing else.
- Limits enforced by the store: 50 live projects per owner, a plan document of at most 2 MB as JSON.

Why PGlite for tests: the store's correctness is SQL (the revision check, the owner filter). A fake would test the fake. Alternative: a Neon branch per CI run; it needs secrets and the network for every test run.

## Browser shape (next steps)

- Signed out: `DexieProjectRepository`, unchanged.
- Signed in: a repository that writes to the browser database first and sends to the server in the background, remembering for each project the last revision the server confirmed.
  The project list is shown from the browser database at once and refreshed from the server.
- First sign-in: every local project is put to the server with its own id; what the server refuses (the limit) stays local and is listed.

## Left to the implementation

- How the session is read on the server (depends on Neon's auth, to be tried once the owner has made the Neon project).
- The wording and placement of the conflict message.
- Plan images in R2: their own short design when that step starts.

## After the independent review (2026-11-14)

The first version was reviewed before anything used it; four ways of losing work were found and closed. The rules that came out of it:

- **A browser belongs to one account at a time.** Every sync state records its account. With states of another account present, nothing is sent or fetched until the user has said what happens to the projects here (`detach`).
- **Deletions are told, never inferred.** The server lists deleted projects as deleted; a project missing from a list is left alone.
- **Deleting is checked like writing.** The server deletes only at the revision the caller had; a project changed elsewhere since then stays and comes back to the device that deleted it.
- **A project open in an editor is not replaced underneath it.** The editor's next save then meets the newer revision and becomes a conflict.
- **The local write is compare-and-write.** `replaceIfUnchanged` checks and writes in one IndexedDB transaction, so a save landing while the server is being asked is never overwritten.
- **One piece of sync at a time**, per page (a queue) and across tabs (a lock passed in by the caller).
- **A lost answer is not a conflict:** content is compared in a canonical form before a conflict is declared.
- **The list carries no plans.** Summaries only; a plan is fetched when its revision differs.
- **Plan images stay in the browser they were added in** until the R2 step: the image reference is not sent, and is kept when the server's version is taken.
- The limit of 50 projects is a soft ceiling: two simultaneous creates can both pass it. Accepted.

Still open, for the step that wires this to the interface: what the user is asked when another account signs in on the same browser; renames on two devices are a full conflict.

## After the review of sign-in and the interface (2026-11-14)

- **A request names its account.** The browser's idea of who is signed in can be a minute old; the server's is per request. Every request carries the account it is for, and the server does nothing when that is not who is signed in.
- **Leaving an account gives projects new ids.** An id belongs to one account for good, so `detach` turns each project that was in an account into a copy of its own.
- **"Open" means open in any tab.** The editor's Web Lock on its project is what a sync in another tab checks.
- **A deletion made while signed out is noted** and told to the account at the next sync.
- **The editor pulls before it opens a project** (with a short time limit), and says so when a save could not go into the account.
- **The conflict dialog says which conflict it is:** changed on two devices, or deleted on another.
- A plan may be at most 500 KB: larger ones would not fit the 10 ms of CPU a request has on the free plan.

Not done yet, known: the same "no connection" text covers a session that ran out; a sign-out leaves the account's projects in the browser without saying so; attempts are limited only by the auth service itself (Turnstile is the next step); an unconfirmed sign-up followed by a Google sign-in with the same address has to be checked against the live service.

## Plan images (added 2026-11-15)

- Storage: Neon object storage (S3 protocol), one private bucket `plan-images`; key `<owner id>/<image id>`. The browser never talks to it: `GET`/`PUT /api/images/<id>` on the app's server, which signs the request.
- An image is immutable: a replaced plan image is a new id. So there is nothing to merge and a `PUT` of an id the account has changes nothing.
- The plan now travels with its `underlay` (it used to be stripped). Order: the image is sent before the plan that points at it; a server version is taken in only after its image is in the browser. Offline for the image means "not yet", never a plan without its image.
- An image the server does not have (lost, or never sent) does not block the plan: the editor already drops a reference to a missing image.
- A project that was in step before this change and has a local image counts as "something to send" until the image is in the account (`uploadedBy` on the image record).
- Server checks: signed in, the account named in `x-owner-id` is the one signed in, the write comes from the app's origin, the id is a UUID, the type is PNG/JPEG/WebP by its first bytes, at most 25 MB, at most 60 images per account.
- Closing an account removes its images (`purge`, one delete request for all of them), and only after everything of the account has come down to the browser.
- An image the server refuses (not an image by its bytes, the account full) does not hold the plan back: the plan is sent, the image is offered once (`refusedBy`).
- A full account (60 images) is first cleared of images none of its live projects point at and that are older than an hour; only then is a new image refused.
- A local plan image that was never sent survives a newer server version without one: it is kept and sent, no conflict.
- Requests carry a protocol version (`SYNC_PROTOCOL`, now 2): a tab still running a version that sent plans without their image reference is refused until reloaded.
- Review of 2026-11-15, left as it is: a missing image (the server lost it) makes the editor drop the reference, and that travels to other devices; codes for confirming an address and resetting a password rely on the auth service's own attempt limit.

