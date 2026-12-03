# Milestone: ready for the first 5–10 users (plan, waiting for the owner's answers)

Owner, 2026-12-03: before D2, prepare for the first 5–10 people: analytics, a Feedback button and form, a funnel. A plan with questions first, no code before the answers.
Mockup of the form (three artboards: the form, the thank-you and where it is reached from, the owner's list): https://claude.ai/artifact/PSosE1mp2oMduZfdDdn1tk (private).

## What the milestone has to answer

With 5–10 people the numbers are small; what matters is seeing each person's path and hearing them.
1. Where do people stop: home page → account → first project → first room → first piece → first product → budget or list → back another day.
2. What is missing for them: shops of their country, kinds, functions, bugs (the form).
3. Did something break for someone without them telling us (server errors).

## Parts

### A. Analytics (traffic)

Options:
1. **Cloudflare Web Analytics** (recommended): free, no cookies, so no consent banner; one script tag, page views, referrers, countries, Core Web Vitals. No custom events.
2. **PostHog (EU cloud)**: funnels, session replays, feature flags. A third party with cookies: a consent banner in CZ/EU, a new dependency, data outside our database.
3. **Plausible**: cookieless, paid (about 9 EUR a month), page views plus simple custom events.

### B. The funnel (own events, in our database)

A table `product_events` (account id or an anonymous visit id, event name, time, a few small facts such as the project id), written by one server function with Zod and a rate limit. No third party, no cookies beyond the session we already have.
Events (one each, the first time it happens, plus `returned` once a day):
`signed_up`, `email_confirmed`, `quiz_done`, `project_created`, `room_drawn`, `item_added`, `product_added_by_link`, `product_chosen_from_catalogue`, `budget_set`, `budget_applied`, `shopping_list_opened`, `view_3d_opened`, `project_exported`, `feedback_sent`, `returned`.
The funnel is a query over it; for the owner a page (`/admin/funnel`, part E) or a script.

### C. Feedback form (item 8)

As specified by the owner; the mockup shows it.
- The section "Tell us what's missing" on `/account`. Links: an icon in the header (every page, the editor too) and "Nothing found? Tell us" in the catalogue's empty states (the page and the panel; the topic is picked by what was searched).
- Topics as cards with icons: no products or shops from my country, a missing kind or function, I don't understand how to do something, I found a bug, something else.
- "Country": a required country (default `cf.country`), shops optional.
- The message (up to 4000 characters), an optional screenshot (PNG, JPEG, WebP, up to 5 MB), an optional reply address (default: the account's).
- Sent with it, and shown under "What will be sent with it": the page, the language, the screen size and scale, the app version (build commit).
- States: sending, the shared `ErrorState` with "Try again" (the text is kept), an animated thank-you (only `transform` and `opacity`, nothing moves under reduced motion). Keyboard and screen reader: the topics are a group of toggle buttons; the fields have labels; the result is announced. en and cs.
- Storage: table `feedback` (id, account, created, topic, country, shops, message, reply address, page, locale, screen width, height and scale, build, screenshot key, state `new`/`done`). Migration after a Neon snapshot. Zod at the server, origin check, `x-owner-id`, a rate limit (the Workers limiter, a few a minute, plus a daily cap per account). Screenshots in the object storage bucket under `feedback/<account>/<id>` with the checks `src/server/images/api.ts` already makes (type by first bytes, size).
- Mail to the owner: until the owner picks a service, the database only.

### D. Mail to the owner (two services)

1. **Resend** (recommended): an HTTP API called with `fetch` (no SDK, no new dependency), free tier 3 000 a month, 100 a day. Without a domain of our own it sends only to the account's own address from `onboarding@resend.dev`, which is enough for mail to the owner. A key as a Worker secret.
2. **Brevo**: free 300 a day, the sender verified by a single address (no domain), an HTTP API as well. A larger company account and a marketing tool around it.

Either way: one short mail per message (topic, country, the first lines, a link to the owner's list), sent after the row is stored; a failed mail never fails the form.

### E. The owner's view

1. **A page `/admin/feedback`** (recommended; and `/admin/funnel` later): only accounts listed in a Worker secret `OWNER_USER_IDS` see it (anyone else gets "not found"); filters by topic, country and state; "Mark done". Works from the phone.
2. **Scripts** `pnpm feedback:list` and `pnpm funnel` with `tsx --env-file=.env.production.local`: no new page, but only at the computer.

### F. Errors on the server

Turn on Workers Logs (`observability` in `wrangler.jsonc`, free tier): uncaught errors and our own `console.error` lines are kept for some days and searchable in the dashboard. No new dependency. A third party (Sentry) only if this is not enough.

### G. Before inviting people

- The legal texts (`feat/legal-texts`, not merged): the privacy text must name the form, the screenshots, the reply address and the events. The owner decides when they go in.
- An invitation path: the sign-up exists; a short welcome mail or a personal message is the owner's.

## Order of work (after the answers)

1. F (one line, deploy) and A (one tag; skipped on `/cs` and `/` until the legal text if the owner wants).
2. C with the database only (branch, migration after a snapshot, e2e in three browsers, a11y line).
3. E, the owner's list.
4. D, the mail.
5. B, the events and the funnel.
Each a branch from `dev`, the usual gate before `main`.

## Questions for the owner

1. Analytics: Cloudflare Web Analytics (1), PostHog (2) or Plausible (3)? Recommended: 1, with our own events (B) for the funnel.
2. The funnel's steps (B): is the list right? Anything to add or drop?
3. The header icon: open the form in place as a dialog (no leaving the editor; the `/account` section is the same form), or always go to `/account`? Recommended: a dialog in place, with the section on `/account` as well.
4. Can a signed-out visitor send? Recommended: yes, with Turnstile and a required reply address, because "I cannot sign in" is the report we most need; otherwise signed-in only.
5. How long are messages and screenshots kept? Recommended: until marked done plus one year; screenshots 90 days.
6. Mail service: Resend (1) or Brevo (2)? Recommended: Resend.
7. The owner's view: the page `/admin/feedback` (1) or scripts (2)? Recommended: the page.
8. Workers Logs on (F)? Recommended: yes.
9. The legal texts: merge them as part of this milestone, before inviting anyone?
