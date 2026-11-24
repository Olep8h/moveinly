# Taste Quiz Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in user takes an 8-round photo quiz on `/style` and gets a taste profile (styles, palettes, materials) stored in their account.

**Architecture:** Quiz data, answer checking and scoring are pure TS in `src/domain/taste`. The profile is one Postgres row per account (`taste_profiles`), written and read through the server route `/api/taste`, which recomputes the profile from the answers. Photos are static WebP files in `public/quiz/`. The screens live in `src/features/taste`.

**Tech Stack:** TanStack Start 1.x (file routes, server route handlers), React, TanStack Query, Drizzle + Neon (PGlite in tests), Zod, Paraglide (`en`, `cs`), Tailwind v4 + shadcn/ui, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-24-taste-quiz-design.md`

## Global Constraints

- Every task branches from `dev` as `feat/taste-<topic>`, merges into `dev`; `dev` goes into `main` at the end (owner's git flow). Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `src/domain` stays pure TS (ESLint enforces it). Code outside imports from `#/domain`.
- One component per file; state, effects and requests in `use*.ts` hooks; files under ~250 lines; no two files in a folder differing only by case.
- Every new message key exists in `messages/en.json` and `messages/cs.json` (a unit test checks it). Chat copy is not UI copy: UI copy in English and Czech.
- No new runtime dependency. `sips` and `cwebp` are used once on the implementer's machine.
- Before every merge: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`; for tasks touching UI also `pnpm test:e2e --project=chromium`.
- Accessibility and keyboard support are part of done for every screen.

## Review Focus

1. A pasted or tampered `PUT /api/taste` body (unknown photo, photo of another round, three picks, a duplicate pick, old quiz version, huge body) must be refused with 400/413 and change nothing. Pinned in Task 4.
2. `next` on `/account` must never send the user off the app (`//evil.com`, `https://…`, `/\evil`, `javascript:`). Pinned in Task 6.
3. Someone else signs in in another tab while the quiz is open: the save must answer `other-user` and not write under the new account. Pinned in Task 4 (API) and Task 7 (screen shows the reload message).
4. Saving fails (network, 503): the result is still shown, with "Not saved, try again", and retrying sends the same answers. Pinned in Task 7.
5. Closing the account while the profile cannot be removed must stop before the projects are purged. Pinned in Task 6.

---

### Task 1: Quiz photos as static files

**Files:**
- Create: `scripts/quiz-photos.sh`, `public/quiz/*.webp` (64 files), `public/quiz/SOURCES.md`

**Interfaces:**
- Produces: files `public/quiz/<photo id>-640.webp` and `public/quiz/<photo id>-1280.webp` for every id in the table below, served at `/quiz/<photo id>-<size>.webp`.

The 32 photos (from the selection sheet; `2nd` is the second style; materials as ids):

| id | round | style | 2nd | palette | materials |
|---|---|---|---|---|---|
| scandinavian-pexels-9565782 | L1 | scandinavian | | light | light-wood, fabric |
| japandi-pexels-29383010 | L1 | japandi | | dark | fabric, plaster |
| industrial-pexels-29252614 | L1 | industrial | boho | neutral | brick, metal |
| classic-pexels-5806989 | L1 | classic | | neutral | stone, fabric |
| minimal-pexels-6615908 | L2 | minimal | | neutral | fabric |
| mid-century-pexels-18657168 | L2 | mid-century | | warm | dark-wood, fabric |
| boho-pexels-16766985 | L2 | boho | | warm | rattan, wood, fabric |
| rustic-pexels-9899840 | L2 | rustic | | warm | dark-wood |
| scandinavian-pexels-10767386 | L3 | scandinavian | | neutral | light-wood, fabric |
| minimal-pexels-20285350 | L3 | minimal | | neutral | fabric |
| industrial-pexels-29252608 | L3 | industrial | | neutral | brick, metal |
| boho-pexels-17423665 | L3 | boho | | warm | fabric |
| japandi-pexels-29383009 | L4 | japandi | | neutral | fabric |
| mid-century-pexels-16332393 | L4 | mid-century | | warm | wood |
| classic-pexels-7045703 | L4 | classic | | light | fabric |
| rustic-pexels-35433980 | L4 | rustic | | colourful | wood |
| scandinavian-pexels-19866414 | L5 | scandinavian | | light | light-wood |
| mid-century-pexels-28500450 | L5 | mid-century | | colourful | wood, fabric |
| boho-pexels-15124841 | L5 | boho | rustic | warm | wood, rattan |
| classic-pexels-18845898 | L5 | classic | | dark | leather, dark-wood |
| japandi-pexels-8251544 | L6 | japandi | | warm | dark-wood |
| minimal-pexels-32791637 | L6 | minimal | | neutral | fabric, light-wood |
| industrial-pexels-16451357 | L6 | industrial | | warm | brick, metal |
| rustic-unsplash-G8kRVwlZK3Q | L6 | rustic | | neutral | stone, wood, fabric |
| scandinavian-pexels-3705536 | B | scandinavian | rustic | neutral | wood, fabric |
| japandi-pexels-8251670 | B | japandi | | neutral | wood, metal, fabric |
| boho-pexels-10677263 | B | boho | | warm | rattan, fabric |
| rustic-pexels-15456211 | B | rustic | | warm | wood |
| scandinavian-pexels-19966790 | K | scandinavian | | light | light-wood, metal |
| mid-century-pexels-18657159 | K | mid-century | | colourful | dark-wood |
| industrial-pexels-29252612 | K | industrial | | warm | brick, wood, metal |
| rustic-pexels-10855266 | K | rustic | | light | wood, stone |

Source pages: Pexels `https://www.pexels.com/photo/<id>/` (the number), Unsplash `https://unsplash.com/photos/G8kRVwlZK3Q`.

- [ ] **Step 1: Write `scripts/quiz-photos.sh`**: takes a folder of downloaded originals named `<photo id>.<ext>`; for each, `sips -Z 640` and `sips -Z 1280` to a temporary JPEG, then `cwebp -q 75` to `public/quiz/<photo id>-<size>.webp`. Originals stay outside the repo (scratch folder).
- [ ] **Step 2: Download the originals.** Pexels: `https://images.pexels.com/photos/<n>/pexels-photo-<n>.jpeg` (the original file). Unsplash: `https://unsplash.com/photos/G8kRVwlZK3Q/download`. Save each as `<photo id>.jpeg` in a new empty scratch folder.
- [ ] **Step 3: Run the script.** Run: `bash scripts/quiz-photos.sh <scratch folder>`. Expected: 64 files; `du -ch public/quiz/*.webp | tail -1` under 8 MB. Open three of them and check they are the right pictures (compare with the source page).
- [ ] **Step 4: Write `public/quiz/SOURCES.md`**: one line per photo id: source page, service, licence ("Pexels License" / "Unsplash License"), download date 2026-11-24, and the note that both licences are re-read before launch.
- [ ] **Step 5: Commit** on `feat/taste-photos`: `git add scripts/quiz-photos.sh public/quiz && git commit -m "feat(taste): quiz photos as static files"`. Merge into `dev`.

### Task 2: Quiz data in the domain

**Files:**
- Create: `src/domain/taste/styles.ts`, `src/domain/taste/quiz.ts`, `src/domain/taste/quiz.test.ts`
- Modify: `src/domain/index.ts` (export both)

**Interfaces:**
- Produces (in `styles.ts`):
  - `STYLE_IDS = ['scandinavian','japandi','minimal','mid-century','industrial','boho','classic','rustic'] as const`, `type StyleId`
  - `PALETTE_IDS = ['light','neutral','warm','dark','colourful'] as const`, `type PaletteId`
  - `MATERIAL_IDS = ['light-wood','dark-wood','wood','fabric','leather','metal','rattan','brick','stone','plaster'] as const`, `type MaterialId`
- Produces (in `quiz.ts`):
  - `QUIZ_VERSION = 1`
  - `ROUND_IDS = ['L1','L2','L3','L4','L5','L6','B','K'] as const`, `type RoundId`
  - `type RoomType = 'living' | 'bedroom' | 'kitchen'`
  - `interface QuizRound { id: RoundId; room: RoomType }`, `QUIZ_ROUNDS: readonly QuizRound[]` (L1-L6 living, B bedroom, K kitchen), in that order
  - `interface QuizPhoto { id: string; round: RoundId; style: StyleId; secondStyle?: StyleId; palette: PaletteId; materials: readonly MaterialId[]; service: 'pexels' | 'unsplash'; source: string; alt: { en: string; cs: string } }`
  - `QUIZ_PHOTOS: readonly QuizPhoto[]` (the table in Task 1; `alt` is a short description of what is in the picture, in both languages)
  - `photosOfRound(round: RoundId): QuizPhoto[]`, `photoById(id: string): QuizPhoto | undefined`
  - `photoPath(id: string, size: 640 | 1280): string` → `/quiz/<id>-<size>.webp`

- [ ] **Step 1: Write the failing tests** in `quiz.test.ts`:
  - `every round has four photos of four different styles`: for each `ROUND_IDS`, `photosOfRound(id)` has length 4 and 4 distinct `style`.
  - `every style is shown three to five times`: count by `style` → each of `STYLE_IDS` in `[3, 5]`; exact: scandinavian 5, japandi 4, minimal 3, mid-century 4, industrial 4, boho 4, classic 3, rustic 5.
  - `photo ids are unique and name their style`: ids unique; `id.startsWith(style + '-')`.
  - `second styles differ from the main one`: exactly 3 photos have `secondStyle` (industrial→boho, boho→rustic, scandinavian→rustic) and none equals its `style`.
  - `every photo has both files`: `fs.existsSync('public' + photoPath(id, size))` for 640 and 1280 (test reads the disk; allowed in a test file).
  - `every photo has alt text in both languages`: non-empty `alt.en` and `alt.cs`.
- [ ] **Step 2: Run** `pnpm test src/domain/taste` — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `styles.ts` and `quiz.ts` with the data of Task 1.
- [ ] **Step 4: Run** `pnpm test src/domain/taste` — Expected: PASS. Then `pnpm lint` (domain boundary rule).
- [ ] **Step 5: Commit** on `feat/taste-domain`: `feat(taste): quiz rounds and photos`. (Tasks 2 and 3 share this branch; merge after Task 3.)

### Task 3: Checking answers and scoring

**Files:**
- Create: `src/domain/taste/score.ts`, `src/domain/taste/score.test.ts`
- Modify: `src/domain/index.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `interface TasteAnswers { quizVersion: 1; picks: Record<RoundId, string[]> }`
  - `interface TasteProfile { quizVersion: number; styles: Record<StyleId, number>; palettes: Record<PaletteId, number>; materials: Partial<Record<MaterialId, number>> }` (scores 0..1)
  - `tasteAnswersSchema` (Zod): `{ quizVersion: literal 1, picks: record of exactly the 8 round ids → array of 1-2 strings }`, strict
  - `checkAnswers(input: unknown): TasteAnswers | null` — schema, then every picked id is a photo of that round, no duplicates within a round
  - `scoreQuiz(answers: TasteAnswers): TasteProfile`
  - `leadingStyles(profile: TasteProfile): StyleId[]`
  - `topOf<T extends string>(scores: Partial<Record<T, number>>, count: number): T[]` (highest first, ties by key order of the record)

Scoring rule (spec, "Scoring"): for each tag, `picked / shown`. Styles: a photo counts 1 for `style`, 0.5 for `secondStyle`. Palettes and materials: weight 1. A material shown fewer than 2 times in the whole quiz is left out of `materials`. `leadingStyles`: sorted by score, ties by `STYLE_IDS` order; first two always; third when its score ≥ half the first's.

- [ ] **Step 1: Write the failing tests** in `score.test.ts`. Fixture `PICKS_A`: the scandinavian photo in L1, L3, L5, B, K and the rustic photo in L2, L4, L6.
  - `scores a style by how often it was picked out of how often it was shown`: `scoreQuiz(PICKS_A).styles.scandinavian === 1`; `.rustic` ≈ `3.5 / 6` (3 picked + half of the picked scandinavian B photo, out of 5 + 2 halves); `.boho === 0`.
  - `scores palettes the same way`: `scoreQuiz(PICKS_A).palettes.light` ≈ `3 / 5`.
  - `leaves out materials shown only once`: `PICKS_A` with L1 → `japandi-pexels-29383010` and L5 → `classic-pexels-18845898` → `materials` has no `plaster` and no `leather` key.
  - `names the leading styles`: `leadingStyles(scoreQuiz(PICKS_A))` equals `['scandinavian', 'rustic']`; a profile with scores 0.8, 0.5, 0.4 for three styles → three styles; 0.8, 0.5, 0.3 → two.
  - `refuses answers that are not a whole quiz`: `checkAnswers` returns null for: missing round; extra round; `quizVersion: 2`; three picks; zero picks; a photo of another round; the same photo twice; a non-string; a non-object. Returns the answers for `PICKS_A`.
- [ ] **Step 2: Run** `pnpm test src/domain/taste/score` — Expected: FAIL.
- [ ] **Step 3: Implement** `score.ts`.
- [ ] **Step 4: Run** `pnpm test src/domain/taste` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(taste): check quiz answers and score a taste profile`; merge `feat/taste-domain` into `dev`.

### Task 4: Storage, API and the server route

**Files:**
- Modify: `src/db/schema.ts`; generated `drizzle/0001_*.sql` and `drizzle/meta/*`
- Create: `src/server/taste/store.ts`, `src/server/taste/store.test.ts`, `src/server/taste/api.ts`, `src/server/taste/api.test.ts`, `src/routes/api/taste.ts`

**Interfaces:**
- Consumes: `checkAnswers`, `scoreQuiz`, `TasteAnswers`, `TasteProfile` (Task 3); `ProjectsDb` type from `src/server/projects/store.ts`; `userIdFromCookies` (`src/server/auth.ts`), `getDb` (`src/server/db.ts`).
- Produces:
  - table `tasteProfiles` = `taste_profiles` (`owner_id text primary key`, `quiz_version integer not null`, `answers jsonb not null`, `profile jsonb not null`, `created_at`, `updated_at` timestamptz default now(), as in `projects`)
  - `interface StoredTaste { answers: TasteAnswers; profile: TasteProfile; updatedAt: number }`
  - `getTaste(db, ownerId): Promise<StoredTaste | null>`, `saveTaste(db, ownerId, answers: TasteAnswers): Promise<StoredTaste>` (computes the profile with `scoreQuiz`; insert or replace), `removeTaste(db, ownerId): Promise<void>`
  - `answerTasteRequest(request: Request, context: { userId: string | null; db: ProjectsDb | null }): Promise<Response>`
  - HTTP: `GET /api/taste` → 200 `{ status: 'ok', taste: StoredTaste | null }`; `PUT` body `{ answers }` → 200 `{ status: 'ok', taste }` or 400 `{ status: 'invalid' }`; `DELETE` → 200 `{ status: 'ok' }`. Header `x-owner-id` names the account. Errors: 401 `signed-out`, 409 `other-user`, 503 `unavailable`, 403 `forbidden` (PUT/DELETE whose `origin` is not the request's own), 413 `too-large` (body over 10 000 bytes), 405 `invalid` for other methods. All answers `cache-control: no-store`.

- [ ] **Step 1: Add the table** to `src/db/schema.ts`; run `pnpm db:generate`. Expected: a new file in `drizzle/`.
- [ ] **Step 2: Write the failing store tests** (PGlite set up as in `src/server/projects/store.test.ts`): `saves a profile and gives it back`; `a second save replaces the first` (one row, new answers); `another owner sees nothing`; `remove deletes it` and removing nothing is fine.
- [ ] **Step 3: Run** `pnpm test src/server/taste/store` — FAIL. **Implement** `store.ts`. **Run** — PASS.
- [ ] **Step 4: Write the failing API tests** (PGlite db; requests built with `new Request('https://app.test/api/taste', …)`): signed out → 401; `x-owner-id` differs → 409 and nothing stored; no db → 503; PUT from `https://evil.test` origin → 403; PUT with each invalid body from Task 3's list → 400 and nothing stored; PUT over 10 000 bytes → 413; PUT valid → 200 with `taste.profile.styles.scandinavian === 1` for `PICKS_A` even when the body also carries a forged `profile` field (strict body: a body with extra keys is 400); GET after PUT returns it; DELETE then GET → `taste: null`.
- [ ] **Step 5: Run** — FAIL. **Implement** `api.ts` (pattern of `src/server/images/api.ts`; a database error is 503, its message not passed on). **Run** — PASS.
- [ ] **Step 6: Add the route** `src/routes/api/taste.ts` with `GET`, `PUT`, `DELETE` handlers calling `answerTasteRequest(request, { userId: await userIdFromCookies(request.headers.get('cookie')), db: getDb() })`.
- [ ] **Step 7: Verify** `pnpm build` succeeds (route tree regenerated), then `pnpm typecheck && pnpm test`.
- [ ] **Step 8: Commit** on `feat/taste-server`: `feat(taste): store taste profiles and serve them at /api/taste`. Merge into `dev`. Note in the merge message that the migration must be applied to Neon (`pnpm db:migrate`) before deploy.

### Task 5: Browser client and the state of one attempt

**Files:**
- Create: `src/features/taste/remote.ts`, `src/features/taste/quizRun.ts`, `src/features/taste/quizRun.test.ts`, `src/features/taste/useTasteProfile.ts`, `src/features/taste/useQuizRun.ts`
- Modify: `e2e/fixtures.ts` (default: `**/api/taste**` → 401 `{ status: 'signed-out' }`)

**Interfaces:**
- Consumes: Task 3 types; HTTP contract of Task 4.
- Produces:
  - `class TasteUnavailableError extends Error { reason: 'signed-out' | 'other-user' | 'unavailable' }`
  - `tasteOf(ownerId: string): { get(): Promise<StoredTaste | null>; save(answers: TasteAnswers): Promise<StoredTaste>; remove(): Promise<void> }` (fetch with `x-owner-id`; non-ok → `TasteUnavailableError`, 400 → `Error('invalid')`). `StoredTaste` is imported as a type from `#/server/taste/store`, as `cloud/remote.ts` imports types from `#/server/projects`.
  - `TASTE_QUERY_KEY = (userId: string) => ['taste', userId]`
  - `useTasteProfile(userId: string | null)` → `{ isPending, taste: StoredTaste | null, error: TasteUnavailableError | null, refetch, save(answers): Promise<StoredTaste> }` (TanStack Query; `save` writes the result into the query cache)
  - `quizRun.ts` (pure): `interface QuizRunState { round: number; picks: Record<RoundId, string[]>; order: Record<RoundId, string[]> }`; `startRun(random: () => number): QuizRunState` (shuffles each round's 4 ids once); `togglePick(state, photoId): QuizRunState | 'too-many'`; `canGoOn(state): boolean` (1-2 picks in the current round); `nextRound(state)`, `previousRound(state)` (picks kept); `isLastRound(state)`; `answersOf(state): TasteAnswers`
  - `useQuizRun()` → the state plus `toggle(photoId)` (sets `refusedPick: true` on `'too-many'` until the next toggle), `next`, `back`, `restart`

- [ ] **Step 1: Write the failing tests** for `quizRun.ts`: `startRun` with a fixed `random` gives every round its four ids in a shuffled order, the same for the same random; `togglePick` adds, removes, and returns `'too-many'` for a third pick; `canGoOn` false with 0 picks; `previousRound` keeps the picks of both rounds; `answersOf` after 8 rounds passes `checkAnswers`.
- [ ] **Step 2: Run** `pnpm test src/features/taste` — FAIL. **Implement** `quizRun.ts`. **Run** — PASS.
- [ ] **Step 3: Implement** `remote.ts`, `useTasteProfile.ts`, `useQuizRun.ts`; extend `e2e/fixtures.ts`.
- [ ] **Step 4: Verify** `pnpm typecheck && pnpm lint && pnpm test`.
- [ ] **Step 5: Commit** on `feat/taste-client`: `feat(taste): browser client and quiz attempt state`. Merge into `dev`.

### Task 6: Account: coming back after sign-in, export, closing

**Files:**
- Create: `src/features/account/nextPath.ts`, `src/features/account/nextPath.test.ts`, `src/features/account/useReturnAfterSignIn.ts`
- Modify: `src/routes/account.tsx` (`validateSearch`: `{ next?: string }`), `src/features/account/components/AccountScreen.tsx`, `src/features/account/components/SignInForm.tsx`, `src/features/account/useSignInForm.ts`, `src/features/account/accountExport.ts` (+ test), `src/features/account/useAccountData.ts`

**Interfaces:**
- Consumes: `tasteOf` (Task 5).
- Produces:
  - `safeNextPath(value: unknown): string | null` — the value when it is a string of at most 200 characters matching `/^\/(?![/\\])[^\s\\]*$/` (one leading `/`, no backslash, no spaces), else null
  - `useReturnAfterSignIn(user: SessionUser | null, next: string | null)`: when both are set, `navigate({ to: next, replace: true })` once
  - `useSignInForm(onDone, next: string | null)`: Google returns to `/account?next=<encoded next>` when `next` is set, else `/account`
  - `accountExportOf(user, projects, taste: StoredTaste | null, now)` → adds `tasteProfile: taste ? { answers, profile, updatedAt: ISO string } : null`

- [ ] **Step 1: Write the failing tests**: `nextPath.test.ts` — accepts `/style`, `/style?x=1`; refuses `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:alert(1)`, `style`, `''`, `undefined`, a 300-character path. `accountExport.test.ts` — with a taste, `tasteProfile.profile` equals it and `updatedAt` is ISO; without, `tasteProfile` is null.
- [ ] **Step 2: Run** — FAIL. **Implement** `nextPath.ts` and the export change. **Run** — PASS.
- [ ] **Step 3: Wire** `next` from the route through `AccountScreen` to `useReturnAfterSignIn` and `SignInForm` → `useSignInForm`.
- [ ] **Step 4: Closing and export** in `useAccountData`: `download` adds `await tasteOf(user.id).get()`; `close` calls `await tasteOf(user.id).remove()` after the pull and before `purge()`; a rejection stops the closing (existing `catch` sets `hasFailed`).
- [ ] **Step 5: e2e** in `e2e/account.spec.ts`: `/account?next=/projects` → sign in → lands on `/projects` (`/style` does not exist until Task 7); `/account?next=//evil.com` → sign in → stays on `/account`; closing the account with `/api/taste` answering 503 to DELETE shows the failure and no `purge` request is sent (spy on the projects request count, as the existing close test does, or assert the account is still signed in).
- [ ] **Step 6: Verify** `pnpm test && pnpm test:e2e --project=chromium e2e/account.spec.ts`.
- [ ] **Step 7: Commit** on `feat/taste-account`: `feat(account): come back after sign-in, export and remove the taste profile`. Merge into `dev`.

### Task 7: The quiz screens on `/style`

**Files:**
- Create: `src/routes/style.tsx`; `src/features/taste/components/StyleScreen.tsx`, `QuizSignedOut.tsx`, `QuizIntro.tsx`, `QuizRound.tsx`, `QuizPhoto.tsx`, `QuizResult.tsx`, `StyleBars.tsx`; `src/features/taste/useStyleScreen.ts`; `e2e/style.spec.ts`
- Modify: `messages/en.json`, `messages/cs.json` (keys `style_*`)

**Interfaces:**
- Consumes: `useSignedInUser` (account), `useTasteProfile`, `useQuizRun` (Task 5), `leadingStyles`, `topOf`, `photoById`, `photoPath`, `QUIZ_ROUNDS` (Tasks 2-3).
- Produces: `useStyleScreen()` → `{ view: 'loading' | 'signed-out' | 'intro' | 'round' | 'result' | 'error', … }` deciding which screen shows; the route `/style` rendering `StyleScreen` inside `ClientOnly` with `PageLoading` fallback, `head` title `m.style_title()`.

Behaviour (spec, "Screens"):
- Signed out: `QuizSignedOut` with a link to `/account?next=/style`.
- Signed in, no profile: `QuizIntro` → "Start" begins a run.
- `QuizRound`: "Round n of 8", room type name, hint, 2×2 grid (1 column below `sm`), each `QuizPhoto` a visually hidden native checkbox + label (`img` with `srcset` 640w/1280w, `alt` in the current locale, 4:3 `object-cover`, accent ring when checked). Third pick → hint "You can pick two at most" (`aria-live="polite"`). "Next" disabled until 1 pick; "Back" from round 2 on. Short fade between rounds, none under `prefers-reduced-motion`.
- Last "Next" saves through `useTasteProfile().save(answersOf(run))`; busy while saving; on failure `QuizResult` shows the computed profile (`scoreQuiz` in the browser) with "Not saved, try again" which retries the same answers; on `other-user` it says another account is signed in and offers reload.
- `QuizResult` (also for a stored profile): `StyleBars` for `leadingStyles` (percentage `Math.round(score * 100)`, a strip of the user's picked photos of that style, 640 size), two palettes and three materials via `topOf` as words, "Retake" (back to intro; nothing deleted), "Go to my projects", a line that the profile will be used to suggest furniture.
- Load error (`unavailable`): message and "Try again" (`refetch`).

- [ ] **Step 1: Write the failing e2e** `e2e/style.spec.ts` (session stand-in as in `e2e/account.spec.ts`; `/api/taste` answered with `page.route`, storing the PUT body in the test):
  - `signed out sees what the quiz is and a way to sign in` — link `href` ends with `/account?next=%2Fstyle` or `/account?next=/style`.
  - `takes the quiz and sees the result` — 8 rounds, picks one photo each by label click; result shows a style name; the PUT carried 8 rounds.
  - `refuses a third pick and keeps picks when going back`.
  - `shows the stored profile on return` — GET answers a stored taste → result screen with "Retake".
  - `shows the result when saving fails and saves on retry` — first PUT 503, second 200.
  - `a round can be done with the keyboard only` — Tab to a photo, Space, Tab to "Next", Enter.
  - `says when another account is signed in` — PUT answers 409 `other-user` → the message and a reload button, nothing shown as saved.
  - `works in Czech` — `/cs/style` shows the Czech heading.
- [ ] **Step 2: Run** `pnpm test:e2e --project=chromium e2e/style.spec.ts` — FAIL.
- [ ] **Step 3: Implement** messages, `useStyleScreen`, the components (each under ~150 lines), the route.
- [ ] **Step 4: Run** the spec in all three browsers: `pnpm test:e2e e2e/style.spec.ts` — PASS. `pnpm test` (message keys test) — PASS.
- [ ] **Step 5: Look at it**: `pnpm dev`, open `/style` signed in with a test account (or the stand-in), at 1280 and 768 widths; check against `docs/DESIGN.md`.
- [ ] **Step 6: Commit** on `feat/taste-screens`: `feat(taste): the style quiz screens`. Merge into `dev`.

### Task 8: Ways in, documents, release

**Files:**
- Create: `src/features/taste/components/StyleSummary.tsx`
- Modify: `src/features/account/components/SignedIn.tsx` (renders `StyleSummary`), `src/features/projects/components/ProjectsScreen.tsx` (a link "Your style" to `/style` in the header, next to `AccountLink`, only when signed in), `src/routes/index.tsx` (one line under the steps linking to `/style`; the page stays prerendered and the same for everyone), `messages/*.json`, `CLAUDE.md`, `docs/PLAN.md`, `docs/plans/2026-11-24-phase-3b-roadmap.md`, e2e specs touched by the new links

**Interfaces:**
- Consumes: `useTasteProfile`, `leadingStyles` (earlier tasks).
- Produces: `StyleSummary({ userId })`: "Your style: Scandinavian, Rustic" + "Retake" when a profile exists, else "Take the style quiz"; nothing while loading or on error.

- [ ] **Step 1: e2e**: account page signed in shows "Take the style quiz" linking to `/style`; projects page signed in shows the link; home page has the line (both locales).
- [ ] **Step 2: Implement** and run `pnpm test:e2e` (all browsers) and `pnpm build` (home prerender still works).
- [ ] **Step 3: Documents**: `CLAUDE.md` — status line for the quiz, a domain-rules bullet (`src/domain/taste`, scoring rule, `/api/taste`, `taste_profiles`, `next` on `/account`), the structure block (`features/taste`, `server/taste`, `public/quiz`). `docs/PLAN.md` — phase 3b row status; roadmap A1-A11 marked done.
- [ ] **Step 4: Commit** on `feat/taste-entry`: `feat(taste): ways into the style quiz` and `docs: the taste quiz`. Merge into `dev`, then `dev` into `main`.
- [ ] **Step 5: Release**: `pnpm db:migrate` against Neon (the `DATABASE_URL` in `.env`), then `pnpm run deploy`; on `https://moveinly.moveinly.workers.dev` sign in with the test account, take the quiz, reload, see the stored profile; open `/quiz/<an id>-1280.webp` and check the response comes from static assets (no Worker log line). Push `dev` and `main`.
