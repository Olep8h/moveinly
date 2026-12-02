# Flaky tests

Tests that fail now and then without a change to the code. Each gets a row when it is seen, and stays until it is fixed and has passed 20 of 20 alone in the browser it failed in.

Rules (owner, 2026-12-01):

- A test that fails 1 in 10 or more **alone** is a real instability, not load: it is taken apart before the next feature.
- A test that fails only in a full run and passes 10 of 10 alone stays **under watch**.
- Once a week, look in CI for tests that passed only on a retry (`flaky` in the Playwright summary of the e2e job) and add them here.

Frequencies are counted with `--retries 0` against the production build (`E2E_PORT=… CI=1`).

| Test | Browser | Failures | Hypothesis | Status |
|---|---|---|---|---|
| `e2e/history.spec.ts:58` | Firefox | 1 of 10 alone (2026-12-01) | `mouse.down` times out: something covers the canvas or the pointer lands before the canvas is ready. Not machine load (it fails alone). | To take apart right after the current deploys, before D1 |
| `e2e/getting-started.spec.ts:211` | Chromium | 1 of 10 alone; 5 of 20 before the fix (2026-12-01) | A real bug: a step picked before the editor's canvas has loaded lost the focus to the page. | Fixed on `fix/getting-started-flake` (the focus is owed to the canvas until it appears); closed once that branch is deployed |
| `e2e/rooms.spec.ts:119` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/rooms.spec.ts:144` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/schema-v4.spec.ts:25` | Firefox | failed once in a full run; 10 of 10 alone (2026-12-01) | Load from parallel runs on the machine. | Under watch |
| `e2e/style.spec.ts:125` | Firefox | passed on retry in CI run 144 (2026-12-01): `page.reload` aborted (`NS_BINDING_ABORTED`) | A navigation the page starts itself (the session check) racing the test's reload. | Under watch |

## Fixed

| Test | Browser | Cause | Fix |
|---|---|---|---|
| `e2e/style.spec.ts:152` "a kept result whose save fails is kept, said so, and saved by a later check" | Chromium | A real bug (2 of 40 alone; 17 of 20 once the test answers the read last): after the reload the page read the profile while the retry saved the kept result; the read, answered "none yet" and later than the save, replaced the saved profile, so the page showed "Start". | 2026-12-02, `16defde`: `showSavedTaste` calls off a read under way before it shows a saved profile; a unit test, and the test's stand-in now answers the read after the save (40/40 Chromium, also with 4 workers under CPU load; 10/10 Firefox, WebKit) |
| `e2e/main-scenario.spec.ts:11`, `e2e/products.spec.ts:110`, `e2e/align.spec.ts:43` | WebKit (CI only) | Two workers on the private repository's 2-vCPU runner (5752afe) starved WebKit, which draws the 2x canvas in software on Linux: every click took seconds and the editor tests ran out of their 30 s. | 2026-12-01, `6313768`: one worker in CI (closed once a CI run confirms it) |
| `e2e/home-actions.spec.ts` "the buttons' box does not move once the session answers" | Chromium (Linux CI) | Not flaky: deterministic on Linux. A real shift at the font swap: the wide system font (DejaVu Sans) put the title on one more line, and the steps, the buttons and the stage moved up when Inter came (0.019 at 1280 px, 0.033 at 400 px). | 2026-12-01, `fix/home-signed-in-cls`: Inter preloaded, a fallback scaled to Inter; the test measures from `document.fonts.ready` and prints the shifted nodes |
| `e2e/projects.spec.ts` "creates, renames, duplicates and deletes projects" | all | A real bug: the card's menu took the focus back from the rename field; Enter reopened the menu over the cards (4 of 10). | 2026-12-01, `a3004b0`: the field appears once the menu has let go of the focus |
| `e2e/catalog-page.spec.ts` picker Escape | Chromium | Radix made the picker the top layer ~6 ms after it took the focus (11 of 20). | 2026-12-01, `b9c0ee0`: the test waits for the sheet's `pointer-events: none` |
| `e2e/catalog-page.spec.ts` scroll | WebKit | Linux WebKit animates a wheel scroll; the test read `scrollY` too early. | 2026-12-01, `a63e849`: `settledScroll` |
| `src/server/catalogue/styleMigration.test.ts` | unit | A database start and every migration inside a 5 s test went over under load. | 2026-12-01, `0df9c70`: 30 s, as for hooks |
