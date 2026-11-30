# Projects under an account, part 1 (no look yet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Projects belong to an account: signed out nobody sees or opens them; signing out takes the account's projects out of the browser without losing unsent work; projects of nobody move into an account only when the person says so; the quiz runs signed out and its result is saved after sign-in.

**Architecture:**
- The session gets three answers (user, nobody, unknown); "unknown" falls back to the account this browser last saw, remembered in `localStorage`.
- Ownership in the browser is the sync state (`SyncState.ownerId`).
  - An owned repository wraps the browser repository for one account: it lists and opens only that account's projects, and writes an owner state for every project it creates.
  - The sync engine works through it, so it never sends a project of nobody or of another account.
- The screens get minimal markup only (plain shadcn dialogs and a plain welcome). Part 2 gives them the look of mockup B.

**Tech Stack:** TanStack Start, React, TanStack Query, Dexie, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-projects-under-account-design.md` (approved 2026-11-30). Decisions: `docs/PLAN.md` 2026-11-30. Review: `docs/reviews/2026-11-30-catalogue-review.md` group 0.

## Global Constraints

- Every message key in `messages/en.json` and `messages/cs.json` (a unit test checks it).
- One component per file; state and effects in `use*.ts` hooks; pure helpers in modules with tests (CLAUDE.md).
- Nothing is deleted from the browser that the server does not have; sign-out never loses work.
- The server still checks every request: the remembered account opens nothing on the server.
- No new dependencies. No Dexie schema change: ownership is `SyncState.ownerId` (the `sync` table is read whole; it holds a few dozen rows).
- No look: the dialogs and the welcome use the existing `Dialog`, `Button` and plain text. Part 2 restyles them.
- Git flow: branch `feat/projects-under-account` from `dev`; merge to `dev` at the end; push only with the owner's yes.

## Review Focus

1. The auth service does not answer (offline) for someone who was signed in: projects and the editor still work from the remembered account, and nothing is removed.
2. The session ended elsewhere (expired, signed out in another tab): the next answer "nobody" removes only fully synced projects of that account and keeps unsent ones hidden.
3. Two accounts on one browser: B never sees, sends or fetches A's projects, and A's unsent projects survive B's whole visit.
4. A project open in an editor while its account signs out in another tab: the editor's next save must not make it a project of nobody (it keeps its owner state).
5. The quiz result kept signed out is never saved to an account that signed in without coming from the result's buttons, nor from an older quiz version.

---

### Task 1: Three-way session and the remembered account

**Files:**
- Create: `src/features/account/rememberedAccount.ts`, `src/features/account/rememberedAccount.test.ts`
- Modify: `src/features/account/session.ts`, `src/features/account/session.test.ts`

**Interfaces:**
- Produces:
  - `type SessionAnswer = { kind: 'user'; user: SessionUser } | { kind: 'nobody' } | { kind: 'unknown' }`.
  - `sessionAnswerOf(status: number, body: unknown): SessionAnswer`: 200 with a user that has a string `id` and `email` is a user; 200 with no user, or 401, is nobody; everything else is unknown.
  - `readSession(): Promise<SessionAnswer>`: a network error is unknown.
  - `rememberedAccount(storage: Storage): SessionUser | null`, `rememberAccount(storage, user)`, `forgetAccount(storage)`. Key `moveinly:account`; JSON `{ id, email, name }`, checked with Zod on read; a broken value reads as null.
  - `fetchSession(): Promise<SessionUser | null>` keeps its signature:
    - user: remember it, return it;
    - nobody: when an account was remembered, call `onSessionEnded(rememberedId)` (Task 5 sets it; default no-op), forget, return null;
    - unknown: return the remembered account or null.

- [ ] **Step 1:** Write the tests in `session.test.ts`:
  - `sessionAnswerOf`: 200 `{user:{id:'u1',email:'a@b',name:'A'}}` → user; 200 `null` → nobody; 401 → nobody; 500, 503 → unknown; 200 `{user:{id:1}}` → unknown.
  - `fetchSession` with a stubbed `fetch` and a memory `Storage`: a user is remembered; then a rejected fetch returns the remembered user; then 200 `null` returns null, forgets, and calls the ended-session hook once with `'u1'`.

  Write the tests in `rememberedAccount.test.ts`: the round trip, and a broken JSON value read as null.
- [ ] **Step 2:** Run `pnpm exec vitest run src/features/account/` — expected FAIL (missing exports).
- [ ] **Step 3:** Implement. `fetchSession` takes the storage from `window.localStorage` behind a `try` (a blocked storage acts as none). Export `setSessionEndedHandler(handler: (ownerId: string) => Promise<void>)`.
- [ ] **Step 4:** Run the same command — expected PASS.
- [ ] **Step 5:** Commit `feat(account): three answers for who is signed in, and the account this browser last saw`.

### Task 2: The owned repository

**Files:**
- Create: `src/features/projects/ownedRepository.ts`, `src/features/projects/ownedRepository.test.ts`

**Interfaces:**
- Consumes: `ProjectRepository` (`repository.ts`), `SyncStateStore` and `createMemorySyncStateStore` (`cloud/sync.ts`); an in-memory repository for tests (use the one the sync tests use; if none is exported, add `createMemoryRepository` next to the sync test helpers).
- Produces: `ownedRepository(base: ProjectRepository, states: SyncStateStore, ownerId: string): ProjectRepository`.
  - `list()`: only projects whose state has `ownerId === ownerId` and is not `removed`.
  - `get(id)` and `getRaw(id)`: null for any other project.
  - `create()` and `duplicate()`: write `{ id, ownerId, revision: null, syncedUpdatedAt: null, syncedName: null }` before returning, so the project is the account's from its first moment.
  - `save`, `replaceIfUnchanged`, `rename`, `remove`: refuse (throw `Error('not this account')`) for a project of nobody or of another account, else pass through. `save` of a new id (the sync adopting a server project) is allowed: the sync writes its state itself.
  - `sweepImages` passes through.
- Also produces: `projectsOfNobody(base, states): Promise<StoredProject[]>` (no state at all) and `claimProjects(states, ids: string[], ownerId): Promise<void>` (writes the owner state for each).

- [ ] **Step 1:** Write the tests:
  - A's list shows A's projects only;
  - B's `get` of A's project is null;
  - `create` writes the owner state;
  - `remove` of another's project throws and leaves it;
  - `projectsOfNobody` lists the stateless ones;
  - `claimProjects` makes them A's.
- [ ] **Step 2:** Run `pnpm exec vitest run src/features/projects/ownedRepository.test.ts` — expected FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it — expected PASS.
- [ ] **Step 5:** Commit `feat(projects): a repository that holds one account's projects`.

### Task 3: The sync works on its own account only

**Files:**
- Modify: `src/features/projects/cloud/sync.ts`, its tests (`sync*.test.ts`), `src/features/projects/cloud/accountSync.ts`

**Interfaces:**
- Consumes: `ownedRepository` (Task 2).
- Produces:
  - `createProjectSync` gets `local` already owned. `accountSync(ownerId)` passes `ownedRepository(repository, states, ownerId)`.
  - **Removed:** `holdsOtherAccount`, the `'other-account'` value of `PushOutcome` and `SyncOutcome`, `guarded`'s check, and `detach`. Every caller is updated in Task 4.
  - States of other owners are never read for decisions: `pullOne` and `remove` act only on this owner's states. Adopting a server project writes this owner's state (as now).
  - New: `removeFromBrowser(options: { keepUnsent: boolean }): Promise<{ removed: string[]; unsent: string[] }>`.
    - It removes this account's projects that are `synced`, with their states and pending saves (`createPendingSaves(...).clear`).
    - It returns the ids that are not synced: pending, never sent, in conflict, with a problem, or with unsaved work.
    - With `keepUnsent: false` it also removes those; only the "discard" path of the dialog uses that, and that path is not offered in this plan.
  - New in `accountSync.ts`: `removeOwnerProjectsOffline(ownerId: string): Promise<string[]>`. It removes this owner's `synced` projects locally without the network and returns the kept unsent ids. Task 5's ended-session handler uses it.

- [ ] **Step 1:** Change the sync tests:
  - delete the other-account and detach tests;
  - add a test that a project of nobody in the base repository is never sent by `pull` or `pushAll`;
  - add a test that B's `pull` leaves A's state and project untouched;
  - add a test that `removeFromBrowser({ keepUnsent: true })` removes the synced project and returns the pending one.
- [ ] **Step 2:** Run `pnpm exec vitest run src/features/projects/cloud` — expected FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it — expected PASS. `pnpm typecheck` lists the callers to fix in Task 4.
- [ ] **Step 5:** Commit `feat(projects): the sync keeps to its own account; projects of nobody are never sent`.

### Task 4: Screens read the signed-in account's projects; signed out shows the welcome

**Files:**
- Modify:
  - `src/features/projects/useProjectsScreen.ts`, `components/ProjectsScreen.tsx`;
  - `components/EditorEntry.tsx`, `components/ProjectEditor.tsx` (and `useStoredProject`);
  - `src/features/catalogue/useChooseProject.ts`, `src/features/projects/importProjectFile.ts`, `useProjectSaving.ts`;
  - `src/features/account/useAccountData.ts`, `closeAccount.ts` (and its test).
- Delete: `src/features/projects/components/OtherAccountBanner.tsx` and the `sync_other_account*` messages.
- Create:
  - `src/features/projects/useOwnedStorage.ts`: `useOwnedStorage(): { state: 'pending' } | { state: 'signed-out' } | { state: 'ready'; user: SessionUser; repository: ProjectRepository }`;
  - `src/features/projects/components/SignedOutWelcome.tsx`: plain markup. A heading, one line, "Create account" and "Sign in" (to `/account?next=<here>`), "Take the style quiz first" (to `/style?next=<here>`).

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - Every screen that lists, opens or creates projects takes the repository from `useOwnedStorage`. While `pending` it shows the existing loading. When `signed-out` it shows `SignedOutWelcome`.
  - `ProjectEditor` treats another account's project as not found.
  - `closeAccount`'s step `detach` is renamed `removeProjects` and calls `removeFromBrowser({ keepUnsent: false })`: the account is gone, and so are its copies.

- [ ] **Step 1:** Update `closeAccount.test.ts` for the renamed step. Run `pnpm exec vitest run src/features/account` — expected FAIL.
- [ ] **Step 2:** Implement the hook, the welcome and the screen changes. Delete the banner and its keys.
- [ ] **Step 3:** Run `pnpm typecheck && pnpm exec vitest run src/features` — expected PASS.
- [ ] **Step 4:** Commit `feat(projects): projects only for the signed-in account; signed out, a welcome`.

### Task 5: Signing out, and a session that ended elsewhere

**Files:**
- Create:
  - `src/features/account/signOutFlow.ts` (pure, with tests);
  - `src/features/account/useSignOut.ts`;
  - `src/features/account/components/SignOutDialog.tsx`.
- Modify: `useAccountSession.ts`, `components/SignedIn.tsx`, `AccountScreen.tsx`, the app's root (register the ended-session handler once: `setSessionEndedHandler(removeOwnerProjectsOffline)`).

**Interfaces:**
- Produces:
  - `signOutStep(pushOutcome: SyncOutcome, unsent: string[]): 'sign-out' | 'ask'`.
  - `useSignOut(user)` returns `{ isBusy; unsent: StoredProject[] | null; start(); tryAgain(); signOutKeepingThem(); stay(); failed: boolean }`. Its steps:
    1. `pushAll()`;
    2. `removeFromBrowser({ keepUnsent: true })`;
    3. with nothing unsent, `forgetAccount` and then the sign-out request;
    4. otherwise `unsent` is set and the dialog asks.
  - "Sign out and keep them here": the kept projects keep their owner state (hidden from everyone else), the account is forgotten, then the sign-out request.
  - A failed sign-out request keeps the user signed in and says so (as built on 2026-11-30).
  - The dialog has the three buttons of the spec, with focus on "Stay signed in".

- [ ] **Step 1:** Write the `signOutFlow` tests. Write the `useSignOut` behaviour as a store-level test over the memory stores: synced projects are removed; a pending one is listed; keeping it leaves its state.
- [ ] **Step 2:** Run them — expected FAIL.
- [ ] **Step 3:** Implement. Make sure `resetAccountSync` and `resetPushSession` still run.
- [ ] **Step 4:** Run them — expected PASS.
- [ ] **Step 5:** Commit `feat(account): signing out takes the account's projects out of the browser, never unsent work`.

### Task 6: Moving projects of nobody into an account

**Files:**
- Create:
  - `src/features/projects/useMoveProjects.ts`;
  - `src/features/projects/components/MoveProjectsDialog.tsx`;
  - `src/features/projects/moveAsked.ts` (sessionStorage flag `moveinly:move-asked`, with tests).
- Modify: `components/ProjectsScreen.tsx`, `EditorEntry.tsx` (show the dialog where projects are listed or opened).

**Interfaces:**
- Produces: `useMoveProjects(user)` returns `{ projects: StoredProject[]; isOpen; move(ids: string[]); notNow() }`.
  - It is open when someone is signed in, the browser holds projects of nobody, and it has not been asked in this browser session.
  - `move` calls `claimProjects`, then `pushAll`. `notNow` sets the flag.

- [ ] **Step 1:** Tests for `moveAsked`, and for the claim and push over the memory stores. Run — expected FAIL.
- [ ] **Step 2:** Implement, with a checkbox per project (all ticked) and "Move N projects" / "Not now".
- [ ] **Step 3:** Run — expected PASS.
- [ ] **Step 4:** Commit `feat(projects): projects made without an account move into one only when asked`.

### Task 7: The quiz signed out

**Files:**
- Create: `src/features/taste/pendingTaste.ts` and `pendingTaste.test.ts`.
- Modify: `useStyleScreen.ts`, `components/QuizResult.tsx`, `components/StyleScreen.tsx`; the sign-in completion (`useAccountSession.ts`). Delete `QuizSignedOut.tsx` if nothing uses it any more.

**Interfaces:**
- Produces:
  - `keepPendingTaste(storage, answers: TasteAnswers)` stores `{ quizVersion: QUIZ_VERSION, answers }` under `moveinly:pending-taste`.
  - `claimPendingTaste(storage)` sets `moveinly:pending-taste-claim`. The result's "Create account" and "Sign in" buttons call it.
  - `takePendingTaste(storage): TasteAnswers | null` returns the answers only when both keys are present and the version is the current one; it always clears both.
  - At sign-in, when `takePendingTaste` gives answers, they are saved with `tasteOf(user.id).save` and the taste query is updated.
  - `useStyleScreen`: signed out the quiz starts and finishes. The result is computed locally (`scoreQuiz`) and kept with `keepPendingTaste`. The result screen shows "Create an account to keep your style" with the two buttons.

- [ ] **Step 1:** Write the `pendingTaste` tests:
  - no claim gives null;
  - an old version gives null and clears;
  - the claim and the answers give the answers once.

  Run — expected FAIL.
- [ ] **Step 2:** Implement and wire.
- [ ] **Step 3:** Run `pnpm exec vitest run src/features/taste src/features/account` — expected PASS.
- [ ] **Step 4:** Commit `feat(taste): the quiz without an account; its result is kept for the sign-in that follows`.

### Task 8: Words, docs and browser tests

**Files:**
- Modify:
  - `messages/en.json` and `messages/cs.json`. Change `home_note` to "Free to use. Your plans are kept in your account, on every device." / "Zdarma. Plány máte v účtu, na každém zařízení.";
  - `CLAUDE.md`: the Status lines "Phase 1 is local-first…" and "An account is optional", the "Projects (src/features/projects)" and "Cloud projects" and "Sync in the interface" bullets, the "Account" bullet, and the quiz entry points;
  - `e2e/fixtures.ts`: an option `account: 'signed-out' | 'signed-in'`, default `'signed-out'`. Signed in answers `get-session` with `{ user: { id: 'user-1', name: 'Ann', email: 'ann@example.com' }, session: {} }` and `/api/taste` with no profile;
  - every spec that opens `/editor` or `/projects` signed out (align, build-label, editor-details, editor, history, items, locks, openings, outdoor, polygon-rooms, products, projects, rooms, schema-v4, structures, underlay, view3d, walls-b, walls, main-scenario, and the two `catalogue-panel` tests at lines 177 and 202) gets `test.use({ account: 'signed-in' })`. Where a spec has its own `signIn`, that stays;
  - `account.spec.ts` line 278 ("without the service the planner is not affected"): with no remembered account, the welcome shows.
- Create: `e2e/projects-account.spec.ts`. With `fakeAuth`-style routes, a spec where the server function for projects is unreachable (it answers signed-out on the dev server):
  1. sign in;
  2. create a project and rename it "Karlín";
  3. sign out. The dialog lists "Karlín"; choose "Sign out and keep them here";
  4. `/projects` shows the welcome, and the project's direct address `/projects/<id>` shows the welcome too;
  5. sign in again: "Karlín" is listed and opens.

  A second test: another account signs in in between and does not see "Karlín".

- [ ] **Step 1:** Write `projects-account.spec.ts`. Run `pnpm exec playwright test e2e/projects-account.spec.ts --project=chromium` — expected FAIL before Tasks 4–5 are in place, PASS after.
- [ ] **Step 2:** Change the fixtures and specs. Run the whole e2e suite in Chromium, then `E2E_PORT=3111 CI=1` in WebKit and Firefox on a production build — expected PASS.
- [ ] **Step 3:** Update the docs and the home words.
- [ ] **Step 4:** Run `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` — expected PASS.
- [ ] **Step 5:** Commit `docs: projects live in an account` and `test(e2e): editor tests sign in; a project leaves with its account and comes back with it`.
