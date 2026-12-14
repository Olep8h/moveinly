# Video A: product motion graphics in Remotion (brief for the executing agent)

Status: brief written 2026-12-08; updated 2026-12-12 (owner away ~30 h: build M0-M3 autonomously, several scenario variants). Owner: Oleh. Chat with the owner in Russian; code, comments, commits and docs in English (as everywhere in this repo).

## 1. Why this video exists

moveinly is about to get its first 5-10 users and then launch in Czechia/Slovakia. The first market is people who bought or rent a new-build flat (most often a 1+kk or 2+kk, 40-60 m²) and are about to get their keys. They hang out in Facebook groups of their building, on Modrý koník, Instagram and TikTok.

We want short vertical videos for Instagram Reels and TikTok that make the app recognisable. The first one is a **motion-graphics video of the product itself**: no camera, no actors, no AI footage. The reference is a viral video in which Claude recreated the Google Maps interface as animated motion graphics (cards fly in, the map pans, pins drop, everything clean and in the app's own style). Ours should feel the same: calm, precise, beautiful, and it must explain the product's point in seconds:

> Your flat is still empty. Plan it to the centimetre, see what fits, add real products, know your budget, before you buy anything.

What the viewer must understand by the end: (1) you draw or upload your flat's plan, (2) furniture is real size and the app tells you what does not fit, (3) you paste a shop link and get the product with its price, (4) you see the total budget, (5) you can look at it in 3D. And the name `moveinly`.

The scenario will be refined with the owner later. So **build the machinery so scenes, their order and their durations are data**, and changing the script is cheap.

## 2. What to deliver

- A Remotion project in `video/` at the repository root, with its own `package.json`, outside the app's Vite build, lint-clean, Prettier-formatted.
- Compositions 1080 × 1920, 30 fps. **Three scenario variants** (section 4), each in `cs` (first) and `en` via props. All on-screen text comes from one messages file per language.
- No voice-over and no music in this version (music is added in the TikTok/Instagram app; Czech voice-over comes later via ElevenLabs, so leave room: text cards must also work as subtitles for a narrator).
- Rendered MP4s in `video/out/` (git-ignored) and stills of every scene for the owner's review.
- `video/README.md`: how to preview (`npx remotion studio`), render, change texts and timings.
- A short entry in the decision log of `docs/PLAN.md` for every decision taken.

## 3. Context you must read first

- `CLAUDE.md` (collaboration rules; one component per file; no `any`; state a reason for each new dependency).
- `docs/DESIGN.md` (Notion-style visual system, the "Motion" section) and `docs/brand/GUIDELINES.md` (logo files, `#0075de` for the logo only, `#0066c0` for UI blue, Inter, logo clear space, the "dimension line" idea under "in").
- The home page motion: `docs/plans/2026-12-04-motion-and-first-impression.md`, `docs/plans/2026-12-04-motion-m0.md`, and `src/features/home/reveal/*` ("the plan draws itself": dimension line extends, walls draw, sizes count up, doors swing, rooms are named, furniture lands, a price tag lands on the sofa, the budget bar fills). `src/lib/motion.ts` has the tokens and springs (`land`, `settle`). **Video A is the long, cinematic version of this reveal.** Reuse its order, content and feel; do not invent a different visual language.
- Domain code you can import (pure TS, no React): `src/domain` (plan schema, `roomWalls`, `footprintOutline`, openings, areas, `planScene` for 3D prisms), `src/domain/plan/apartment.fixture.ts` (example plans).
- 3D: `src/features/viewer3d/*` (`PrismMesh`, `Model`, `Lighting`, `cameraPath.ts` with the plan-to-doll's-house camera swing).
- The "Plan from a picture" flow (`/projects/new`, steps Picture, Prepare, Read, Check) for variant A3.
- Remotion's current docs (https://www.remotion.dev/docs). Install its agent skill (`npx remotion skills add`) and follow it. Do not rely on memory for APIs.

## 4. Scenario variants (drafts; texts will be polished by the owner)

Every scene is an entry in a `scenes` array: `{ id, durationInFrames, texts }`; a variant is a list of scene ids. Scenes are shared between variants where possible.

### A1 "Klíče za měsíc" (full tour, about 20 s)

| # | Time | What happens | Text on screen (cs draft) |
|---|---|---|---|
| 1 | 0-2 s | Hook. White Notion-like ground, a blinking cursor, then a bold line of text. Must stop the scroll in the first second | "Klíče za měsíc. Nábytek?" |
| 2 | 2-6 s | The plan of a typical 2+kk (about 55 m²) draws itself: dimension line extends, walls draw, sizes count up (5.40 m...), doors swing, rooms get names and m² | "Nakresli svůj byt. Na centimetr." |
| 3 | 6-9 s | Furniture lands with the `land` spring: sofa, bed, table, wardrobe | "Nábytek ve skutečné velikosti." |
| 4 | 9-11 s | A sofa that is too big blocks the door: red outline + warning pill; it shrinks to a smaller model, the pill turns green | "Hned vidíš, co se nevejde." |
| 5 | 11-14 s | A shop link is typed into a field, a product card fills (neutral illustration, name, size, price in CZK) and flies onto the sofa | "Vlož odkaz z e-shopu." |
| 6 | 14-16 s | Budget panel: items stack up, the bar fills with `settle`, total counts up (e.g. 48 900 Kč z 60 000 Kč) | "Rozpočet pod kontrolou." |
| 7 | 16-19 s | The plan tilts into 3D (the same swing as `cameraPath.ts`), the camera slowly orbits the furnished flat | "A podívej se na to ve 3D." |
| 8 | 19-21 s | End card: wordmark with its dimension line drawing itself under "in", `moveinly.app`, short claim | "moveinly. Zařiď byt dřív, než se nastěhuješ." |

### A2 "Vejde se?" (one problem, 10-12 s)

Hook on the most common fear: will the sofa fit. Scenes: hook card ("Vejde se ti tam gauč?") → a room of the plan draws quickly → a big sofa lands, blocks the door, red pill → swap to a smaller one, green "Vejde se" → end card.

### A3 "Plán z fotky" (the new feature, about 15 s)

A photo of a developer's brochure plan (a drawn, generic plan, not a real developer's sheet) slides in → the crop frame snaps to the plan → reading progress (the app's own captions) → the plan appears as clean walls with room names → furniture lands → a short 3D swing → end card. Show it honestly: the feature exists; do not claim more accuracy than the app has. Text drafts: "Máš plánek od developera?", "Vyfoť ho.", "Plán je hotový za chvilku.", end card.

## 5. Technical rules

- **Frame-driven only.** Every animation comes from `useCurrentFrame()` with `interpolate`/`spring`. No CSS transitions, keyframes, `setTimeout` or Motion library: they do not render deterministically. Port the home page's timings and springs into frame math (keep `SPRING.land` and `SPRING.settle` values from `src/lib/motion.ts`).
- **Real geometry.** The plan is a real `PlanDocument`: one fixture (`video/src/plan/twoKk.ts`) of a believable Brno new-build 2+kk, validated through `parsePlan`. Draw it as SVG from domain functions (`roomWalls`, openings, `footprintOutline`). Konva is not used in the video.
- **Importing app code.** `#/*` maps to `src/*`. Pick the import approach yourself (a path alias in `video/tsconfig.json` + Remotion's webpack override, or a pnpm workspace; copying is not an option) and log it. Only `src/domain`, `src/lib/motion.ts` and, for the 3D scene, `src/features/viewer3d` pieces that do not depend on the app's stores.
- **3D scene:** use `@remotion/three` (`ThreeCanvas`) so React Three Fiber renders frame by frame; the camera position comes from frame math, not from controls. Reuse `planScene` and `PrismMesh`. If the viewer's components need app context, write a thin wrapper rather than changing the app.
- **Look:** Inter (self-hosted, loaded before render via Remotion's font loading), the DESIGN.md palette, generous white space, soft shadows like the app's cards. The logo from `docs/brand/wordmark/*.svg`, never retyped. Safe area for TikTok/Reels UI: keep text out of the bottom 20 % and the right 12 %.
- **Products:** neutral illustrated product cards only (no real shop photos, no real shop names). Prices in CZK, written the Czech way (48 900 Kč).
- **Dependencies:** `remotion`, `@remotion/cli`, `@remotion/three` (and what the skill requires), pinned. State why each one is added. Remotion's free license covers an individual or a company of up to 3 people.
- **Tests:** pure helpers (timing table, text layout, fixture validity through `parsePlan`) get Vitest tests. Scene components are checked by rendered stills.
- **Git:** branch `feat/video-a` from `dev`, Conventional Commits, merged to `dev` when M3 is done.

## 6. Milestones (owner away: do not stop between them; log decisions and continue)

1. **M0 setup:** `video/` scaffolded, imports from `src/domain` working, fixture plan validated, one still.
2. **M1 animatic:** all scenes of A1 in order with rough motion and final timings, texts from the messages file.
3. **M2 polish:** springs, easing, typography, the 3D scene, end card with the logo line drawing itself.
4. **M3 variants:** A2 and A3 from shared scenes; `cs` and `en` renders of all three; captions checked against the safe area; files under 50 MB.
5. **M4 docs:** `video/README.md`, decision log lines in `docs/PLAN.md`, a line in `CLAUDE.md` "Commands" for the video scripts.

## 7. Acceptance criteria

- A viewer who has never seen moveinly can say what it does after one watch, with sound off.
- The first second contains motion and readable text.
- Nothing in any video shows a feature the app does not have.
- Everything renders deterministically (two renders are identical) and fully offline from repo assets.
- Changing a text or a scene's duration is a one-line change in data, with no component edits.

## 8. Answered by the owner

1. Domain for the end card: `moveinly.app` (2026-12-11).
2. Import approach: the executor picks and logs it (2026-12-12).
3. Czech first, English second: yes (2026-12-12).
4. Product cards: neutral, no real shop products (2026-12-12).

## 9. Out of scope for video A

Voice-over, music, AI-generated footage (videos B and C), a 16:9 version, automation of publishing.
