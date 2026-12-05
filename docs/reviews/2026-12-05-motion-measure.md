# Motion M4: lab measurement before and after (2026-12-05)

The plan (`docs/plans/2026-12-04-motion-and-first-impression.md`, "Measurement") asks for Core Web Vitals before and after
on the home page and the editor (LCP; INP < 200 ms; CLS < 0.1) and the home page's JS size. This is the lab half.
The funnel half (weeks before and after in `product_events`) can start only once M2 and M3 reach production.

## How it was measured

`scripts/measure/` (Playwright, Chromium, not part of the e2e suite; the command is in `CLAUDE.md`):
- each page loaded cold 7 times with the CPU 4x slower and Lighthouse's slow 4G (150 ms, 1.6 Mbit/s down), motion allowed;
- LCP and CLS from the page's own `PerformanceObserver`, INP as the longest event of one real interaction
  (a step picked on the home page; `R`, `Enter` (a room added) in the editor on the large test flat, `largeApartment()`);
- JS: what the page loaded (decoded bytes) and those files gzipped from `dist`; the median of the runs is reported, every run is in the JSON;
- "before" is `origin/main` (`3034d40`, production: motion M0 only, no M1-M3) built locally; "after" is `dev` with M1, M2 and M3 (`41e210e`), so the differences below are all three slices together.
- `MEASURE_URL` measures a deployed site (home page only, the editor needs an account); the Web Analytics beacon is blocked, so a measurement is not a visit.

Raw results: `docs/reviews/motion-measure/*.json`.

## Results

Local production builds (`pnpm start`, uncompressed: see the finding below):

| Page | Build | LCP | CLS | INP | JS decoded | JS gzip |
| --- | --- | --- | --- | --- | --- | --- |
| Home | main | 1332 ms | 0 | 16 ms | 774 KB | 263 KB |
| Home | dev (M2 + M3) | 1468 ms | 0 | 16 ms | 791 KB | 269 KB |
| Home | dev, reduced motion | 1464 ms | 0 | 16 ms | 791 KB | 269 KB |
| Editor, large flat | main | 7444 ms | 0 | 88 ms | 1552 KB | 509 KB |
| Editor, large flat | dev (M2 + M3) | 7532 ms | 0 | 88 ms | 1569 KB | 515 KB |

The deployed sites (Cloudflare's own compression), home page:

| Site | Build | LCP | CLS | INP | JS decoded |
| --- | --- | --- | --- | --- | --- |
| moveinly.moveinly.workers.dev | main | 728 ms | 0 | 16 ms | 774 KB |
| moveinly-preview.moveinly.workers.dev | dev with M2 (`af119011`) | 728 ms | 0 | 16 ms | 791 KB |

## Reading

- **Targets hold.** CLS is 0 on both pages, before and after, also while H1 plays (the plan draws itself without moving the layout).
  INP is 16-24 ms on the home page and 80-96 ms in the editor (adding a room on a flat of 50 items, CPU 4x slower), far under 200 ms.
- **Home page, LCP.** The LCP element is the heading, before and after. Locally it comes 136 ms later after M2, the same with reduced motion,
  so it is not the animation: it is bytes. The local server sends HTML and CSS uncompressed, and the page grew by 13.5 KB of HTML
  (the plan's drawing for H1 and H2's mini-plan are in the prerendered page) and 6.6 KB of CSS (keyframes), about 100 ms at 1.6 Mbit/s.
  Compressed, the growth is 2.3 KB of HTML and 1.2 KB of CSS (gzip): on the deployed sites the two builds have the same LCP (728 ms).
- **Home page, JS.** +17 KB decoded, +6 KB gzipped (the reveal's and the sofa's components); the page's JS is loaded `async` and does not hold the first paint.
- **Editor.** +17 KB decoded, +6 KB gzipped in what the editor loads (the landing, the snap pulse, the empty pictures, the first-success cues);
  three.js and the camera's swing stay in the 3D chunk. LCP +88 ms locally, about 1%, from the same bytes uncompressed; it is the editor's
  hint line, which waits for the editor's JS (1.5 MB decoded, 0.5 MB gzipped): the editor's own weight, not motion's. Not measured here: the editor on a deployed site (it needs an account).

## Not covered, and what comes next

- The funnel's before and after (home -> editor, first item, first product, shop click): it needs M2 and M3 on production and two weeks;
  the "before" is the weeks up to the release, read on `/admin/feedback` (the funnel table).
- INP of a drag (the A3 landing and pulse while moving) and of opening 3D (A2) are not in the script: a drag is many events, and the first
  3D frame waits for three.js. Both were checked by hand and in `e2e/motion-editor.spec.ts`, not timed.
- Field data: Cloudflare Web Analytics shows LCP, INP and CLS of real visits on production; compare the week after the release with the week before.
