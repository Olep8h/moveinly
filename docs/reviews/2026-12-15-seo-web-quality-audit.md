# SEO audit of moveinly.app, 2026-12-15

Read-only checks of production, by two Claude Code plugins: `web-quality-skills` 2.0.0 (part 1) and
`claude-seo` 3.0.0 (part 2: technical, schema, hreflang, geo and page; no full audit, no Common
Crawl, no Google API, no DataForSEO, no autocomplete). Part 3 is the brand query "moveinly", part 4
the queries and topics for the Czech pages. Nothing was changed on the site.

Not measured: search volumes, positions, backlinks, field Core Web Vitals. What the owner saw in
Search Console and in Google is marked "owner". Search results quoted here come from one web search
tool that answers from the US: they show what kind of page answers a query, not a position in Czechia.
The plugins' 0-100 scores are left out: they are the plugins' own heuristics.

## What to do

| # | What | Why | Who | State |
|---|---|---|---|---|
| 1 | Cloudflare: Always Use HTTPS | `http://moveinly.app/*` answers 200, not a redirect: a second copy of every page for crawlers | owner | to do |
| 2 | Links to the Czech home page: `/cs`, not `/cs/` | the language switch and the logo met a 307 | Claude | `fix/locale-link-no-slash`, not merged |
| 3 | `WebSite` in the home page's JSON-LD | Google takes the site's name in results from it; moveinly.com has it, we do not | Claude, after a "yes" | proposed |
| 4 | An About page, en and cs | says in plain words what moveinly is and who runs it; the page `sameAs` and profiles point to | Claude, after the owner's facts | proposed |
| 5 | Profiles under the same name, then `sameAs` | ties the name to this site | owner | proposed |
| 6 | Czech pages (variant A) | one page of about 160 words per language answers every query today | both | topics in part 4 |
| 7 | Security headers | not SEO; already in `2026-12-02-security-review.md` | Claude | still open |

## Part 1. web-quality-skills

| Check | Result |
|---|---|
| Lighthouse 13.8, lab (`/`, `/cs`, `/privacy`) | 100 in performance, accessibility, best practices, SEO and agentic browsing; LCP 1.0-1.2 s, CLS 0, TBT 0 ms |
| robots.txt, sitemap.xml | 200; the sitemap has the six public pages with their languages |
| Canonical, hreflang, Open Graph, titles, descriptions | there on the pages read |
| App screens (`/editor`, `/projects`, `/catalog`, `/style`, `/account`) | `x-robots-tag: noindex, nofollow`, as decided |
| Unknown addresses | 404 |
| `www`, the old workers.dev address | 301 to the same path on moveinly.app |
| Requests named Googlebot, bingbot, SeznamBot, OAI-SearchBot, PerplexityBot, Claude-SearchBot | 200 (user agent only, sent from our address) |
| `http://moveinly.app` | **200, no redirect** (item 1) |
| Links to `/cs/` | **307 to `/cs`** (item 2) |

Browsers never open the http address (the whole `.app` zone is HTTPS-only in them), so item 1 is
about crawlers only, and the canonical tag already covers part of it.

Done by the owner since: Rich Results Test (2 valid items), Seznam Webmaster (the meta tag), Bing
Webmaster (confirmed, the sitemap sent). The site is in Google's index; for "moveinly" in Czechia it
is first.

## Part 2. claude-seo

### The plugin itself

Read before running: `hooks/` (all files), `scripts/runtime.py`, the launcher, and the hosts and
write paths of the other scripts.

- Hooks: no network. Before Read, Write, Edit, Grep and Glob a guard checks only the path (its own
  credential folder, `.shopify-env`; it asks before `~/.claude.json` and `~/.claude/settings.json`).
  After Edit and Write a check of JSON-LD in `.html`, `.tsx` and the like; it reads the file, never
  changes it. The only thing a hook can write is a DataForSEO spend log, which we do not use.
- `setup`: PyPI and the Playwright CDN. By default it would write to
  `~/Library/Application Support/claude-seo`; it was run with `CLAUDE_PLUGIN_DATA` set and pip's cache
  off, so everything (1.3 GB) is in `~/.claude/plugins/data/claude-seo-agricidaniel-claude-seo`.
- `doctor`: ready, Chromium ready, Python 3.13.
- No telemetry found. The scripts used here were given only addresses of moveinly.app.
- The JSON-LD hook did not get in the way: no `.tsx` was edited. By its code it skips JSON-LD made by
  an expression, as ours is.

### Technical

A crawl of 14 pages (the limit was 20) reached everything that is linked: all 200, no broken
links, no orphans, the whole sitemap reached.

- **JavaScript:** the same title, canonical, headings, links and JSON-LD before and after rendering, on
  desktop and on a phone. Crawlers that run no JavaScript see the whole page.
- **Internal links are thin.** From the home page a crawler can go to the two legal texts and to app
  screens that are all `noindex`. So the only pages Google could offer as sitelinks are the privacy
  policy and the terms.
- **Headers:** no HSTS, CSP, `nosniff` or framing limit. Not a ranking matter. The framing limit is
  worth doing for its own sake: `/account` and the editor can be put in another site's frame.
- **Certificate:** valid until 2027-02-09, covers `www`.

### Page

| Page | Finding | Verdict |
|---|---|---|
| `/`, `/cs` | 164 and 154 words of visible text | Enough for the stepper, too little to answer a query. Part 4, not more text on the home page |
| `/cs` | description of 174 characters | May be cut in results. Low: shorten when the text is next touched |
| `/terms`, `/privacy`, `/cs/terms` | titles under 30 characters | Right for legal texts, leave |
| all | `<head>` has 74-96 children | Module preloads of the build. No action: Lighthouse is at 100 |

### Schema

`Organization` and `SoftwareApplication` are valid and linked by `@id`; nothing invented (no rating).
Proposed, smallest first:

1. `WebSite` on the home page: `name` "moveinly", `alternateName` "moveinly.app", `url`
   `https://moveinly.app/`, `publisher` the organization. [Google reads a site's name from it](https://developers.google.com/search/docs/appearance/site-names),
   one name per domain, from the root page only (not from `/cs`).
2. `Organization`: `alternateName` (the same one) and a one-sentence `description`. `logo` (512 x 512)
   and `url` are right as they are. `sameAs` only when the profiles exist.
3. Optional: the IČO and the address. [Google uses some of these to tell organizations apart](https://developers.google.com/search/docs/appearance/structured-data/organization).
   Both are already public in the legal texts; putting them into markup is the owner's choice.

Not proposed: `FAQPage` and `HowTo` (Google shows no rich result for them any more), ratings.

### Hreflang

All six pages pass: each names itself, the other language and `x-default`, the links go both ways and
equal the canonical addresses, `<html lang>` fits. `en` and `cs` without a region are right. The only
slip was the `/cs/` link (item 2).

Slovak visitors get prices for Slovakia but no Slovak page. Nothing to fix now.

### AI search (geo)

- Nothing is blocked for search or training crawlers, and the text is in the first HTML.
- **No visible sentence says what moveinly is.** The heading is a promise ("Plan your new home before you
  move in") and the steps are instructions; the definition is only in the meta description, the JSON-LD and
  the terms. An answer engine has no sentence to quote. The About page fixes it, and so does the first
  paragraph of each page in part 4.
- In the nine Czech non-brand searches behind part 4 moveinly did not appear. Expected: no page answers them.
- `llms.txt`: not needed. Google says it does not use it.

## Part 3. The brand query "moveinly"

**Where it stands.** Czechia: we are first (owner). English results: moveinly.com is above us, with
sitelinks (owner). It is a US marketplace of apartment deals ("Apartment Deals & Move-in Specials | Moveinly"),
with `Organization` and `WebSite` markup, a sitemap index and pages per property and city.

**What is realistic.** The name is the same and the field is close (apartments), so Google has to choose by
the searcher. We can hold Czechia and Slovakia and win "moveinly planner" or "moveinly app". Being first
for the bare word in the US is not a goal worth money now.

### On the site

| # | Step | Note |
|---|---|---|
| 1 | `WebSite` and `alternateName` "moveinly.app" | Part 2, Schema. Shows in results after days or weeks |
| 2 | About page: `/about` and `/cs/o-nas` | What it is in the first sentence, who runs it, where, since when, contact, links to the profiles. One line that moveinly does not rent or list flats. No mention of moveinly.com by name |
| 3 | `Organization.sameAs` | Only profiles that exist and link back here |
| 4 | Link About and the new pages from the home page's footer | [Google picks sitelinks from a site's links and titles](https://developers.google.com/search/docs/appearance/sitelinks); today it has only legal texts to pick from |
| 5 | Keep "moveinly · Apartment planner" in the title | It already tells the two apart. No change |

### Off the site (the owner; every profile named "moveinly", with the same sentence, logo and link)

| Priority | Where | Why | Check first |
|---|---|---|---|
| 1 | Instagram, TikTok, YouTube | Video A goes out anyway | Whether the name is free; if not, one common variant everywhere, such as `moveinly.app` |
| 1 | LinkedIn company page | The usual second result for a company's name | The same |
| 2 | Firmy.cz (Seznam) | The Czech catalogue closest to Seznam's results. Press texts of 2014 call the basic entry free | Today's terms, and whether a service with no premises is accepted |
| 2 | [AlternativeTo](https://alternativeto.net/faq) | People look there for alternatives to Sweet Home 3D and Planner 5D. Free, moderated; the link is reported to be `nofollow` | The English texts should be ready |
| 3 | Product Hunt, Crunchbase | One-time mentions with the right link | Best together with a launch |
| 3 | Articles: [Lupa.cz wrote about Room Arranger](https://www.lupa.cz/clanky/room-arranger-pomuze-nejen-zaridit-pokoj-ale-zvladne-navrhnout-treba-i-dum/), housing sections of Novinky and Deník, CzechCrunch | A real link from a Czech site is worth more than any catalogue | Needs a story: own data (part 4, topic 3) or the plan read from a picture |

Not worth doing: a Google Business Profile ([online-only businesses are not eligible](https://support.google.com/business/answer/13763036)),
Wikidata (no independent sources yet), bought links, mass catalogue submissions.

**A risk to check before paying for the brand.** Two products about apartments share one name. Before
paid advertising or a trademark, look the name up in the EU, Czech and US registers, or ask a lawyer.
This is a flag, not legal advice.

## Part 4. Czech pages (variant A): queries and topics

No texts yet. The queries are grouped by what the person wants; the volume of none of them is known.
Check them before writing: Sklik's keyword tool (Seznam), Google's Keyword Planner, and in a few weeks
Search Console's own queries.

### Topics, in the proposed order

**1. Vejde se to? (Does the furniture fit?)** Start here.
- Queries: vejde se sedačka do obýváku · jak změřit sedačku · rozměry rohové sedačky do malého obýváku ·
  kolik místa nechat kolem postele · minimální průchod mezi nábytkem · kolik místa kolem jídelního stolu ·
  vzdálenost sedačky od televize · rozměry nábytku do bytu
- What answers today: English shop guides ([DFS](https://www.dfs.co.uk/content/will-it-fit)), one Czech
  [forum thread](https://www.poradte.cz/domacnost-a-bydleni/37451-sedacka-belfast-ii-projde-dvermi-70-cm.html), a
  [Novinky article](https://www.novinky.cz/clanek/bydleni-jak-na-to-jak-chytre-zaridit-byt-podle-ergonomickych-pravidel-40241090) on ergonomics. The emptiest of the four.
- What we show: the sofa from step 4 that says "Vejde se", "Sem se nevejde", "Blokuje dveře".
- Limit: moveinly checks the place on the plan, not the way there (door, stairs, lift). The page may explain
  how to measure the way, but must not promise that we check it.

**2. Půdorys bytu online (Draw the plan, place the furniture)**
- Queries: nakreslit půdorys bytu · půdorys bytu online · program na kreslení půdorysu zdarma · rozmístění
  nábytku online · plánovač pokoje · návrh pokoje online · plánovač obývacího pokoje · návrh ložnice online
- What answers today: tools ([Sweet Home 3D](https://www.sweethome3d.com/cs/online/), [Cedreo](https://cedreo.com/cs/program-navrh-domu/2d-navrh-domu/), [GenRoom](https://genroom.io/cs/floor-plan-to-3d-ai)). Probably the most searched and the hardest.
- What we show: real products from Czech shops with price and size on the plan.
- Limit: "plánovač bytu" stays with the home page, whose title has it. This page takes "půdorys" and
  "rozmístění nábytku", so the two do not compete.

**3. Kolik stojí zařízení bytu (What furnishing costs)**
- Queries: kolik stojí zařízení bytu · kolik stojí vybavit byt 2+kk · rozpočet na zařízení bytu · vybavení
  nového bytu seznam · co koupit do nového bytu · zařízení prvního bytu
- What answers today: magazine articles and single requests for a designer; no page with a calculation.
- What we show: the room budget, and possibly price ranges per kind of furniture from our catalogue. Nobody
  else has that, and it is the best reason for another site to link to us.
- Open: whether the partner shops' terms allow price statistics made from their feeds.

**4. Plán bytu z obrázku nebo PDF (From the developer's plan)**
- Queries: půdorys od developera · půdorys z PDF · převést půdorys do 3D · jak číst půdorys bytu · měřítko
  půdorysu · jak zařídit novostavbu podle půdorysu
- What answers today: GenRoom, a Slovak guide to [reading a floor plan](https://www.nehnutelnosti.sk/magazin-o-byvani/3279-ako-citat-podorys-nehnutelnosti-prakticky-sprievodca-pre-vsetkych-kupujucich/), and developers' PDFs. No Czech guide found.
- Limit: tracing a plan is open to everyone with an account; reading it by AI is a beta on request. The page
  has to say so.

**Later:** obývák s kuchyní 20 m² · zařízení bytu 2+kk · malý byt. Inspiration with photos, held by the
magazines. **Not planned:** "plánovač IKEA": people want IKEA's own tool.

### For each page

One question, answered in the first paragraph; one thing to try without an account; our own numbers with
their source; a link to the home page and one other topic. The first two pages, then four to six weeks of
Search Console before the rest.

### Questions to the owner before the texts

1. The order: 1, 2, 3, 4?
2. The address of a page in two languages. Today both languages share one path after `/cs`.
   - (a) One English path for both (`/cs/will-it-fit`): no code, reads badly in Czech.
   - (b) **Recommended:** a Czech path (`/cs/vejde-se-nabytek`) through Paraglide's `urlPatterns`: a small change, also for About.
   - (c) Pages in Czech only: the language switch, hreflang and the list of public pages would all need a case for "no other language".
3. English versions: at once, or after the Czech ones have shown something? With (b) the pages can go out in both languages together.
4. About page: what may it say about you (name, photo, why moveinly exists)?
5. Which profiles exist already?

## When to look again

In mid-January 2027: Search Console (pages indexed, queries with impressions, the site's name in results), the
word "moveinly" in Czech and English results, `http://` answering 301.
