# Events without cookies, for guests too: options

Stage 2 of `docs/plans/2026-12-16-first-users-feedback.md`. Status: the owner chose A2 on 2026-12-16, with one request per visit; built on
`feat/guest-events`, see "As built". The sections after it are the options as they were put to the owner.
Must be in production before paid ads and before the link goes to the realtor (owner, 2026-12-16).

## As built (2026-12-16)

- The page notes each step once, in memory, and sends all of them in **one** request when it is hidden or left
  (`navigator.sendBeacon` on `visibilitychange` and `pagehide`). Accounts' events go the same way since then; before, each was a
  request of its own. A second request in one visit happens only when the person switched away, came back and did something new.
- `POST /api/events/guest` takes `{ locale, steps }`. Limit: 20 a minute per address.
- The object keeps one entry per day, so a visit is one request to it and one written row, whatever the number of steps.
- The sums are divided by language and by "a phone or not". Steps: `GUEST_STEPS` in `src/server/events/guestSteps.ts`.
- Some visits are not counted: a content blocker may stop the request, and so may a browser that is killed or a page left before its
  scripts ran (a slow phone). So `home_viewed` is a little low; compare the steps after it with each other first.

### What a visit costs of the 100 000 requests a day

The free plan's limit is 100 000 requests to the Worker a day for the whole account (moveinly.app and the preview together), from
00:00 UTC. Files (`/assets/*`, pictures, the quiz's photos) are free and do not count. The prerendered pages do count: they go
through the Worker (`run_worker_first`).

Counted in a browser against the production build, 2026-12-16:

| Visit | Requests | Of them events | Which |
|---|---|---|---|
| Guest: the home page, left at once or after the whole demo | 3 | 1 | page, session, events |
| Guest: home page and the whole quiz | 3 | 1 | the same; the 99 other requests are files |
| Signed in: the editor opened | 7 | | page, session, 2 projects, style, getting started, plan drafts |
| Signed in: the same and 10 separate edits | 19 | 1 | about one save to the account per edit |

So events add **1 request to a guest's 2**, and 1 to a signed-in visit, where each event used to be one.

| Traffic | Requests per visit | The limit is reached at |
|---|---|---|
| Guests only, before | 2 | 50 000 visits a day |
| **Guests only, now** | **3** | **33 000 visits a day** |
| 95 guests and 5 people who plan for half an hour (assumed: 200 edits, about 210 requests each) | about 13 | about 7 500 visits a day |
| 90 guests and 10 such people | about 24 | about 4 200 visits a day |

- The events do not decide it: the editor's saves do, and after them the catalogue, where every product picture not yet in the
  browser's cache is a request too (`/api/product-image`). The 200 edits are my guess; the real number comes from Cloudflare's request chart.
- Over the limit the prerendered pages do **not** fall back to their files: Cloudflare answers paths of `run_worker_first` with 429
  ([billing of static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)), so the home page is down until
  00:00 UTC. Workers Paid (5 USD a month) is worth taking well before that: at 50 000 requests a day, that is about 2 000 visits a day with 10 % planning.
- The object has its own 100 000 requests and 100 000 written rows a day, one of each per counted visit: the Worker's limit comes first.
- Cheapest saving when it is needed: fewer saves from the editor (a longer pause before sending), not fewer events.

### Release

Cloudflare refuses a rollback to a version from before a Durable Object class was added
([rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)). So two deploys to production, each with the
owner's "yes": (1) today's `main` plus only the class, its binding and migration `v2`, which nothing calls: it becomes the version to roll
back to; (2) after a Neon snapshot and migration 0011, the release itself.

## What we want to read

For each week, how many visits reached each step, from the home page to the sign-up, and beside it how many accounts reached
each step after it. Counts only: a day, a name, a number.

- **Guests are counted as visits, accounts as people.** With nothing kept on the device, a page cannot know it was open
  yesterday, so a person who comes three times is three. Each event is sent once per page load. The funnel says
  "visits" over one half and "accounts" over the other; the step between them (`signup_started` to `signed_up`) is an
  estimate.
- A guest's path ends at the sign-up: projects need an account (see the review document). The editor's steps stay account
  events.

## Options

Facts checked on 2026-12-16.

| | A. Our endpoint, a counter in Postgres | **A2. Our endpoint, a counter in a Durable Object, sums to Postgres at night** | B. Workers Analytics Engine | C. Hosted: Umami Cloud, Plausible |
|---|---|---|---|---|
| Cost | Free, but see the risk | Free: 100 000 requests and 100 000 written rows a day | Free: 100 000 points and 10 000 queries a day | Umami: free up to 100 000 events a month, one site. Plausible: from $9 a month, funnels only in the $19 plan, no free plan |
| Data kept | As long as we like | As long as we like | Three months, so a nightly copy is needed anyway | Umami free: 6 months |
| Beside our accounts in one table | Yes | Yes | Yes, with a nightly copy and an API token | No: a second tool. Umami's free plan has no API |
| Tests without the network | Yes (PGlite) | Yes (the pattern of `PlanDraftRun`) | No local query | No |
| A new processor in the privacy policy | No | No | No | Yes |
| Risk | **Every guest wakes the database** | One more object class to look after | Our reports hang on another SQL dialect | Blocked by ad blockers; a third-party script |

**Why not plain A.** Neon's free plan gives 100 CU-hours a month; the smallest compute (0.25 CU) uses them up in 400 hours of
being awake, and it sleeps only after 5 quiet minutes. Today the home page never touches the database. If every visit wrote
a row, steady traffic from ads would keep it awake around the clock, about 180 CU-hours a month, and at 100 the database stops
**for everyone, projects included**, until the next month. In A2 guests never wake it: the nightly job, which wakes it
already, carries the day's sums over.

**Recommended: A2.**

## A2 in detail

- `POST /api/events/guest`, body `{ name, detail? }`, both from a fixed list, 256 bytes at most. Checks in this order: method, our own
  origin, the list, obvious bots by the request's user agent (read and dropped), a limit of 60 a minute per address. The
  Worker hands the event to one object (`GuestCounts`, SQLite) that adds one to `(day, name, detail, locale, phone)`.
- `locale` comes from the page's address. `phone` is worked out on the server from the header every browser sends, so our
  script reads nothing from the device for it.
- At night (`src/server/retention.ts`) finished days are copied into a new table `guest_counts` (migration 0011) as whole
  sums, so a repeated night changes nothing, and then removed from the object. The funnel reads the table plus today's object.
- The sums hold nothing about a person, so they are kept without an end, like `funnel_weeks`.
- The browser part is a second function beside `track`: never waits, never throws, once per page load and name (kept in
  memory). It stays silent when the page already knows that someone is signed in.
- The owner's own visits: the page stays silent for a signed-in owner; a private window is counted. Good enough.

### Events

| Guests (new) | Detail | Accounts | |
|---|---|---|---|
| `home_viewed` | | `signed_up`, `email_confirmed`, `quiz_done` | as today |
| `home_demo_interacted` | | `project_start_chosen` | new: picture, template, scratch |
| `home_demo_completed` | played / by hand | `template_created` | new, with stage 3 |
| `cta_clicked` | which button | `plan_picture_requested` | new |
| `quiz_started`, `quiz_done` | | `project_created`, `room_drawn`, `item_added` | as today |
| `quiz_round_done` | round | `product_added_by_link`, `product_chosen_from_catalogue`: the brief's `product_added` | as today |
| `welcome_viewed` (my addition) | which page | `shop_opened` and the rest | as today |
| `signup_started` | | | |

`welcome_viewed` is the invitation a guest meets in place of the projects or the catalogue: the likeliest place to lose people.

### The page

`/admin/feedback`, the weekly funnel: one table, weeks as rows, the guests' steps first under "Visits without an account", then the accounts' under
"Accounts", in the order of the path. A switch for all / phone / not a phone on the guests' half.

## Privacy

What the policy must add, in both languages, in the same release: we count steps of visits without an account, as totals per day, by name, language of the
page and whether it was a phone; no cookie, nothing stored on or read from the device for it, no IP address or browser string
kept (both are looked at for a moment to stop abuse and bots), no way to tell one visitor from another; kept without an end
because no person can be found in it. Today's sentence "we note a few steps of your use" must say which part is about accounts.

**One doubt to know about.** The brief says no banner is needed then. That is the usual practice, but not certain: the European Data
Protection Board's
[guidelines 2/2023](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf)
(version 2, October 2024, paragraphs 33 and 53) read "access to the device" widely, so that a script sending data from the
page can fall under it. Our event carries only what the visitor did on our page, which is the mildest case, and the same doubt covers the steps of
accounts we already count. I am not a lawyer: one question to a lawyer before paid ads is worth it.

## Questions for the owner

1. A2 (recommended), or another?
2. Are "visits", not people, good enough for the guests' half? (Anything better needs storage on the device and so a banner.)
3. Split by language and phone: both (recommended), or neither?

Sources: [Analytics Engine pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/) and
[limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/),
[Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/),
[Neon plans](https://neon.com/docs/introduction/plans), [Umami pricing](https://umami.is/pricing), [Plausible](https://plausible.io/).
