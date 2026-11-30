# Projects under an account, part 2 (the screens) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The screens of the first visit look like the chosen mockups:
- the home page as one stage with six steps (home B);
- the welcome for a signed-out visitor;
- the first sign-in with "Create your first project" and the "Getting started" list;
- the sign-out and move dialogs.

**Architecture:**
- The home page stays prerendered: its stepper is a client component with no session in its first HTML.
- The "Getting started" list reads its ticks from what exists (the taste profile, the account's projects, their items and products) plus two flags in `account_settings` (`getting_started_dismissed`, `chose_from_catalogue`), reached through a new `/api/account/getting-started` route.
- The dialogs keep their logic from part 1 and only change their markup.

**Tech Stack:** TanStack Start, React, Tailwind v4 + shadcn/ui, Drizzle (one migration), Paraglide, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-projects-under-account-design.md` ("Welcome and the steps"). Mockups: https://claude.ai/artifact/YAToYXQeybQvbkoLA3hFzD, the owner chose `HomeStepper.dc.html` (home B), plus `Welcome.dc.html`, `ProjectsStart.dc.html`, `SignOutDialog.dc.html` and `MoveProjects.dc.html`. Their markup is in the session scratchpad copy `firstvisit/project/*.dc.html`; read the artifact with the Artifact tool's `read_file` if that copy is gone.

## Global Constraints

- `docs/DESIGN.md` wins over the mockups where they differ: Inter, `#f6f5f4` ground, white cards, blue `#0075de` for the one primary action, 1px hairlines, 8/12 px radii. The mockups already follow it.
- Motion: `transform` and `opacity` only, 150–400 ms. The stepper advances every 4 s, stops when the person picks a step, and does not move under reduced motion.
- Pictures are inline SVG components with a fixed size (no layout shift), `aria-hidden` when decorative, `role="img"` with an `aria-label` otherwise.
- Every key in en and cs; few words per step (the owner: "almost no text").
- One component per file; state in hooks; pure helpers tested.
- The migration is applied to production only with the owner's "yes", right before the deploy.
- Git flow: branch `feat/first-visit` from `dev`.

## Review Focus

1. The prerendered home page: the stepper's first HTML must equal the client's first render (no hydration mismatch), and nothing on it reads the session.
2. Keyboard and screen reader on the stepper: the six steps are buttons with `aria-current="step"` on the active one; the auto-advance must not steal focus or announce itself every 4 s.
3. "Getting started" for an account with many projects: ticks are worked out without loading every plan more than once per page.
4. A flag write that fails (offline): the list still shows, and the tick does not flip back and forth.
5. Narrow screens (400 px): the stepper stacks (the list above the stage), the welcome strip wraps to two rows of three.

---

### Task 1: The home page as one stage with six steps

**Files:**
- Create in `src/features/home/`:
  - `HomeStepper.tsx`;
  - `useStepper.ts`;
  - `stepper.ts` and `stepper.test.ts` (pure: the next step and when to stop advancing);
  - one file per picture under `src/features/home/pictures/`: `StylePicture`, `AccountPicture`, `PlanPicture`, `FurniturePicture`, `ProductPicture`, `CataloguePicture`.
- Modify: `src/routes/index.tsx`, `messages/en.json`, `messages/cs.json`.

**Interfaces:**
- Produces:
  - `nextStep(step: number, count: number): number`;
  - `useStepper(count: number, intervalMs = 4000)` returns `{ step, pick(step) }`. It stops after a pick, and does not run under `prefers-reduced-motion`.

- [ ] **Step 1:** Write the tests of `stepper.ts`: it wraps from 6 to 1, and a pick stops the advance. Run `pnpm exec vitest run src/features/home`. Expected: FAIL.
- [ ] **Step 2:** Implement the stepper and the pictures. Follow `HomeStepper.dc.html`: the heading, the list of six numbered steps (only the active one shows its line), the stage with the picture and a progress bar, "Start with your style" (to `/style`) and "I have an account" (to `/account`). The home page keeps its title and language switch.
- [ ] **Step 3:** Run the tests. Expected: PASS. Then run `pnpm build` and check that `/` and `/cs` are still prerendered.
- [ ] **Step 4:** Add an e2e test in `e2e/home.spec.ts`:
  - the six steps are buttons;
  - a click shows that step's line and picture;
  - under reduced motion the active step does not change by itself within 5 s.
- [ ] **Step 5:** Commit `feat(home): the first visit as one stage with six steps`.

### Task 2: The welcome for a signed-out visitor

**Files:**
- Modify: `src/features/projects/components/SignedOutWelcome.tsx`.
- Create: `WelcomeSteps.tsx` (the six-icon strip).
- Modify the account page to accept `mode=sign-up` (`src/routes/account.tsx` validation, `AccountScreen` / `ModeSwitch` initial mode). Its test goes in `nextPath` or a new `accountMode.test.ts`.

**Interfaces:**
- Produces: `/account?mode=sign-up&next=…` opens on "Create account".

- [ ] **Step 1:** Write a unit test for reading `mode` (unknown values fall back to sign-in). Run it. Expected: FAIL.
- [ ] **Step 2:** Implement, following `Welcome.dc.html`:
  - heading "Your projects live in your account" and one line;
  - the strip of six steps, the first two marked as where to start;
  - "Create account" (primary, `mode=sign-up`), "Sign in", and "Take the style quiz first" (to `/style?next=…`).
- [ ] **Step 3:** Run the tests. Expected: PASS. Update `e2e/projects-account.spec.ts` if it reads the welcome's words.
- [ ] **Step 4:** Commit `feat(projects): the welcome shows the way in six steps`.

### Task 3: Getting started, and the first project

**Files:**
- Modify: `src/db/schema.ts` (`account_settings`: `catalogue_market` nullable; `getting_started_dismissed boolean not null default false`; `chose_from_catalogue boolean not null default false`). Generate with `pnpm db:generate`.
- Create:
  - `src/server/account/gettingStarted.ts`, its tests, and the route `src/routes/api/account_.getting-started.ts`;
  - `src/features/projects/gettingStarted.ts` (pure: the five ticks from their inputs) and its test;
  - `useGettingStarted.ts`;
  - `components/GettingStarted.tsx`;
  - `components/FirstProject.tsx` (the empty state with the furnishing animation).
- Modify:
  - `src/server/catalogue/settings.ts`: `getCatalogueMarket` with a null column, and `setCatalogueMarket` upserting only its column;
  - `ProjectsMain.tsx`;
  - `src/features/editor/state/catalogueSlice.ts` callers (the panel's "Choose" and `/catalog`'s "Put on a plan" set `chose_from_catalogue` through the hook's `markChoseFromCatalogue`, fire-and-forget);
  - the account export (`accountExport.ts`) and `closeAccount` (the settings row already goes with `removeSettings`).

**Interfaces:**
- Produces:
  - `GET /api/account/getting-started` gives `{ status: 'ok', dismissed: boolean, choseFromCatalogue: boolean }`.
  - `PUT` takes `{ dismissed?: true, choseFromCatalogue?: true }`.

    Both are signed in, carry `x-owner-id`, check the origin for writes, accept at most 100 bytes, and answer 401/409/503/403/413 as `/api/catalogue/market` does.
  - `gettingStartedTicks(input: { hasStyle: boolean; projectCount: number; itemCount: number; productCount: number; choseFromCatalogue: boolean }): { style; project; item; product; catalogue: boolean; done: number }`.
  - The counts come from the account's owned repository: one `list()`, and each plan read once.
  - The list is hidden when dismissed or when all five are done. The next undone step is a link: the quiz, "Create a project", or the latest project.

- [ ] **Step 1:** Write the tests:
  - server, on PGlite: GET with no row gives false and false; PUT sets each flag without touching the market; a market set later keeps the flags;
  - the pure ticks.

  Run them. Expected: FAIL.
- [ ] **Step 2:** Implement and generate the migration. Do not apply it anywhere but PGlite in tests.
- [ ] **Step 3:** Build the list and the empty state following `ProjectsStart.dc.html`:
  - a progress bar with `role="progressbar"`;
  - done steps struck through, with "done" for screen readers;
  - the next step highlighted as a link;
  - close (`aria-label`).
- [ ] **Step 4:** Run `pnpm exec vitest run src` and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(projects): getting started, and a first project to create`.

### Task 4: The two dialogs

**Files:**
- Modify: `src/features/account/components/SignOutDialog.tsx` and `src/features/projects/components/MoveProjectsDialog.tsx`, following `SignOutDialog.dc.html` and `MoveProjects.dc.html`. Use the existing `PlanThumbnail` for each project and show its last change.

- [ ] **Step 1:** Restyle both dialogs. Keep the buttons' names and roles, so the e2e tests stay valid.
- [ ] **Step 2:** Run `pnpm exec playwright test e2e/projects-account.spec.ts --project=chromium`. Expected: PASS.
- [ ] **Step 3:** Commit `feat(account): the sign-out and move dialogs show each project`.

### Task 5: Docs and the whole check

- [ ] **Step 1:** Update `CLAUDE.md`: the home page and the getting-started list in the Projects and Account bullets, the new route, and the migration in the catalogue settings line.
- [ ] **Step 2:** Run the full check:
  - `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`;
  - Chromium e2e;
  - `pnpm build`, then `E2E_PORT=3111 CI=1` in Firefox and WebKit.

  Expected: all PASS.
- [ ] **Step 3:** Commit `docs: the first visit`.
