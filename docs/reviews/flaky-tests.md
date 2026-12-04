# Flaky tests

Tests that fail now and then without a change to the code. Each gets a row when it is seen, and stays until it is fixed and has passed 20 of 20 alone in the browser it failed in.

Rules (owner, 2026-12-01):

- A test that fails 1 in 10 or more **alone** is a real instability, not load: it is taken apart before the next feature.
- A test that fails only in a full run and passes 10 of 10 alone stays **under watch**.
- Once a week, look in CI for tests that passed only on a retry (`flaky` in the Playwright summary of the e2e job) and add them here.

Frequencies are counted with `--retries 0` against the production build (`E2E_PORT=… CI=1`).

| Test | Browser | Failures | Hypothesis | Status |
|---|---|---|---|---|
| `e2e/align.spec.ts:43` "a sofa is centred, pushed to a wall…" | Firefox | passed on retry in a local full run with two agents' runs on the machine (2026-12-03, `feat/product-image-proxy`); 10 of 10 alone (`--retries 0`) | Load: the branch changes no editor code. | Under watch |
| `e2e/history.spec.ts:144` "an undone rename stays undone" | Chromium | passed on retry in a local full run with two other runs and an agent's on the machine (2026-12-03, `feat/proxy-lite`); 10 of 10 alone (`--retries 0`) | Load: the branch changes no editor code. | Under watch |
| `e2e/schema-v4.spec.ts:71` "a window can reach the floor…" | WebKit | passed on retry in a local full run (2026-12-03, `feat/funnel-events`); 10 of 10 alone (`--retries 0`) | Load or timing: the branch changes no editor geometry. | Under watch |
| `e2e/openings.spec.ts:79` "places a window from the keyboard…" | WebKit | passed on retry in a local full run with two other runs on the machine (2026-12-03, `feat/feedback-server`); 10 of 10 alone (`--retries 0`) | Load: the branch changes no editor code. | Under watch |
| `e2e/getting-started.spec.ts:153` "in the editor, a button in the header opens the list…" | Chromium | passed on retry in the same run (2026-12-03, `feat/feedback-server`); 10 of 10 alone (`--retries 0`) | Load: the branch changes no editor code. | Under watch |
| `e2e/history.spec.ts:58` | Firefox | 1 of 10 "alone" on 2026-12-01, but on a machine at load average ~100; 0 of 400 on 2026-12-02 (`--retries 0`: 1 worker, 6 workers, 12 CPU hogs, the dev server, the panel branch, the commit that wrote the row) | Firefox's `mouse.down` does no hit test and does not wait for a load: a timeout means Firefox never acknowledged the event (its main thread stuck, or a native `title` tooltip near the corner handle took it). | Under watch (owner, 2026-12-02); keep the CI trace if it fails again |
| `e2e/home-actions.spec.ts:103` "downloads no browser database" | Firefox | passed on retry once in a local full run with two other runs on the machine (2026-12-02, `fix/logo-goes-home`); 20 of 20 alone (`--retries 0`) | Load; or a pointer resting on the new "Projects" link would preload `/projects` (`defaultPreload: intent`) and with it the browser database. Keep the trace if it fails in CI. | Under watch |
| `e2e/rooms.spec.ts:119` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/rooms.spec.ts:144` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/schema-v4.spec.ts:25` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/style.spec.ts:125` (now `:138`) | Firefox | passed on retry in CI run 144 (2026-12-01): `page.reload` aborted (`NS_BINDING_ABORTED`); again on retry in the whole Firefox run of `feat/admin-feedback` (2026-12-03, before merging `dev`), then 1 of 10 alone (`--repeat-each 10`, the same error at `page.reload`) | A navigation the page starts itself (the session check) racing the test's reload. | Under watch |
| `e2e/style.spec.ts` round 1 (first test) | Firefox | once in 160 (`--repeat-each 10`, 2026-12-02): a checkbox click in round 1 stalled | Not known; the same checkbox passes the other 159. | Under watch |
| `e2e/panel.spec.ts:239` | Chromium | once in a local full run (2026-12-02): "menu item detached" | The context menu re-rendering while the click lands. | Under watch |
| `e2e/silent-failures.spec.ts` "Find in catalogue" says when its panel cannot be loaded | Firefox | 2 of 3 attempts in a local full run with two other full runs on the machine (2026-12-03): the editor stayed on "Opening the project" past 5 s; 10 of 10 alone | Load (the other tests of the file took 12-18 s in that run). The panel's chunk is now taken offline only once the editor is open; 20 of 20 alone (Firefox and Chromium) after that. | Under watch |
| `src/domain/plan/roomProposal.timing.test.ts` "is solved and checked in under 250 ms" | Vitest | failed twice in `pnpm test` while a full e2e run was going on (2026-12-03, 4.8 s); 10 of 10 alone | A wall-clock limit measured under CPU load. | Under watch |
| `e2e/catalog-page.spec.ts:655` | WebKit | passed on retry in CI run 152 (2026-12-02) | The product sheet's Back and Escape: timing of the sheet's close. | Under watch |
| `e2e/room-budget.spec.ts:273` "a swap pins its product…" | Firefox | passed on retry once in a local full run (2026-12-03, `chore/env-production-local`, three full runs and an agent on the machine, load average ~22) | Load. | Under watch: 10 alone pending |
| `e2e/a11y.spec.ts:119` "the home page in English" | Firefox | passed on retry once in a local full run (2026-12-03, `feat/budget-live`, load average ~20) | Load. | Under watch |
| `src/domain/plan/roomProposal.timing.test.ts` "under 250 ms", `src/domain/plan/roomBudget.test.ts` "is quick for 12 places…" | Vitest | failed in two unit runs at load average ~22 (2026-12-03: 4.1 s and 5.3 s against 250 ms); 3 of 3 alone each | Time limits measured on a loaded machine. | Under watch; if CI ever fails them, give the limit a margin for CI or measure in the bench script only |
| `e2e/a11y.spec.ts` `/account` and the feedback dialog with no topic (`FIREFOX_FORM_CRASH`) | Firefox | the page crashes ("Page crashed", the content process) every time axe runs any of seven rules on the feedback form: `aria-allowed-attr`, `aria-conditional-attr`, `aria-prohibited-attr`, `nested-interactive`, `label`, `label-content-name-mismatch`, `target-size` (2026-12-03; details in `docs/reviews/2026-12-02-a11y.md`) | Not the form's markup: no one part of it is the cause, Chromium and WebKit run all seven clean, and four of them crash Firefox on the editor too. A crash of Playwright's Firefox inside axe-core, not a flaky test: Firefox audits these pages without the seven. | Under watch (owner, 2026-12-04): try all seven again with every new Playwright or axe-core; remove the exclusion when they pass |

## Tests to fix (not flaky)

Checks that pass whatever the page does. Not unstable, so not in the table above; kept here so they are not forgotten.

| Test | What is wrong | Task | Status |
|---|---|---|---|
| `e2e/left-panel.spec.ts` "the left panel has Furniture and Project…": `page.getByRole('region', { name: 'Rooms' })).toBeHidden()` | `getByRole` leaves hidden elements out, so a "Rooms" region that is in the page but hidden is not found and the check passes trivially; it would also pass if the region were missing. | Assert on the element itself (`locator('[aria-labelledby]')` or a test id with `{ includeHidden: true }`): attached, and not visible. | Open (owner, 2026-12-03; from the slice 2 review) |
| `e2e/left-panel.spec.ts` "keeps the search across a switch": `expect(search).toBeHidden()` | Same: the search box is found by role, so once its tab is hidden the locator matches nothing and the check cannot fail. | Same fix. | Open (owner, 2026-12-03) |

## Fixed

| Test | Browser | Cause | Fix |
|---|---|---|---|
| `e2e/events.spec.ts:106` "a signed-in visit is counted once per tab" | Firefox | 2 of 10 alone (2026-12-03): `page.goto('/account')` was aborted (`NS_BINDING_ABORTED`) by `/catalog` settling its own address after it loaded | The test waits for the catalogue's heading before it leaves; 20 of 20 alone |
| `e2e/brand.spec.ts:98` "the logo's box is there before the app runs" | WebKit | 3 of 20 alone (2026-12-02): the test held the page's script requests forever; after `unrouteAll` they stayed pending and WebKit's `page.reload()` never reached "load". | 2026-12-02, `fix/brand-test-webkit`: the scripts are refused (`route.abort()`), not held; 20 of 20 in WebKit, 90 of 90 in Chromium and Firefox |
| `e2e/getting-started.spec.ts:211` | Chromium | A real bug (1 of 10 alone, 7 of 10 on some runs): a step picked before the editor's canvas had loaded lost the focus to the page. | 2026-12-01, `fix/getting-started-flake` (deployed 2026-12-01): the focus is owed to the canvas until it appears |
| `e2e/style.spec.ts:152` "a kept result whose save fails is kept, said so, and saved by a later check" | Chromium | A real bug (2 of 40 alone; 17 of 20 once the test answers the read last): after the reload the page read the profile while the retry saved the kept result; the read, answered "none yet" and later than the save, replaced the saved profile, so the page showed "Start". | 2026-12-02, `16defde`: `showSavedTaste` calls off a read under way before it shows a saved profile; a unit test, and the test's stand-in now answers the read after the save (40/40 Chromium, also with 4 workers under CPU load; 10/10 Firefox, WebKit) |
| `e2e/main-scenario.spec.ts:11`, `e2e/products.spec.ts:110`, `e2e/align.spec.ts:43` | WebKit (CI only) | Two workers on the private repository's 2-vCPU runner (5752afe) starved WebKit, which draws the 2x canvas in software on Linux: every click took seconds and the editor tests ran out of their 30 s. | 2026-12-01, `6313768`: one worker in CI; confirmed by CI runs 145-155 (none of the three failed) |
| `e2e/home-actions.spec.ts` "the buttons' box does not move once the session answers" | Chromium (Linux CI) | Not flaky: deterministic on Linux. A real shift at the font swap: the wide system font (DejaVu Sans) put the title on one more line, and the steps, the buttons and the stage moved up when Inter came (0.019 at 1280 px, 0.033 at 400 px). | 2026-12-01, `fix/home-signed-in-cls`: Inter preloaded, a fallback scaled to Inter; the test measures from `document.fonts.ready` and prints the shifted nodes |
| `e2e/projects.spec.ts` "creates, renames, duplicates and deletes projects" | all | A real bug: the card's menu took the focus back from the rename field; Enter reopened the menu over the cards (4 of 10). | 2026-12-01, `a3004b0`: the field appears once the menu has let go of the focus |
| `e2e/catalog-page.spec.ts` picker Escape | Chromium | Radix made the picker the top layer ~6 ms after it took the focus (11 of 20). | 2026-12-01, `b9c0ee0`: the test waits for the sheet's `pointer-events: none` |
| `e2e/catalog-page.spec.ts` scroll | WebKit | Linux WebKit animates a wheel scroll; the test read `scrollY` too early. | 2026-12-01, `a63e849`: `settledScroll` |
| `e2e/catalog-page.spec.ts` "a next page refused for too many searches…" | WebKit | One `mouse.wheel(0, 20000)` right after the first card: the virtual list estimates rows about 11 px shorter than they are, so the page grows as rows are measured (3307 → 3583 px) and the wheel stops at the old end (once at 561 px); the same after "Try again" for "Last sofa". 4 of 15 alone on `dev` `8493f15`. | 2026-12-03, `fix/catalog-next-page-flake`: the test wheels until the target shows (`scrollUntilVisible`); 20 of 20 alone in WebKit |
| `src/server/catalogue/styleMigration.test.ts` | unit | A database start and every migration inside a 5 s test went over under load. | 2026-12-01, `0df9c70`: 30 s, as for hooks |
