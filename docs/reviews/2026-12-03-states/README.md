# Loading, error and empty states (2026-12-03)

Screenshots for the owner, after `fix/states-finish` (the follow-up of `../2026-12-02-states-audit.md`). English, 1280 × 800, Chromium, reduced motion (the shimmer rests), against the production build. Ann (`user-1`) is signed in, without a taste profile, unless said otherwise; every other request is answered by the stand-ins of `e2e/fixtures.ts`.

Made by `scripts/screenshots/states.shots.ts`:

```
pnpm build && E2E_PORT=3112 CI=1 pnpm exec playwright test -c scripts/screenshots/playwright.config.ts
```

| File | State | How it was forced |
| --- | --- | --- |
| `projects-loading.png` | `/projects` loading: card skeletons and the "Getting started" skeleton | the account's projects (`_serverFn` list) and `/api/account/getting-started` never answer |
| `projects-error.png` | `/projects` error: the account cannot be reached, "Try again" | the projects' server function answers `{ status: 'unavailable' }` |
| `projects-session-unknown.png` | `/projects` error: who is signed in could not be checked (bug 8), "Account" in the header | `/api/auth/get-session` is aborted (offline) and the browser remembers no account |
| `projects-empty.png` | `/projects` empty: "Create your first project" beside "Getting started" | the account has no projects (the fixture's default) |
| `catalog-loading.png` | `/catalog` loading: skeleton rows | `POST /api/catalogue` never answers |
| `catalog-error.png` | `/catalog` error: "The catalogue is not available right now.", "Try again" | `POST /api/catalogue` answers 503 |
| `catalog-empty.png` | `/catalog` empty: nothing of this kind yet | `POST /api/catalogue` answers no results |
| `catalog-product-loading.png` | the product sheet loading, in the shared shimmer | `/catalog?product=bonami-cz:arlo`; `GET /api/catalogue/product` never answers |
| `editor-loading.png` | `/editor` loading: the editor's skeleton | the account's projects (`_serverFn` list) never answer |
| `editor-error.png` | `/editor` error: the account cannot be reached, "Try again", "All projects" | the projects' server function answers `{ status: 'unavailable' }` |
| `editor-empty.png` | the editor on a new, empty plan (the "Getting started 1/5" button in the header) | the account has no projects: `/editor` makes the first one |
| `editor-finder-loading.png` | "Find in catalogue" loading: skeleton rows in the panel | a room and a sofa drawn; `POST /api/catalogue` never answers |
| `editor-finder-error.png` | "Find in catalogue" error: the panel's code could not be loaded (offline), "Try again" | the panel's chunk (`CatalogueFinder-*.js`) is aborted |
| `editor-finder-empty.png` | "Find in catalogue" empty: nothing in the catalogue fits this place | `POST /api/catalogue` answers no results |
