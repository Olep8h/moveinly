# The walk, slice 1: view fixes (owner's preview notes of 2026-12-05)

> Executed natively (superpowers:executing-plans), as slice 1 was. Spec: `docs/superpowers/specs/2026-12-05-walkthrough-design.md`; the owner's notes are the requirements below.

**Goal:** walking shows the flat: a wider view, a start and a room entry that look where most is seen, key presses that always move, a floor that is not white.

## Requirements (owner, 2026-12-05, verbatim values)
- Field of view while walking about 70° vertical, changed smoothly on the way in and out; the model view keeps 45°.
- At the start and after "Go to", look where most is seen: towards the farthest point of the room or the centre of its furniture, not into the nearest wall.
- Every key press moves at least about 25 cm or turns about 10°; holding moves smoothly.
- Dragging to look must work every time (the owner saw only the first drag turn).
- The floor gets a neutral warm colour in this slice.
- Screenshots: start, after "Go to" into each room, at a narrow passage, on test1 and "it's my apartment".

## Tasks
1. **Domain `viewHeading(plan, room, from, fallback)`** (`src/domain/scene/walkStart.ts`): the unit vector from `from` to the centre of the room's furniture (items by `itemsInRoom`, rugs too) when it is at least 1 m away, else to the room's contour point farthest from `from`; `fallback` when the room has neither. `walkStart` and `roomEntry` use it for every pose.
   Tests: a start by the windows of a furnished room looks at the furniture; an empty room looks at its farthest corner; furniture under 1 m away gives the farthest corner.
2. **Field of view** (`walk/walkFov.ts`): `WALK_FOV = 70`, `MODEL_FOV = 45`, `fovTarget(mode)`, `fovStep(current, target, seconds)` at 25° per 1.2 s; `WalkMotion` eases the camera's `fov` each frame (`updateProjectionMatrix`, `invalidate` until reached); reduced motion sets it at once. Tests: the pure step; e2e reads `data-walk-fov`.
3. **Key presses** (`walk/walkCamera.ts`, `useWalk.ts`, `WalkMotion.tsx`): a press that is let go sooner than `minHoldMs(key)` (250 mm at walking speed; 10° at turning speed) is held until then; reduced motion: one step of `KEY_STEP` 250 mm / `KEY_TURN` 10°, and a held key repeats a step at most every 200 ms. Tests: `minHoldMs`; e2e: 5 quick presses of S move at least 1 m; 3 quick presses of the left arrow turn at least 25°.
4. **Looking around**: the heading is noted after every drag (`onLooked`, `data-walk-heading`); a trackpad's two-finger swipe or a mouse wheel turns (deltaX) and tilts (deltaY) the head while walking (`wheelLook`). Tests: e2e drags four times, after a click, a key and "Go to", each turns; a wheel turns.
5. **Floor colour**: `viewerTheme.floor` a warm neutral (`#e6dccb`), ceiling stays white.
6. **Screenshots and docs**: a script (`scripts/screenshots/walk.ts`, not in the suite) takes the walk's pictures of plans given as JSON files; CLAUDE.md and the decision log.

## Review Focus
- A room whose furniture centre is behind a wall of an L-shaped room (the heading points into a wall): accepted for now, noted.
- A key pressed and let go during a glide.
- Field of view while leaving the 3D view in the middle of a walk.
