# moveinly video A

Motion graphics of the product itself for Instagram Reels and TikTok (brief:
`docs/plans/2026-12-08-video-a-remotion.md`). Remotion 4, 1080 x 1920, 30 fps, three scenario variants,
each in Czech and English, silent; music (below) and a Czech voice-over (`vo/README.md`) are optional. Everything on screen is drawn from the app's own code:
the plan is a real plan document drawn from `src/domain`, the 3D scene is the app's `Model`.

## Variants

| Variant             | Scenes                                                                                                                    | Length             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| A1 "Klíče za měsíc" | hook, the plan draws itself, furniture, the sofa that blocks the door, a product by link, the room's budget, 3D, end card | 660 frames, 22.0 s |
| A2 "Vejde se?"      | hook, the plan draws quickly, the sofa that blocks the door (slow), end card                                              | 324 frames, 10.8 s |
| A3 "Plán z fotky"   | hook, a developer's sheet photographed and cropped, the reading, the draft over the picture, furniture, 3D, end card      | 459 frames, 15.3 s |

Compositions are `<variant>-<locale>`: `A1-cs`, `A1-en`, `A2-cs`, `A2-en`, `A3-cs`, `A3-en`.

## Voice-over

`A1-vo-cs` and `A3-vo-cs` are A1 and A3 with a Czech voice, the same scenes stretched under it and subtitles
word by word. The films are published without a voice until there is a live recording (owner, 2026-12-14). One phone recording of the
script becomes such a film with `pnpm video:vo <recording> <a1|a3>` in the repository's root
(`vo/RECORDING.md`); the script, the commands, the licences and the decisions are in `vo/README.md`. Without
the sound everything else here works as before.

## Music

The films are published silent, and the music is added in TikTok or Instagram from their own library
(owner, 2026-12-14). A version with music built in, for anywhere else:

```sh
pnpm render --only=A1-cs --no-stills --music=lofi.mp3 --music-from=14.33 --bpm=84
```

- The track is a file in `video/music/` (git-ignored; make the folder). Nothing is downloaded here: choose the track, check
  its licence, and keep the proof of it.
- The film is named by the track, `out/A1-cs-lofi.mp4`, beside the silent one; `--name=<word>` gives another name, for two
  versions with one track. Without `--only` all six are made.
- The part under the film is measured and brought to about -18 LUFS (less if its peaks would pass -2 dB). It fades in over
  0.5 s and out over the last second, and ends with the film. A track that is too short is an error.
- `--music-from`: the second of the track the film starts at, 0 when not given. With `--bpm` it must be a beat, best the
  first one of a bar.
- `--bpm` (optional) puts accents on the beat: the first and the last piece of the furniture, the sofa's landing in "does
  it fit", the price landing on the sofa. Each moves by a quarter of a second at most, to a half beat when no whole one is
  near; scenes keep their lengths. 94-95 BPM fits A1 best (all three on whole beats).
- `pnpm studio:music` opens the Studio with the tracks of `music/` (the films with a voice have no sound there). In the
  props: `"music": { "file": "track.mp3", "fromSeconds": 12.5, "gainDb": -6, "bpm": 94 }`; `gainDb` is what the render
  prints.

### The tracks tried (2026-12-14)

| Track (Pixabay) | Tempo                | Start of the film    | Heard there                                     |
| --------------- | -------------------- | -------------------- | ----------------------------------------------- |
| `lofi.mp3`      | 84 BPM               | `--music-from=14.33` | the first beat of a bar, the drums are in       |
| `innervibe.mp3` | 70 BPM (felt as 140) | `--music-from=24.37` | the steady beat, which starts at about 24 s     |
| `innervibe.mp3` | 70 BPM               | `--music-from=0.37`  | the track's opening: chords, no steady beat yet |

Both are kept (owner, 2026-12-14): all six films are made with `lofi.mp3` and with `innervibe.mp3` from 24.37 s, named
`<film>-<language>-<track>.mp4`. With both, every accent is on a beat or a half beat.

**Both are marked "Content ID Registered" on Pixabay** (owner, 2026-12-14): fine for TikTok and Instagram, but on YouTube a
film with one of them may get a copyright claim. For YouTube take another track or the silent film.

## Commands (in `video/`)

- `pnpm install` once (the package has its own lockfile; Remotion downloads its headless Chrome on the first
  render).
- `pnpm studio`: Remotion Studio on http://localhost:3000 (all compositions, scrub, change props).
- `pnpm render`: every MP4 into `out/<id>.mp4` and a still of every scene into
  `out/stills/<id>-<nn>-<scene>.png` (about 5 minutes on an M-series Mac; wrap it in `caffeinate -i`).
  `pnpm render --only=A2-cs` renders one; `--no-stills`, `--out=<folder>`, `--gl=swangle` (software GL)
  as needed. `pnpm stills` renders the stills only (`--only=` works too).
- `pnpm determinism [<id>] [--frames=60-230] [--concurrency=<n>] [--gl=swangle]`: renders every frame of one
  composition (default `A1-cs`) twice as PNG into `out/determinism/` and compares them byte for byte.
- `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check` (`pnpm format` to fix): this package's
  checks. The root's checks skip `video/`.

Nothing is uploaded anywhere: the outputs are local files in `out/` (git-ignored).

## Changing the script

- **Texts**: `src/messages/cs.json` and `src/messages/en.json` (one key per line; both files must have the
  same keys, a test checks it). `\n` in a caption starts a new line.
- **Scenes, their order and durations**: `src/script/scenes.ts`. A scene is `{ id, kind, durationInFrames,
texts, furnishing?, brings?, view? }`; a variant is a list of scene ids in `VARIANTS`. Changing a duration
  is one number; a scene's motion stretches to its length (each scene has a nominal length and slows down,
  never speeds up). Tests in `src/script/timeline.test.ts` keep every variant within its length.
- **The flat**: `src/plan/twoKk.ts` (a plan document, validated through `parsePlan`; its test checks the app's
  rules: nothing in the way, and the big sofa blocks the living room door).
- **Product and budget numbers**: `src/product/content.ts`.
- **Where things stand on screen**: `src/layout/frame.ts` (the safe area: no text in the bottom 20 % or the
  right 12 %), `src/plan/flat.ts` (the two views of the plan, where room names stand).

## How it is built

- `src/Root.tsx` registers the compositions; `src/Video.tsx` plays a variant's scenes in a `Series`;
  `src/SceneSwitch.tsx` maps a scene's kind to its component in `src/scenes/`.
- Motion is frame math only (`src/motion/time.ts`): `useCurrentFrame`, `interpolate`, the app's `SPRING.land`
  and `SPRING.settle` through `springProgress`, and the app's easing curves (`MOTION.enter`, `MOTION.move`).
  No CSS transitions or keyframes, no timers.
- The plan is SVG drawn from the domain (`src/plan/drawing.ts`: `roomWalls`, `openingSymbol`,
  `footprintOutline`, `doorSwingArea`); the "does it fit" verdict is `doorBlockingItemIds` on the plan as it
  is in that frame.
- The 3D scene (`src/scenes/ThreeDScene.tsx`) is `@remotion/three`'s `ThreeCanvas` with the app's `Model` and
  `FloorShadows`; the camera starts at the app's `topView` (where the plan was on screen) and swings with the
  app's `cameraAt` into a doll's-house view (`src/three/cameraMoves.ts`).
- Fonts: Inter from the repository's `@fontsource-variable/inter` files, loaded by `@remotion/fonts` before a
  frame renders (`src/fonts.ts`). The wordmark is read from `docs/brand/wordmark/` at build time
  (`src/brand/wordmark.ts`).

## Decisions

- 2026-12-14, music is a prop of the composition (`music`, absent by default), not a second set of compositions: without it
  the film is the same to the byte (A1-cs.mp4 keeps its SHA-256). The loudness is one gain worked out by the render script,
  so the track's own dynamics stay; the fades are Remotion's volume per frame. No new dependency.
- 2026-12-14, accents follow the beat by moving inside their scenes (`src/music/beat.ts`, pure). Scene cuts do not move: that
  would change the films' lengths with every track.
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
- 2026-12-12, dependencies (all pinned to exact versions, in this package only):
  `remotion`, `@remotion/cli` (the renderer and Studio: the brief's tool), `@remotion/three` (renders React
  Three Fiber frame by frame, as the brief asks), `@remotion/fonts` (holds a frame until Inter is loaded, so
  no frame renders in a fallback font), `@remotion/bundler` and `@remotion/renderer` (the render script, so
  one command renders the six MP4s and all stills; the CLI alone would be twelve-plus commands),
  `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `zod` (the versions the app
  uses, so the imported `src/domain` and `viewer3d` code runs unchanged), `@fontsource-variable/inter` (the
  font files the app self-hosts). Dev: `@remotion/eslint-plugin` (Remotion's rules against
  non-deterministic code), `@tanstack/eslint-config`, `eslint`, `eslint-plugin-react-hooks`, `prettier`,
  `typescript`, `vitest`, `@types/*` (the app's tools and versions, for the same checks), `tsx` (runs the
  render scripts in TypeScript). Alternative considered: running Remotion from the root package; rejected,
  see the first decision.
- 2026-12-12, no Remotion license key is passed (no `--license-key`), so nothing is sent to Remotion. The free
  license covers an individual or a company of up to 3 people.
- 2026-12-12, `npx remotion skills add` did not run ("could not determine executable to run"); the skill's
  files were read from Remotion's repository instead, and the current docs on remotion.dev.
- 2026-12-12, the "fits" verdict is blue, not green as the brief's draft says: the app shows "Fits" in its UI
  blue (`VerdictPill` on the home page) and has no green. One token, `COLORS.verdictOk` in `src/theme.ts`.
  "Blocks the door" is the app's red, and the door's swing is filled red while it is blocked.
- 2026-12-12, prices stay in CZK in the English versions too (`CZK 48,900`, written the English way by
  `Intl`): the product is launched in Czechia and Slovakia, and the brief asks for prices in CZK.
- 2026-12-12, the product is fictional and neutral: "Pohovka Lund" / "Lund sofa", 220 x 95 x 82 cm,
  18 990 Kč, from `eshop.example` (a reserved example domain, so no real shop is named or linked); the picture
  is a drawn sofa. The room's list (sofa 18 990, dining table 9 990, chairs 4 x 1 990, TV stand 6 990, coffee
  table 4 970) sums to 48 900 Kč against a budget of 60 000 Kč, the brief's example.
- 2026-12-12, what the videos show is what the app does: the verdicts come from the app's rules on the plan
  in that frame (`doorBlockingItemIds`); the product is read from a shop's page by its link (the app's
  product dialog); A3 shows the guided page's four steps (Picture, Prepare, Read, Check), its Beta mark, the
  app's own progress lines (rooms and doors and windows found, checking the draft) with the real counts of the
  flat (5 rooms, 7 openings), and a line saying the clip is sped up (reading takes 30-40 s). The draft is
  shown over the picture as on the Check step. The developer's sheet is drawn here, in a generic brochure
  style ("Byt B.204", no developer named).
- 2026-12-12, the scenes cut hard from one to the next (each one ends with its own short exit, captions rise
  out); a caption two scenes share (A3's "Plán je hotový za chvilku.") stays without re-entering.
- 2026-12-12, the 3D scene uses the app's "low walls" height (1000 mm) so the furnished rooms are seen from
  the doll's-house view, and the app's model-view lights (ambient 2.4, two directional lights). The app's
  `Lighting` component is not reused: it animates with `useFrame`, which Remotion does not drive.
- 2026-12-12, the plan fades out under the caption (`PLAN_FADE` in `src/layout/frame.ts`): seen close up, the
  plan runs to the top of the frame, and a caption over walls was hard to read.
- 2026-12-12, room names on the plan are placed by hand (`LABELS` in `src/plan/flat.ts`) instead of the app's
  `roomCaptionPoint`: at this size a name must also keep clear of the size tags and the verdict; the bathroom
  door and the hall wardrobe were moved in the fixture so the bathroom's name fits.
- 2026-12-12, determinism. The first check found 237 of A1-cs's 660 frames different between two renders
  (anti-aliased edge pixels, mostly 1/255, a size tag's text by up to a pixel), all in the page-drawn
  scenes; the 3D scene was already identical. Software GL (`--gl=swangle`) did not help (123 frames
  differed), nor one render tab. The cause is Chrome repainting only what changed since the frame the same
  tab drew before, which depends on how frames are shared among tabs. Fix: `SceneSwitch` gives every
  page-drawn scene a new element tree each frame (`key={frame}`), so each frame is painted whole, and the
  renders rasterise and composite on the CPU in one thread (`scripts/chromium.ts`: Chrome flags
  `disable-gpu-rasterization`, `disable-gpu-compositing`, `num-raster-threads=1`; ANGLE GL stays for the 3D
  scene, which renders reliably with it, so software GL was not needed and the isometric fallback was not
  built). Result: A1-cs and A3-en rendered twice, 0 of 660 and 0 of 459 frames differ (`pnpm determinism`), and two renders of `A1-cs.mp4` have the same
  SHA-256 (`01d14e81…d2cf25`).
