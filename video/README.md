# moveinly video A

Motion graphics of the product itself for Instagram Reels and TikTok (brief:
`docs/plans/2026-12-08-video-a-remotion.md`). Remotion, 1080 x 1920, 30 fps, three scenario variants, each
in Czech and English. No voice and no music.

Work in progress: see "Decisions" at the end.

## Decisions

- 2026-12-12, the video is its own pnpm workspace (`video/pnpm-workspace.yaml`, its own lockfile and
  `node_modules`). Why: Remotion, its bundler and its browser stay out of the app's lockfile, install and CI;
  the app's checks (`pnpm lint`, `typecheck`, `format:check`, `test` at the root) skip `video/` on purpose
  (`tsconfig.json` `exclude`, `eslint.config.js` `ignores`, `.prettierignore`), and the video package runs the
  same four checks itself (`pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test` in `video/`).
- 2026-12-12, the app's code is imported, never copied: a path alias. `#/*` is `../src/*` in
  `video/tsconfig.json` and in the bundler (`src/webpackOverride.ts`, used by `remotion.config.ts` and the
  render script); bare imports from the app's files (`zod`, `three`, `@react-three/*`, `react`) resolve to this
  package's copies first, so the bundle has one React and one three.js. The video pins the same versions as the
  app. Why not a workspace package of the app: the app has no package boundary for `src/domain` (it is not a
  package), and making one would change the app's build; an alias changes nothing in the app. Only
  `src/domain`, `src/lib/motion.ts` and, for the 3D scene, `src/features/viewer3d` pieces free of the app's
  stores are imported.
- 2026-12-12, the flat (`src/plan/twoKk.ts`) is a plan document written out with fixed ids (the app's factory
  makes random ids, which would not render the same twice), validated through `parsePlan`: a Brno new-build
  2+kk, 51.3 m² and a 6.6 m² loggia, outer walls 300 mm, partitions 150 mm. Its test checks with the app's own
  rules that nothing is in the way as furnished, and that the 300 cm sofa, and only it, blocks the living room
  door (`doorBlockingItemIds`): the "does not fit" scene shows what the app would say.
