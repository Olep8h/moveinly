# Taste quiz

Date: 2026-11-24. Block A of `docs/plans/2026-11-24-phase-3b-roadmap.md`.
Owner's decisions: `docs/PLAN.md`, rows of 2026-11-22 (direction), 2026-11-23 (the quiz itself) and 2026-11-24 (the roadmap).
Calls made by the implementer are marked *(implementer)*; each can be changed at the owner's review.

## Why

The product's direction after Phase 3 is choosing furniture for the user: by taste and by the place on the plan, earning from partner commissions.
The quiz is the first half of "by taste": it turns a few picks between photos into a profile that later ranks products from partner feeds (block B).
Until the catalogue exists, the profile is shown to the user and kept; nothing is matched against it yet.

The tags of a photo (style, second style, palette, materials) are the same tags products from feeds will get.
A profile in any other terms would have nothing to be compared with.

## Goals

- A signed-in user takes the quiz in about two minutes: 8 rounds, 4 photos each, 1 or 2 picks per round.
- The result is a profile: leading styles with their scores, the palettes and materials the user leans to.
- The profile is stored in the account, can be retaken (the new one replaces the old), is part of the account export and is removed with the account.
- English and Czech, keyboard and screen reader, Chromium, Firefox and WebKit.

## Non-goals

- Matching the profile with products (block B), or using it in the editor.
- A quiz without an account (decision of 2026-11-14: style matching is for accounts only). Someone signed out sees what the quiz is and is sent to sign in.
- Several profiles per account, or a profile per project or per room.
- Editing the profile by hand, or a quiz in the 3D view or on mobile-specific screens beyond what the layout gives anyway.
- Fetching photos from Unsplash or Pexels at run time (decision of 2026-11-23: kept by us, no API).

## Anti-goals

- A result that changes the user's saved profile when they only looked at the quiz again: the profile changes only when a full quiz is submitted.
- A score that favours a style because it happened to be shown more often (styles appear 3 to 5 times): every score is normalised by how often it was shown.
- Any request to the photo services from the user's browser (privacy, GDPR): photos are served from our own origin.

## Constraints

- Cloudflare Workers free plan: 10 ms of CPU per request. Photos must not pass through the Worker. Scoring is a few dozen additions and may run in the Worker.
- Every request about an account names the account it is for (`ownerId`) and is answered by `currentUserId()`; the same rules as `src/server/projects/api.ts`.
- `src/domain` stays pure TS. Answers from the browser are validated with Zod at the boundary.
- One component per file, logic in `use*.ts` hooks, files under ~250 lines (owner's rule of 2026-11-15).
- No new runtime dependency is needed. Image work is a one-off on the implementer's machine (`sips` to resize, `cwebp` to encode), not a dependency of the app.

## Approaches considered

**Where the photos live.**

1. *Static files of the app* (`public/quiz/`, served by Cloudflare as assets, not by the Worker). Free, fast, cached at the edge, versioned with the code. **Chosen** *(implementer, accepted with the roadmap)*.
2. Neon object storage, as plan images are. Private by design and served through the Worker: every photo would cost Worker CPU and requests for something identical for everyone.
3. Hotlinking Unsplash or Pexels. Ruled out by the owner (no API, kept by us) and by privacy.

**Where the profile lives.**

1. *A table in Postgres, one row per account* (`taste_profiles`). The quiz is for signed-in users only, and block B ranks products on the server. **Chosen**.
2. In the browser (IndexedDB) and synced like projects. Needed only for signed-out use, which is ruled out; doubles the sync work.

**Who computes the profile.**

1. *The server, from the answers.* The browser sends which photos were picked; the server validates them against the quiz data and computes the profile with the same domain function the browser uses for the result screen. A profile cannot be forged and can be recomputed if the formula changes. **Chosen** *(implementer)*.
2. The browser computes and sends the profile. Simpler, but the server would store whatever it is sent.

## The quiz data

- 8 styles, stable ids: `scandinavian`, `japandi`, `minimal`, `mid-century`, `industrial`, `boho`, `classic`, `rustic`. Display names in both locales (style names stay as they are in Czech where that is the usual word: "Skandinávský", "Japandi", "Minimalistický", "Mid-century", "Industriální", "Boho", "Klasický", "Rustikální").
- Palettes: `light`, `neutral`, `warm`, `dark`, `colourful`. Materials: `light-wood`, `dark-wood`, `wood`, `fabric`, `leather`, `metal`, `rattan`, `brick`, `stone`, `plaster`
  (the values used in the selection sheet, made into ids; "wood" stays separate from light and dark wood because the sheet uses it where the tone is mixed).
- Rounds, in this fixed order: `L1`-`L6` (living rooms), `B` (bedroom), `K` (kitchen and dining). Each has 4 photos of different primary styles.
- 32 photos: the rows of the selection sheet (https://claude.ai/artifact/NnAbj7aUVKzBf9NxVjpy4f) with a round in column G other than "spare".
  Each photo: id (`<style>-<service>-<source id>`, e.g. `scandinavian-pexels-9565782`), round, style, optional second style, palette, materials,
  source page URL, service (`pexels` or `unsplash`). A short alt text per photo in both locales (what is in the picture, from the sheet's description) for screen readers.
- The data is a plain TS module in the domain (`src/domain/taste/quiz.ts`), with a `QUIZ_VERSION = 1`. Changing photos or rounds raises the version.
- Spares stay in the sheet only; they are not shipped.

## Photos as files

- `public/quiz/<photo id>-640.webp` and `-1280.webp` (long side in pixels), WebP quality around 75; expected 60-200 KB each, under 8 MB in total.
- Downloaded once from the source pages by the implementer (the original file of the photo, not a screenshot), resized with `sips`, encoded with `cwebp`.
  The script that did it is kept in `scripts/quiz-photos.sh` so it can be repeated; the originals are not committed.
- `public/quiz/SOURCES.md` lists every file with its source page and licence (Pexels License or Unsplash License), for the licence check before launch.
- The grid uses `srcset` with both sizes; photos of a round are cropped to the same aspect ratio by CSS (`object-fit: cover`, 4:3), not in the files, so the full picture remains available.
- A test checks that every photo of the quiz data has both files.

## Scoring

One rule for every tag: **picked / shown**, where a photo counts fully for its primary style and half for its second style *(implementer, accepted with the roadmap)*.

For each style `s`:

- `shown(s)` = number of quiz photos with primary style `s` + 0.5 × number with second style `s`
- `picked(s)` = the same, counted over the picked photos only
- `score(s)` = `picked(s) / shown(s)`, a number from 0 to 1

Palettes and materials use the same rule with weight 1 (a photo has one palette and one or more materials).
A material shown fewer than 2 times is not reported (too little to say anything).

The profile stores all scores; leading styles are worked out when shown: styles sorted by score (ties: the order of the style list),
the first two always, the third when its score is at least half of the first. The result screen shows the leading styles, the two highest palettes and the three highest materials.

The function: `scoreQuiz(answers): TasteProfile` in `src/domain/taste/score.ts`, and `checkAnswers(answers)`, which refuses answers that are not exactly the 8 rounds
of the current quiz version with 1 or 2 distinct photos of that round each.

Answers: `{ quizVersion: 1, picks: Record<roundId, photoId[]> }`.
Profile: `{ quizVersion, styles: Record<styleId, number>, palettes: Record<paletteId, number>, materials: Record<materialId, number> }`.

## Storage and server

- Table `taste_profiles`: `owner_id text primary key`, `quiz_version integer`, `answers jsonb`, `profile jsonb`, `created_at`, `updated_at` (timestamps with time zone, like `projects`). Drizzle migration in `drizzle/`.
- Store functions in `src/server/taste/store.ts`, tested on PGlite: get, save (insert or replace), remove.
- `src/server/taste/api.ts` behind the server route `/api/taste` (`GET` the profile, `PUT` answers, `DELETE`), JSON in and out, the same rules as `/api/images`:
  the browser names the account in `x-owner-id`; answers `signed-out` (401), `other-user` (409), `unavailable` (503), and `forbidden` (403) to a write from another origin.
  `PUT` runs `checkAnswers`, computes the profile with `scoreQuiz` and stores both; the response carries the stored profile.
  A plain route rather than a server function *(implementer, after reading the code)*: browser tests can answer it with `page.route`, as they do for `/api/images`.
- The browser talks to it through `src/features/taste/remote.ts`.
- Account export: the file gains `tasteProfile` (answers and profile, or null). Closing the account removes the profile before the account itself, in the same step as the projects' purge; a failure stops the closing, as it does now.

## Screens

Route `/style` (and `/cs/style`), rendered inside `ClientOnly` like the other screens that depend on the session. Not prerendered.

1. **Signed out.** One sentence on what the quiz gives, a sketch of the grid, "Sign in to take the quiz" leading to `/account?next=/style`.
   `/account` learns `next`: after a sign-in, sign-up with confirmation, or Google return, it goes to `next` when that is a path of this app (starts with a single `/`), else stays.
2. **Intro** (signed in, no profile yet). What happens (8 rounds, pick 1-2, about two minutes), "Start".
3. **Round.** "Round 3 of 8", the room type, a 2×2 grid (one column on narrow screens), the hint "Pick one or two that you like".
   Each photo is a toggle (`role="checkbox"` semantics through a real checkbox, label = alt text), Space or click picks; a third pick is refused with the hint shown (not by replacing the first).
   "Next" is enabled with 1 or 2 picks; "Back" returns to the previous round with its picks kept. The order of the 4 photos is shuffled once per quiz attempt *(implementer)*.
   Picks live in component state until the last round; leaving the page loses them (two minutes of work, and a half-taken quiz is not a profile).
4. **Result.** Leading styles as horizontal bars with their score as a percentage and a small strip of the picked photos of that style; the two palettes and three materials as plain words;
   "Retake" (goes to the intro; the saved profile is replaced only on the next full submission); "Go to my projects". A line says that the profile will be used to suggest furniture.
   Saving happens when the last round's "Next" is pressed; while saving the button is busy; on failure the result is still shown with "Not saved, try again".
5. **Has a profile** (signed in, profile stored): the result screen of the stored profile, with "Retake".

Sketch of a round:

```
Round 3 of 8 · Living room
Pick one or two that you like
┌───────────┐ ┌───────────┐
│  photo    │ │  photo  ✓ │
└───────────┘ └───────────┘
┌───────────┐ ┌───────────┐
│  photo    │ │  photo    │
└───────────┘ └───────────┘
[Back]                 [Next]
```

Entry points: a block on `/account` (signed in: "Your style" with the leading styles or "Take the style quiz"), a link on `/projects`, one line on the home page (prerendered: the same for everyone, links to `/style`).

Visual system: `docs/DESIGN.md`. Photos get a 1px border and the accent ring when picked; no motion beyond a short fade between rounds, and none with `prefers-reduced-motion`.

## Code layout

- `src/domain/taste/`: `styles.ts` (ids and lists), `quiz.ts` (rounds and photos), `score.ts` (`checkAnswers`, `scoreQuiz`, `leadingStyles`), tests beside them. Exported through `#/domain`.
- `src/db/schema.ts`: the table. `src/server/taste/`: `store.ts`, `api.ts`, tests.
- `src/routes/api/taste.ts`: the server route. `src/features/taste/`: `remote.ts`, `quizRun.ts` (the state of one attempt, pure), hooks (`useTasteProfile`, `useQuizRun`), `components/` (`StyleScreen` composes; `QuizSignedOut`, `QuizIntro`, `QuizRound`, `QuizPhoto`, `QuizResult`, `StyleBars`, one per file).
- `src/routes/style.tsx`. Messages in `messages/en.json` and `messages/cs.json` (photo alt texts in the domain data, both languages, since they belong to the photos).

## Tests

- Unit: scoring (normalisation, second style at half weight, materials shown once are not reported, ties), `checkAnswers` (wrong version, missing round, three picks, a photo of another round, repeats),
  the quiz data (each round has 4 distinct primary styles of one room type, each style shown 3-5 times, ids unique, files exist), store and API (PGlite: save, replace, get, remove; signed out, other user, invalid answers).
- e2e (with `e2e/fixtures.ts`, which answers `/api/auth/**`; `/api/taste` is answered in the browser with `page.route`: the server cannot see the stand-in session, so it would answer `signed-out`): signed out sees the sign-in link;
  a signed-in user goes through 8 rounds, cannot pick a third photo, goes back and keeps picks, sees the result; a stored profile is shown on return; keyboard only run of one round.

## Settled after the builder check *(implementer)*

- `get` returns the stored answers with the profile: the result screen of a stored profile needs the picked photos for its strips.
- When the profile cannot be loaded (`unavailable`, network), the screen says so and offers "Try again"; `other-user` reloads the session, as the projects page does.
- Closing an account removes the profile first, then purges the projects, then deletes the account; any failure stops there.
- `next` survives the Google round trip: `signInWithGoogle` already takes the address to come back to, which becomes `/account?next=…`.
- A later quiz version keeps the data and photos of the earlier ones in the code while profiles of that version exist, so they can still be shown and recomputed.

## Left to the builder

- Exact copy of texts (both locales), the room type names per round, the alt texts.
- Layout details within `docs/DESIGN.md`.
