# Night of 2026-12-11/12: decisions taken without the owner

The owner's plan for the night: (1) the backup into `dev`; (2) pack 6-12 of "Plan from a picture" into `dev`; (3) these rules; (4) a mobile audit with no code changes. Nothing went to `main`, nothing was deployed, no dashboard or secret was touched, no migration was run.

## 1. Weekly backup

- Merged into `dev` (`39d0326`) after the whole e2e suite in Chromium (439 passed) and CI on the branch in all three browsers (run 48891855660). Not deployed; the owner's dashboard steps are in `docs/backup.md`.
- The repository variable `BACKUP_AGE_RECIPIENT` on GitHub is no longer read (the public key is in `workers/backup/wrangler.jsonc`); left in place for the owner to delete.

## 2. Pack 6-12

Split into two branches worked on in parallel: the page and editor (`feat/plan-pack-ui`) and the draft's conversion and the prompt (`feat/plan-pack-draft`); both join in `feat/plan-pack-6-12`.

### Held: the conversion and the prompt are NOT in `dev`

- The regression run of the new prompt (stage 6) failed the bar: cover 89 %, openings found 86 % (bar 95 % / 90 %), because one plan (n1) came out in a frame scaled 0.89. Without n1: cover 95 %, openings 95 %. Repeats tied it to a new line asking for the scale's readings; that line was taken out, and n1 then came right 3 times out of 3 (stage 8).
- A full run of the prompt as it now stands has not been done: about 2.1 USD, and tonight's 5 USD cap had 1.34 USD left. The standing rule (the regression set) is that a prompt change reaches `main` only after a full run holds the bar; `dev` goes to `main` with the backup's release, so the branch stays out of `dev` until then.
- So `feat/plan-pack-draft` (9 commits, unit 3208 passed, whole Chromium e2e 439 passed) waits for the owner's "yes" on about 2.1 USD for the full run. If the bar holds: merge it into `feat/plan-pack-6-12`, the whole e2e, `dev`.
- Door direction there: both parts right on 85 % of doors (stage 6) against 26-29 % with today's defaults. A proposal for turning a door with a click on the Check step is in `docs/reviews/2026-12-06-plan-recognition-measure.md` (not built).
- Its own decisions (by the executor of that half, accepted): camelCase fields `opensInto`, `hingeEnd`, `leaves` and a room `id`, nullable so old answers parse; a door with no direction keeps the default and is counted in the warning `door-direction`; a door over 1100 mm becomes sliding only when the scale is known (without a scale 8 doors turned sliding wrongly); no double leaf (the plan schema has none; no schema bump at night); "which numbers disagree" is built only from the draft's numbers, never the model's words; each outer face takes the thickness drawn outside it up to the outline (200-600 mm), which gives n5 about 300 mm on two sides but still about 510 mm on the other two, where the sheet itself draws 57 px (the owner's 31-35 cm is not confirmed there); outer faces less than 150 mm apart across and 700 mm along are put on one line; the locale is sent with the request and the prompt asks for the notes in it.

### Merged: the page and the editor

- Crop corners and drawing a new frame: a drag that starts outside the crop draws a new one (anywhere while the crop is the whole picture); under 2 % on both axes it is a click. Corners are focusable buttons (ARIA has no two-axis slider) whose names carry the position.
- The tab's title reuses the steps' headings (no new keys); a PDF's page choice counts as step 2.
- "Draw it yourself" gets a small still drawing (`DrawPicture`) rather than a shorter card, so both cards stand even.
- Reading captions by phase and time; the sweep counts as a loading indicator (allowed past 5 s by `docs/DESIGN.md`), transform only, none under reduced motion.
- E-mails in the owner's pages break only before the "@" (no truncation, so the whole address stays readable); also in the feedback list.
- Safari pinch: at most ×2 a step; a pinch over a scrolling panel list is left to the page, like the wheel.
- "Width on plan" of the shown part; also refused past 500 m for the whole image, the calibration's rule, so a narrow crop cannot push coordinates past the schema's limit.

## 3. Mobile audit

- Run on its own branch (`docs/mobile-audit`), findings and screenshots only: `docs/reviews/2026-12-12-mobile-audit.md`. The screenshot script (`scripts/screenshots/mobile.shots.ts`, `mobile.config.ts`) is committed as tooling; it changes no app code. No fix was started.

## Money

Regression tonight: 3.66 USD (stage 6 2.12, stage 7 0.70, stage 8 0.84); the ledger went from 18.65 to 22.31 USD. The cap was 5 USD.

## Waiting for the owner's "yes"

1. About 2.1 USD for the full regression run of pack 6-12's prompt, then `feat/plan-pack-draft` into `dev`.
2. The backup: the dashboard steps of `docs/backup.md`, then `dev` into `main`, the site's deploy (the privacy policy) and `pnpm backup:deploy`, the test mail, the first run, the restore check.
3. Which mobile findings to fix, and in what order.
