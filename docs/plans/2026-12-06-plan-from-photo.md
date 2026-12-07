# Plan from a photo or PDF (Claude API): idea, decisions, implementation plan

Status: decided 2026-12-06, nothing built. First step: the measurement (S0), no product code before the owner has seen its numbers.
Decision log: `docs/PLAN.md`, 2026-12-06. Earlier context: `docs/reviews/2026-11-13-manual-testing.md` item 9 (a draft in the same editor; calibration stays).

## What and why

A person uploads a picture or a PDF of their flat's plan (a developer's brochure, an architect's drawing, a phone photo of a paper plan)
and gets a **draft plan** in the editor: rooms, walls, doors, windows, room kinds, at the right scale, over the same picture as the underlay.
They check it and fix it with the normal tools. It replaces the slowest first step (tracing by hand). Competitors have it
(Planner 5D, RoomSketcher, Planoplan), so a paid product is expected to have it.

Later a paid-subscription feature. For now a free beta that people **request**; the owner approves each request in the admin panel
and the account gets a fixed number of generations.

## Owner's decisions (2026-12-06)

- Input: images (PNG, JPG, WebP) **and PDF** from the start.
- Where the draft goes: into the current project if it is empty, otherwise into a new project. Never over existing work.
- Flow: when a person with access creates a project, the first step offers "Start from your plan (picture or PDF)"; drawing by hand stays one click away.
  The same entry is also in the editor for an empty project.
- Limit: **5 generations per approval, every attempt counts**, successful or not. (Claude's reading, for the owner to confirm in S1:
  an attempt that never reached the model, because our server failed or the model service was unavailable before it started, is not counted.)
- Only **confirmed** accounts can request access.
- Budget: **100 USD per month in total, including our own test runs.** The Console organisation limit is 100 USD (emails at 50 and 80);
  the API keys are in the Console workspace `moveinly` (region US).
- Measurement on **10 real plans** the owner provides (from architecture students of a Greek university: real cases, and maybe the first interested users).
- Model answers are kept **30 days** for checking errors, then deleted; a line in the privacy policy. Pictures and tiles are not kept on our server: they go to Anthropic in the request (S2, clarified 2026-12-07).
- UX: very friendly and clear at every stage (upload, checks, reading, result), so the person feels safe and sees progress.

## Facts that shape the design (Claude API docs, checked 2026-12-06)

- Prices per million tokens: Opus 5.5 4 / 20 USD, Sonnet 5.5 2 / 10, Haiku 5.5 0.10 / 0.50 (input / output).
- Images: JPEG, PNG, GIF, WebP; up to 8000 x 8000 px and 10 MB; models from Claude 4.7 on read up to 2,576 px on the long edge (up to 4,784 image tokens);
  larger pictures are scaled down. A picture can be sent inline (base64), **by URL**, or by Files API id.
- PDF: a `document` block (URL, base64 or file id); each page goes in as a picture (at most 1,568 image tokens, so lower resolution than a single image)
  **plus the page's extracted text**. For a vector PDF that text can hold the exact dimension numbers.
- Structured outputs: `output_config.format` with a JSON schema; every object needs `additionalProperties: false`; refusals and `max_tokens`
  can still break the schema, so check `stop_reason`.
- Rough cost of one generation (about 8-10k tokens in, 5-15k out): Opus 0.10-0.30 USD, Sonnet 0.05-0.15 USD. 5 generations: at most about 1.5 USD per person.

## Main technical risk: exact geometry

Models read text on a plan well (dimension numbers, room names, areas such as "18,2 m²") and get the topology right (which rooms, which walls they share,
where doors and windows are), but pixel coordinates of corners are approximate. So:

1. The model returns an **intermediate JSON** (our own small schema), never our plan document: rooms with approximate polygons in image pixels,
   room names and kinds, stated areas, openings (door, window, passage) with the rooms on both sides, every dimension label with the segment it measures,
   and flags (not a plan, several plans, unreadable, warnings).
2. **Our code** (pure functions in `src/domain`, with tests) turns it into a plan: scale from the dimension labels (or the calibration step from M3),
   walls made orthogonal where they are close to it, shared walls snapped together, sides fitted to the labels, room areas compared with the stated ones,
   openings placed on their walls, then plan v7 through `parsePlan` and `repairPlan`. What did not fit becomes a **warning** shown to the person
   ("Kitchen: 7.9 m² here, 7.3 m² on the plan").
3. The measurement (S0) decides how much each step is worth and which model reads best.

## Constraints of our platform

- Workers free plan: 10 ms CPU per request. Waiting for the model is not CPU, but moving a 2-10 MB picture through the Worker as base64 is risky.
  Preferred: the picture is already in our storage (it is the project's underlay, Neon object storage), and the Worker gives the API a short-lived
  **signed URL** (aws4fetch query signing, about 10 minutes). Verify that Neon object storage accepts query-signed GET URLs; if not, propose alternatives.
- A generation takes 20-90 s. The Worker streams the model's answer to the browser (pass-through, cheap) and keeps a copy to store the result,
  so a closed tab or a dropped connection does not lose it; the browser can fetch the result by generation id. Verify how long a Worker may keep
  reading after the client is gone (`waitUntil`); if the result is lost anyway, the attempt is given back automatically.
- No test may call the real API: e2e answers the server function with recorded answers (like `e2e/fixtures.ts` does for auth).
- The repository is public: **the 10 plans must never be committed.** They live outside the repo (for example `~/moveinly-plan-dataset/`);
  scripts take the path as an argument. Their recorded model answers are not committed either; only anonymised numbers go into reports.

## Corner cases (each needs a behaviour and, where it is logic, a test)

Input:
- Not a plan (selfie, screenshot, text): the model says so; friendly message; the attempt counts (owner's rule).
- Phone photo of paper: tilted, perspective, glare, shadows, rotated 90/180°. Rotate control before sending; perspective correction later.
- Low resolution or a very large file (over 8000 px or 10 MB): scale down in the browser before upload (long edge 2,576 px for the model).
- PDF: several pages (pick the page with thumbnails), several plans or floors on one page (the model flags it; the person crops or picks),
  encrypted PDF (clear message), scanned PDF without text, vector PDF with exact text.
- Several flats on one sheet, furniture drawn in, hatching, north arrow, legend tables.
Plan content:
- No dimension at all: the draft comes without a reliable scale; the calibration step (M3) is required before "use this draft".
- Curved or slanted walls: we have no arcs; slanted walls are kept as they are, curves become short straight pieces, with a warning.
- Mansards, two levels, stairs: one level per draft; stairs as a structure or ignored, with a warning.
- Balconies, loggias, terraces: our room kinds; cellar or storage outside the flat: left out or a separate room, flagged.
- Doors without a drawn swing: default hinge and swing; sliding doors where the symbol says so.
Model answer:
- Refusal, `max_tokens`, invalid against the schema, self-crossing rooms, rooms overlapping: repaired where it is safe, else a clear failure.
- Text in the picture trying to steer the model: no tools, strict schema, output validated; nothing in the answer is executed or shown as HTML.
Accounts and limits:
- Two tabs at once: the attempt is reserved with one atomic `UPDATE ... WHERE used < granted` before the call.
- Closed tab during the call: the result is stored and offered when the person comes back.
- Monthly budget reached (our own cap, below the Console limit, so tests still fit): "temporarily unavailable", nothing counted.
- Access revoked or account deleted mid-way; approval given while the person is offline: they see it in the app next time
  (we cannot e-mail other people until we have our own domain for Resend).
- Kill switch: a Worker variable turns the feature off without a deploy of code.
Project:
- Current project not empty: the draft goes to a new project with a clear note. Guest or local-only project: sign-in is needed anyway; the picture is uploaded first.
- After "use this draft" everything is a normal plan: undo works, the underlay stays and can be faded.
Legal:
- Anthropic becomes a new processor (US). Privacy policy (en, cs): what is sent, why, 30 days, deletion. Check and cite Anthropic's commercial terms
  (no training on API data, retention) and its Data Privacy Framework status before launch.

## UX outline (to be mocked up in S4 before code)

1. Entry: new project first step "Start from your plan" (picture or PDF, drag and drop), with "Draw it yourself" next to it; shows "4 of 5 left".
   Without access: "Request early access" (one click; optional note); status visible on /account and here.
2. Prepare: preview, rotate, crop; PDF page thumbnails. A short plain note: the file goes to our AI provider to read the plan; the reading (the model's answer) is kept 30 days, the picture is not kept on our server.
3. Reading: an honest progress view driven by the streamed answer (for example "Found 3 rooms", "Found 5 doors and 4 windows") instead of a fake bar;
   time estimate; cancel (before the model starts nothing is counted; after, it is).
4. Result: the draft over the picture, warnings listed and pointed to on the plan, "Use this draft" / "Try again (N left)" / "Draw it myself".
5. In the editor: calibration reminder when the scale is uncertain; the picture stays as the underlay.
Everything in en and cs, keyboard and screen reader friendly (progress in a live region), reduced motion respected, axe in e2e.

## Slices

- **S0 Measurement** (scripts only, no product code; key `moveinly-measure` in a git-ignored env file, never printed).
  Dataset: the owner's 10 plans outside the repo. Ground truth: the executor traces each plan in our editor; the owner spot-checks 3.
  Variants: Haiku 5.5, Sonnet 5.5, Opus 5.5; with and without extended thinking; picture vs PDF page vs both; 2 prompt versions.
  Metrics per plan: rooms found / missed / extra, room polygon overlap with ground truth after scaling, area error against the stated area,
  doors and windows found / missed, scale error, valid-after-conversion rate, cost, time. Spend cap for S0: 15 USD.
  Output: `docs/reviews/<date>-plan-recognition-measure.md` with a recommendation (model, input form, prompt) and 2-3 options.
- **S1 Access**: tables (requests, grants, generations with model, tokens, cost, status, result reference, timestamps), migration after a Neon snapshot
  and the owner's yes; request button (confirmed accounts only); `/admin/ai-requests` (approve with a number, default 5; reject; add more; revoke;
  month's spend); e-mail to the owner on a new request (Resend); status in the app.
- **S2 Generation backend**: server function: session, confirmed, grant, our monthly cap, kill switch, atomic reservation; signed URL;
  Messages API call with streaming and structured output (plain `fetch` plus Zod, no SDK unless there is a reason);
  stored result; error mapping; nightly deletion after 30 days (the existing cleanup job).
- **S3 Conversion** (pure domain code, tests first): intermediate JSON to plan v7 with warnings; fixtures from S0 answers kept outside the repo,
  plus small synthetic fixtures in the repo.
- **S4 UX**: mockups first (owner chooses), then the flow above; PDF page rendering in the browser (a dependency decision with options,
  for example pdf.js loaded lazily only for PDFs); e2e with recorded answers; axe.
- **S5 Legal and docs**: privacy policy en/cs, CLAUDE.md, PLAN.md.
- **S6 Owner review on preview**: the owner requests and approves himself, runs 2-3 plans; then production.

Each slice: plan with questions to the owner first (2-3 options each), then code; own branch from `dev`; full e2e and green CI before `dev`;
production only after the owner's yes.
