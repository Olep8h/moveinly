# Release of stages 1-4 (prepared 2026-12-17)

The first users' feedback, stages 1-4: the home page's demo, guest visit counts, the project start (template, tape, tour), quiz version 2.
Status: **waits for the owner's "yes"**. Nothing below has been run against production.

| | Now |
|---|---|
| On production | `main` `8d75ebd`, version `c030fbfb-6e1d-4786-acc0-e9356d27ac30` |
| To release | `dev` `6fe49ec` (CI green, on the preview as version `e1cee0d3-3e24-40c4-b536-7968eb5f0c4e`), plus the branch of "Before the yes" |
| Technical version | `chore/guest-counter-class` `b77d406`: production's code plus the counter's class, its binding and class migration `v2`. Nothing calls it. 3412 unit tests pass, `wrangler deploy --dry-run` passes |
| Database | migrations `0011` (new table `guest_counts`) and `0012` (new column `account_settings.editor_tour_seen`, default `false`). Both only add |
| New settings or secrets | none to put by hand: the limiter and the object's binding come with the deploy |
| Plan schema | unchanged (8) |

The order is the owner's. Time: about an hour and a quarter, of which CI is 25 minutes (twice, side by side).

## Before the "yes"

- [ ] The owner has checked the preview on a phone.
- [ ] **Blocker, the privacy policy:** `fix/privacy-account-steps` merged into `dev`. The guests' counter is described in both languages already. What was missing: how a project was
      started, the flat made from a template and the request to read a plan are steps we note for an account, and the policy did not name them; its date was still 14 December.
      Set the date to the day of the release (one line in each language).
- [ ] CI on `dev` green after that merge.
- [ ] Not between 02:00 and 04:00 UTC (03:00-05:00 in Prague): the nightly jobs run then.

Not a blocker, the owner's to judge: the policy promises to announce an important change 14 days ahead. Daily totals with nobody in them are not one, in my reading; the question is in
the report and in the note for the lawyer.

## The commands

Paths are written once; every block starts in its own folder.

```bash
BASE="/Users/oleh/Work/pet-project /"     # the space is part of the name
```

### Step 1. `dev` into `main`, CI in three browsers (about 25 minutes)

```bash
cd "$BASE/moveinly-deploy"                # the worktree of main
git status --short                        # must print nothing
git fetch origin && git merge --ff-only origin/main
git merge --no-ff dev -m "Merge branch 'dev': the first users' feedback, stages 1-4"
git push origin main

# The technical version through the same gate, at the same time
cd "$BASE/moveinly-counter"
git push -u origin chore/guest-counter-class
gh workflow run ci.yml --ref chore/guest-counter-class

gh run list --workflow ci.yml --limit 3   # then: gh run watch <id>
```

Both runs must be green in all five jobs of `End-to-end tests` (chromium, firefox, webkit, pixel7, iphone13) and in `Lint, types, unit tests`. A test that fails once and is known
(`docs/reviews/flaky-tests.md`): `gh run rerun <id> --failed`; anything else stops the release.

- **What people see:** nothing. Only the nightly catalogue jobs run from `main`, and this release does not touch their code.
- **To undo:** `git revert -m 1 <merge commit>` and push. Never a force push.

### Step 2. The technical deploy (3 minutes)

```bash
cd "$BASE/moveinly-counter"
git log --oneline -1                      # b77d406
pnpm install --frozen-lockfile
pnpm run deploy                           # write down "Current Version ID": this is TECH
```

Check at once:

```bash
pnpm exec wrangler versions view <TECH>   # GUEST_COUNTS (GuestCounts) is among the bindings
for p in / /cs /account /projects /style /privacy; do curl -s -o /dev/null -w "%{http_code} $p\n" "https://moveinly.app$p"; done   # all 200
curl -s -o /dev/null -w '%{http_code}\n' https://moveinly.app/api/events/guest   # 404: the counter has no address yet
```

Open one project on the site and change something: "Saved" must appear.

- **What people see:** nothing new.
- **To undo: not possible, and that is why this step stands alone.** Cloudflare refuses a rollback when "a Durable Object class lifecycle change [...] has occurred between" the two versions
  ([rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)), so `c030fbfb` and everything before it is out of reach from here on.
  The code of this version is production's own code, so there is nothing to go back for. If something is wrong, fix forward from `chore/guest-counter-class`.
- **Do not remove** the class or the `v2` line later to "clean up": deleting a class deletes its counts for good.

### Step 3. The Neon snapshot (2 minutes)

In the console: project → **Branches** → **New branch** → parent `production`, "current data", name `snapshot-pre-0012-2026-12-17`, automatic deletion in 7 days. (As before migrations 0009 and 0010.)

The free plan allows 10 branches with the main one: if it is full, delete the oldest `snapshot-pre-…`. It also keeps 6 hours of history for a restore to a moment
([plans](https://neon.com/docs/introduction/plans)): enough for a mistake noticed the same morning, not the day after.

- **To undo:** nothing to undo; the branch can be deleted.

### Step 4. Migrations 0011 and 0012 (1 minute)

```bash
cd "$BASE/moveinly-deploy"                # main after step 1: it has the migrations and .env.production.local
ls drizzle/0011* drizzle/0012*            # both are there
pnpm install --frozen-lockfile
pnpm db:migrate:production
```

Check in Neon's SQL editor, branch `production`:

```sql
select count(*) from drizzle.__drizzle_migrations;                      -- 13
select count(*) from guest_counts;                                      -- 0
select count(*), count(*) filter (where editor_tour_seen) from account_settings;  -- all accounts, 0
```

- **What people see:** nothing. The version on the site names its columns, so a new column and a new table change nothing for it.
- **To undo:** leave them. They are empty, they break no version, and the release can be rolled back with them in place. Only if the migration itself broke data: restore from
  the snapshot (**everything people saved after it is lost**, so this is for a broken database only). By hand, with no data lost, if they ever must go:
  `drop table guest_counts; alter table account_settings drop column editor_tour_seen;` and delete their two rows from `drizzle.__drizzle_migrations`; only while the technical version is on the site.

### Step 5. The release (3 minutes)

```bash
cd "$BASE/moveinly-deploy"
git status --short && git log --oneline -1   # clean, the merge of step 1
pnpm run deploy                              # write down "Current Version ID": this is REL
```

- **To undo, at any time later:**

```bash
cd "$BASE/moveinly-deploy"
pnpm exec wrangler rollback <TECH> -m "back to the version before stages 1-4"
```

Takes about a minute. **Allowed target: only TECH** (or a later version), never `c030fbfb`.

| After a rollback to TECH | |
|---|---|
| Projects | Whole: the plan schema is the same. A flat started from a template is an ordinary plan |
| A quiz of version 2 already saved | Opens in the old result page and sorts the catalogue (checked: the old code was run on such a profile). Two flaws: "Modern" is not shown there, and the style photos are missing. Taking the quiz again replaces it |
| Visit counts | The object keeps them; nothing is added, nothing is copied. They go on after the next release |
| The database | Untouched, both migrations stay |
| Secrets, the cron, the limits | Not changed by a rollback |

Roll back when something basic is broken: the site does not load, sign-in does not work, projects do not open or save. When one new thing is broken (the demo, the template, the tour, the
quiz, the counts): fix forward from `main`. Same rule as for schema 7.

## After the release

### 1. Addresses (1 minute)

```bash
S=https://moveinly.app
check() { printf '%s %s (want %s)\n' "$(curl -s -o /dev/null -w '%{http_code}' "$S$2")" "$2" "$1"; }
for p in / /cs /privacy /cs/privacy /terms /cs/terms /robots.txt /sitemap.xml /account /cs/account /style /cs/style /projects /cs/projects /editor /catalog; do check 200 "$p"; done
check 200 /quiz/minimal-unsplash-DOw33D6nPe0-640.webp
check 200 /quiz/scandinavian-unsplash-nAdpdC_6zdE-640.webp
check 404 /no-such-page
check 404 /admin/feedback                 # signed out: as if it did not exist
check 401 /api/plan-drafts
curl -sI http://moveinly.app/ | head -1   # 301
curl -sI https://www.moveinly.app/ | head -1                 # 301
curl -s $S/cs/privacy | grep -c 'Kroky návštěvy bez účtu'    # 1 or more
for p in /account /style /projects; do for i in $(seq 100); do curl -s -o /dev/null -w '%{http_code}\n' $S$p; done | sort | uniq -c; done   # 100 times 200, each
```

### 2. One guest visit reaches the counter (1 minute)

It adds one visit to today's real totals. A browser's name is needed: for `curl` the answer is also 204, but robots are not counted.

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://moveinly.app/api/events/guest \
  -H 'origin: https://moveinly.app' -H 'content-type: application/json' \
  -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15' \
  -d '{"locale":"cs","steps":["home_viewed"]}'          # 204
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://moveinly.app/api/events/guest -H 'origin: https://example.com' -d '{}'   # 403
```

Then, signed in as the owner, https://moveinly.app/admin/feedback: the week's row under "Visits without an account" shows 1 or more at the home page. A private window on a phone must
add one under "Phones" after the page is closed.

### 3. By hand (10 minutes, the owner, on a phone and a computer)

- [ ] The home page: the steps play by themselves once, Pause works, the main button is on the first screen of the phone.
- [ ] Signed in: "New project" → the template → size and rooms → the tour shows once → "divide it with walls".
- [ ] An **old** project opens, changes, says "Saved".
- [ ] `/style` with the old result: it is there, with the note that the quiz is new. The new quiz saves.
- [ ] `/projects/new`: "from a picture" is there. No reading is started (it costs money).

### 4. The night after: the counts move to Postgres

The Worker's cron runs at **02:17 UTC (03:17 in Prague)** and copies only finished UTC days. So the first copy of the release day is the night after it.

Cloudflare → Workers & Pages → `moveinly` → Logs, around 02:17 UTC: a line `guest counts` with `{"days":1}`. `{"failed":…}`: nothing is lost, the object keeps the days and the next night
copies them. Then in Neon:

```sql
select day, step, locale, phone, visits from guest_counts order by day desc, visits desc limit 40;
```

The totals must equal what `/admin/feedback` showed the evening before.

## The first 24 hours

Cloudflare → Workers & Pages → `moveinly` → Metrics. The baseline is production after the last deploy (`docs/PLAN.md`, section 7, item 8).

| When | What | Normal | What to do otherwise |
|---|---|---|---|
| 15 min, 1 h, 4 h, next day | Errors: "Exceeded CPU Time Limits" (may stand under "Exceeded resources") | 0 | 1-4 a week: note the address. 3 in an hour, or one on saving or signing in: Workers Paid the same day, or a rollback if it began with this deploy |
| the same | CPU time, p50 | about 8 ms (p95 70, first requests 80-130) | p50 over 10 ms and no errors: look for what became dearer, no hurry |
| 1 h, next day | Errors: "Uncaught exception", and answers 5xx | 0 | Logs, filter `$workers.outcome = exception`: the address and the message |
| next day | Requests a day, of 100 000 | far under | a guest's visit is 3 requests, not 2, from now on; 70 000: Workers Paid |
| next day | `/admin/feedback`: do the steps fall in order (home → quiz started → quiz done → sign-up seen → sign-up sent) | yes | a step higher than the one before it: a fault in counting |
| next morning | Neon → Monitoring: the compute's active hours | as before | guests must not wake it; a rise means something asks the database on the home page |
| next morning | GitHub → Actions: Catalogue import, Style scores | green | nothing in them changed; if red, look at the shop's line first |

The first real numbers for "more than 50 % lost at the sign-up" come in two weeks (`docs/PLAN.md`, section 7, item 10).

## Afterwards

- `docs/PLAN.md`: a row with the version, the CI run and TECH as the version to roll back to; `CLAUDE.md`, "Status".
- The branch `chore/guest-counter-class` can be deleted on GitHub once the release has stood for a week; its version stays at Cloudflare among the last 100.
