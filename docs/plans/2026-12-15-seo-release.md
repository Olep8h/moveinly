# The SEO release (proposed 2026-12-15)

Status: on production since 2026-12-16 (owner's "yes"): version `c030fbfb-6e1d-4786-acc0-e9356d27ac30` from `main` `8d75ebd`, CI green in three browsers at
the first attempt. Step 6 is checked; step 7 is the owner's. To roll back: `wrangler rollback 806fc91f-d307-4188-bf82-4a112709d30b`.

| Order | Branch | What a visitor or a crawler gets |
|---|---|---|
| 1 | `fix/locale-link-no-slash` | Links to the Czech home page lead to `/cs`, not through a redirect |
| 2 | `feat/localized-page-addresses` | Nothing yet: a page can have its own address per language. Built on branch 1 |
| 3 | `feat/website-structured-data` | `WebSite` in the home page's JSON-LD |
| 4 | `docs/seo-audit` | Documents only |
| 5 | `fix/account-500-cut-request` | A page no longer answers 500 after a visitor left while it was loading (an old fault, found on the preview; owner, 2026-12-15) |

No migration, no new setting or secret, no change to the plan schema.

## Why now, without the pages

- Google takes days or weeks to read the site's name again: waiting for texts only delays it.
- Branch 2 changes how every address of the app is read. Released alone, a fault in it is not mixed with new pages.
- The pages wait for search volumes and texts. Each is then its own small release.

## Steps

1. Owner: "yes" to merging and pushing.
2. The branches into `dev` in the order above, one merge commit each; push; CI (Chromium).
3. `pnpm run deploy:preview`. The owner opens `/`, `/cs`, switches the language, opens a project.
4. `dev` into `main`; push; CI in three browsers.
5. Owner: "yes" to the deploy. `pnpm run deploy`.
6. After it, with curl: `/account`, `/style` and `/projects` 200, 100 times each; the links to `/cs` on `/` and `/cs`; `WebSite` with `alternateName` `moveinly.app`; the six
   public pages 200; the sitemap unchanged; `/cs/projects` and `/cs/editor` 200; `http://` still answers 301.
7. Owner: the JSON-LD in https://validator.schema.org (the Rich Results Test does not show `WebSite`), then
   "Request indexing" for `/` in Search Console.

Rollback: `wrangler rollback` to the version before; nothing stored changes.

## The first page after it

Its own branch from `dev`, after the volumes and the text: the route file, one line in `PRERENDERED_PATHS`
(`{ route: '/will-it-fit', cs: '/cs/vejde-se-nabytek' }`), the address in both `run_worker_first` lists, a link from
the Czech home page, an e2e of the address, the head and the 404 of the bare route. Until the English version there
is no hreflang and the language switch leads to the English home page.

The English version: `en: '/<its own address>'` on the same line, the two lists and the text. Hreflang, the sitemap
pair and the switch follow from that line.
