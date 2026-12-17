# The Worker's cold start

2026-12-17, branch `perf/worker-cold-start`, not merged. On production the first request to a new copy of the Worker takes
80–130 ms of CPU (the free plan allows 10 ms a request; the median is 8 ms).

## What is loaded

| | files | JS |
|---|---|---|
| At the Worker's start | 18 | 1 739 KiB |
| On the first request (TanStack Start imports the app's pages and API routes then) | 7 more | about 650 KiB |

At the start the biggest single cost is Neon's driver: it carries a whole Postgres client and takes 8 of 17 ms.
pdf.js, three.js and Konva are not in the Worker.

## Measured

`node scripts/bench/cold-start.mjs` (after `CLOUDFLARE_ENV=preview pnpm build`): a fresh copy of the Worker in the local
Workers runtime each time, CPU time from V8's profiler, medians of 11 to 15 copies. This computer is several times faster than
Cloudflare's, so only the ratios mean something.

| | before | after |
|---|---|---|
| First request, `/projects` | 26.6–30.7 ms | 18.8 ms (about -35 %) |
| First request, an API route | 11.1 ms | 4.6 ms (-59 %) |
| Second request, `/projects` | 5.5 ms | 5.2 ms |
| The start itself | 17.0–18.4 ms | 26.8 ms |

## 1. Load the app with the Worker: built

`src/server.ts` imports `./router` and makes the first call of `cn` itself. The work does not disappear, it moves from the first
request to the start, which has a limit of its own (1 second). Cloudflare's page on limits does not say whether the start is also
counted in the first request. If it is, the sum is the same as before, so nothing is lost.

The guard against a visitor who leaves mid-load (`holdAnswer.ts`) is still needed: the first request goes on loading two small files
of TanStack Start, and each page its own code. `e2e/cut-request.spec.ts` now slows those down; without the guard it fails.

Checked: the whole browser suite; the built Worker starts and answers pages, the API and 404; `wrangler check startup` finds 33 ms of work at the start.
To check on the preview: the CPU time of first requests in Metrics before and after.

## 2. The app's screens as files: proposed, the largest win

`/projects`, `/editor`, `/catalog`, `/style`, `/account` could be built as files, as the home page is. Serving a file took 1.0 ms
on a first request and almost nothing on the next, against 18.8 and 5.2 ms. Their first HTML seems not to depend on the session
(the session is read in the browser), which must be checked screen by screen. Also to settle: `/projects/<id>` (one file for all),
`noindex` and 404 from the Worker, the address's parameters (`/catalog?...` is drawn by the browser then).
About a day, with e2e. **My recommendation for after the release.**

## 3. A small client in place of Neon's driver: not now

Takes about 8 ms off the start, nothing off the first request. We would own a part that talks to the database. Loading the driver only
when it is needed would move those 8 ms into the first API request, which is worse.

Also possible: Workers Paid (5 USD a month) raises the limit of CPU and leaves the time as it is.
Asking the site for a page on a schedule does not help: it warms one copy in one data centre.
