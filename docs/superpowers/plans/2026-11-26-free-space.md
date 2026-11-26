# Free Space Around an Item Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `freeSpaceAround(plan, itemId, options?)` (the cross) and `fitsInPlace(plan, itemId, size)` (exact check plus position) in `src/domain`, on the same rules as today's overlap, door and window warnings.

**Architecture:** The per-item tests are taken out of `collidingItemIds`, `doorBlockingItemIds` and `windowBlockingItemIds` and shared.
A **limit** is one thing the candidate must not overlap: a predicate plus its convex pieces.
- **Reach** is found per limit and per side by bisection on that limit's predicate. Overlap only grows as a side moves out; for items there is the one `fitsUnder` area switch on top of it, which is handled explicitly.
- **Sliding** checks a short list of candidate positions with the exact predicate. The list is the centred position, the ends of the range, the edges of each limit's blocked interval and the half-cover points of windows.

All of this works in the item's own frame.

**Tech Stack:** TypeScript strict, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-25-free-space-design.md`

## Global Constraints

- Pure TS in `src/domain` (an ESLint rule forbids React and app code there); other code imports from `#/domain`.
- Integer millimetres in results. Reach is rounded **down**. `centre` is whole mm, rounded so that the product still fits: check the rounded position.
- `MAX_REACH = 10_000`, `ANCHOR_GAP = 10`, and the overlap tolerance is the existing `OVERLAP_TOLERANCE` (0.5 mm) through `convexPolygonsOverlap`.
- Sides: `left`, `right`, `back`, `front` in the item's frame (`itemPolygon`: unturned, the back is the top edge, Y down).
- The warnings behave exactly as before: every existing test in `src/domain/geometry/items.test.ts` stays green, unchanged.
- Files stay under about 250 lines; one responsibility per file.
- Railings need nothing special: `roomWalls` already gives a railing edge a 50 mm band (`RAILING_THICKNESS`), so it is a building limit like a wall. The spec's "zero thickness" remark is wrong, and Task 5 corrects it.
- **Sliding** is exact when the candidate is made of rectangles (rect, L, U).
  For an ellipse, the edges of the blocked intervals are taken from the bounding box of each piece, and then checked exactly. This can only miss a free position (an answer of "no"); it never says "fits" wrongly, which is in line with the anti-goal.

## Review Focus

1. An item turned by an angle that is not a right angle, next to a wall at the same angle: the reach must be measured in the item's own frame (Task 3 test "turned by 30°").
2. A plan with no rooms, or an item outside every room: all reach is null, and `fitsInPlace` fits at the stand-in's own centre (Task 3 and Task 4 tests).
3. A stand-in that itself stands on something (a lamp on a table): what is under it is not a limit (Task 3 test).
4. Sizes that are not positive finite numbers (0, negative, NaN) given to `fitsInPlace`: answer `null`, never a fit (Task 4 test).
5. Sliding and pocket doors, and passages, have no swing and never limit (Task 2 test).

---

### Task 1: Shared limit rules

**Files:**
- Modify: `src/domain/geometry/items.ts` (export `itemsCollide`; add `buildingObstacles`)
- Modify: `src/domain/plan/clearance.ts` (split into zones plus per-item tests)
- Test: `src/domain/geometry/items.test.ts` (existing tests only; nothing new is needed)

**Interfaces:**
- Produces:
  - `buildingObstacles(plan: PlanDocument): Point[][]`: the convex pieces of room walls (thickness > 0, so railings too), free walls and columns. Today this list is the `obstacles` const inside `collidingItemIds`.
  - `itemsCollide(a: Item, b: Item): boolean`: exported, with its body unchanged.
  - In `clearance.ts`:
    - `interface DoorSwing { area: Point[]; top: number }` and `doorSwings(plan: PlanDocument): DoorSwing[]`;
    - `blocksDoor(item: Item, swing: DoorSwing): boolean`, which holds the flat check, the `ignoreOverlap` check, `item.elevation < swing.top` and the overlap;
    - `interface WindowZone { line: HostLine; near: number; far: number; area: Point[]; bottom: number; top: number }` and `windowZones(plan: PlanDocument): WindowZone[]`;
    - `coversWindow(item: Item, zone: WindowZone): boolean`, which holds the `ignoreOverlap` check and the current height and width rule.
  - `collidingItemIds`, `doorBlockingItemIds` and `windowBlockingItemIds` are rewritten on top of these, with the same results.

- [ ] **Step 1: Run the warning tests on `dev` and note that they pass**

Run: `pnpm vitest run src/domain/geometry/items.test.ts`
Expected: PASS

- [ ] **Step 2: Move the code into the named functions; the three warning functions become loops over them**

- [ ] **Step 3: Run the same tests, the type check and the linter**

Run: `pnpm vitest run src/domain && pnpm typecheck && pnpm lint`
Expected: PASS, with no change to any test file.

- [ ] **Step 4: Commit**

```bash
git add src/domain/geometry/items.ts src/domain/plan/clearance.ts
git commit -m "refactor(domain): share the overlap, door and window rules"
```

### Task 2: Candidate and limits

**Files:**
- Modify: `src/domain/geometry/polygon.ts` (add `clipConvex`)
- Create: `src/domain/plan/freeSpaceLimits.ts`
- Test: `src/domain/geometry/polygon.test.ts`, `src/domain/plan/freeSpaceLimits.test.ts`

**Interfaces:**
- Consumes: Task 1, and `stackOf` from `stacking.ts`.
- Produces:
  - `clipConvex(subject: ReadonlyArray<Point>, clip: ReadonlyArray<Point>): Point[]`: the intersection of two convex polygons (Sutherland–Hodgman). An empty array means they do not meet. Either winding is accepted.
  - `type FreeSide = 'left' | 'right' | 'back' | 'front'` and `type LimitKind = 'building' | 'item' | 'door' | 'window'`.
  - `candidateOf(item: Item, size: { width: number; depth: number; height: number }): Item`:
    - the stand-in with the new sizes;
    - an `l`/`u` notch keeps its mm sizes, and becomes `{ kind: 'rect' }` when the schema checks in `schema.ts:375-393` would refuse it at the new size;
    - `clearanceUnder` is kept only when it is below the new height;
    - `seatHeight` is limited to the new height;
    - `ignoreOverlap` is removed.
  - `interface Limit { kind: LimitKind; pieces: Point[][]; blocks(candidate: Item): boolean }`. `pieces` are in plan coordinates.
  - `limitsAround(plan: PlanDocument, item: Item): Limit[]`:
    - one limit per building piece;
    - one per other item, leaving out `stackOf(plan, item.id)` (which holds the item itself) and items with `ignoreOverlap`; its `blocks` is `itemsCollide`;
    - one per door swing (`blocksDoor`);
    - one per window zone (`coversWindow`);
    - for a building piece, `blocks` is `parts.some(part => convexPolygonsOverlap(part, piece))`.
  - `interface ItemFrame { toLocal(p: Point): Point; toPlan(p: Point): Point }` and `itemFrame(item: Footprint): ItemFrame`: a turn and a shift into the frame of `itemPolygon` and back.

- [ ] **Step 1: Write the failing tests**

```ts
// polygon.test.ts
describe('clipConvex', () => {
  it('gives the shared part of two squares, and nothing for squares apart', () => {
    const a = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]
    const b = a.map((p) => ({ x: p.x + 5, y: p.y + 5 }))
    expect(boundingBox(clipConvex(a, b))).toEqual({ minX: 5, maxX: 10, minY: 5, maxY: 10 })
    expect(clipConvex(a, a.map((p) => ({ x: p.x + 20, y: p.y })))).toEqual([])
  })
})

// freeSpaceLimits.test.ts. Room 4000 x 3000 at the origin, as in align.test.ts.
describe('candidateOf', () => {
  it('takes the new sizes and drops ignoreOverlap', () => {
    const c = candidateOf({ ...sofa, ignoreOverlap: true }, { width: 2400, depth: 950, height: 850 })
    expect(c).toMatchObject({ x: sofa.x, y: sofa.y, width: 2400, depth: 950, height: 850 })
    expect(c.ignoreOverlap).toBeUndefined()
  })
  it('keeps an L notch in mm, and makes a rect when the notch no longer fits', () => {
    const corner = { ...sofa, shape: { kind: 'l', cutSide: 'right', cutWidth: 1200, cutDepth: 500 } }
    expect(candidateOf(corner, { width: 2600, depth: 1600, height: 800 }).shape).toEqual(corner.shape)
    expect(candidateOf(corner, { width: 1100, depth: 1600, height: 800 }).shape).toEqual({ kind: 'rect' })
  })
  it('keeps clearanceUnder only below the new height', () => {
    const desk = { ...sofa, clearanceUnder: 700, height: 750 }
    expect(candidateOf(desk, { width: 1200, depth: 600, height: 600 }).clearanceUnder).toBeUndefined()
  })
})

describe('limitsAround', () => {
  it('leaves out the item, what stands on it, and items the user said may overlap', () => {
    // table, a lamp with standsOn: table.id, and a chair with ignoreOverlap
    expect(limitsAround(planWith(table, lamp, chair), table).filter((l) => l.kind === 'item')).toHaveLength(0)
  })
  it('a rug never blocks; a shelf hung at 1500 blocks only a tall candidate', () => {
    const [rugLimit] = limitsAround(planWith(sofa, rug), sofa).filter((l) => l.kind === 'item')
    expect(rugLimit.blocks(candidateOf(sofa, { width: 4000, depth: 900, height: 800 }))).toBe(false)
    const [shelfLimit] = limitsAround(planWith(sofa, shelf), sofa).filter((l) => l.kind === 'item')
    const over = { width: 3000, depth: 900 }
    expect(shelfLimit.blocks(candidateOf(sofa, { ...over, height: 800 }))).toBe(false)
    expect(shelfLimit.blocks(candidateOf(sofa, { ...over, height: 2000 }))).toBe(true)
  })
  it('a sliding door and a passage give no door limit', () => {
    expect(limitsAround(planWithOpenings(slidingDoor, passage), sofa).filter((l) => l.kind === 'door')).toEqual([])
  })
})

describe('itemFrame', () => {
  it('sends the back middle of a turned item to (0, -depth/2) and back', () => {
    const turned = { ...sofa, x: 450, y: 1500, rotation: 270 }
    const frame = itemFrame(turned)
    expect(frame.toLocal({ x: 0, y: 1500 })).toMatchObject({ x: 0, y: -450 })
    expect(frame.toPlan({ x: 0, y: -450 })).toMatchObject({ x: 0, y: 1500 })
  })
})
```

The fixtures `planWith`, `planWithOpenings`, `table`, `lamp`, `chair`, `rug` and `shelf` are local to the test file; the implementer chooses their sizes. The shelf stands over the sofa's right end at elevation 1500. The sliding door uses `operation: 'sliding'`.

- [ ] **Step 2: Run them, expect FAIL** (`clipConvex`, `candidateOf` and `limitsAround` are not defined)

Run: `pnpm vitest run src/domain/geometry/polygon.test.ts src/domain/plan/freeSpaceLimits.test.ts`

- [ ] **Step 3: Implement** `clipConvex` in `polygon.ts`, and the rest in `freeSpaceLimits.ts`.

- [ ] **Step 4: Run them, expect PASS; then `pnpm typecheck && pnpm lint`**

- [ ] **Step 5: Commit**

```bash
git add src/domain/geometry/polygon.ts src/domain/geometry/polygon.test.ts src/domain/plan/freeSpaceLimits.ts src/domain/plan/freeSpaceLimits.test.ts
git commit -m "feat(domain): the candidate and the limits around an item"
```

### Task 3: `freeSpaceAround`

**Files:**
- Create: `src/domain/plan/freeSpace.ts`
- Modify: `src/domain/index.ts` (add `export * from './plan/freeSpace'`)
- Test: `src/domain/plan/freeSpace.test.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `MAX_REACH = 10_000` and `ANCHOR_GAP = 10`.
  - `interface FreeSpace { reach: Record<FreeSide, number | null>; maxWidth: number | null; maxDepth: number | null; height: number; conflicts: LimitKind[] }`, as in the spec.
  - `freeSpaceAround(plan: PlanDocument, itemId: string, options?: { height?: number }): FreeSpace | null`.
  - For Task 4, exported but not re-exported from `#/domain` by name:
    - `interface PlaceMeasure extends FreeSpace { contact: Record<FreeSide, number | null> }`. `contact` is, in the item's frame, the coordinate of the contact line on each side that is **against** something. A side is against something when its reach is `ANCHOR_GAP` (10) or less, and the contact line is then the side moved out by its reach; or when it overlaps a building piece, and the contact line is then the face of that piece (step 2 below). It is null on every other side.
    - `measurePlace(plan, item, height, limits): PlaceMeasure`.

**Algorithm (the part the tests do not fix):**
1. `limits = limitsAround(plan, item)`. The candidate at the stand-in's size and at `height` is `base`.
2. **Conflicts.** For each limit with `blocks(base)`, add its kind to `conflicts` (no repeats, in the order building, item, door, window).
   - A **building** piece that blocks: `clipConvex` each part of `base` with the piece, and take the bounding box of the result in the item's frame.
   - The piece is **on** `back` when `maxY < 0`, on `front` when `minY > 0`, on `left` when `maxX < 0`, and on `right` when `minX > 0`. It can be on two sides at a corner; when it is on no side, it is on all four.
   - Those sides get reach 0. Their contact line is the box edge nearest the middle (`maxY` for back, `minY` for front, `maxX` for left, `minX` for right).
   - All other limits that block `base` are dropped from the reach.
3. **Reach of a side.** `grown(g)` is the candidate with that side moved out by `g` mm (width or depth + `g`, centre shifted by `g / 2` along that side's direction in plan coordinates).
   - For each remaining limit, find the first integer `g` in `1..MAX_REACH` where `blocks(grown(g))`:
     - find by bisection the first `g0` where some part overlaps some piece;
     - if `blocks(grown(g0))`, that is the hit;
     - otherwise (an item exempted by `fitsUnder`), find by bisection the first `g` in `g0..MAX_REACH` where `blocks` becomes true, or none.
   - Skip a limit whose pieces do not meet the strip that the side would sweep at `MAX_REACH` (a bounding box test); this is only for speed.
   - Reach = (smallest hit over the limits) − 1, or null when there is no hit.
   - When a building piece already put this side at 0, it stays 0.
4. `maxWidth = width + left + right` (null when either is null); the same for `maxDepth`.

- [ ] **Step 1: Write the failing tests** (room 4000 × 3000 at the origin, `createEmptyPlan` defaults: walls 150, ceiling 2600)

```ts
const at = (x: number, y: number, extra: Partial<Item> = {}) => ({ ...make({ x, y }), ...extra }) // sofa 2000 x 900 x 800
it('a sofa against the top wall in the middle', () => {
  const sofa = at(2000, 450)
  expect(freeSpaceAround(plan(sofa), sofa.id)).toEqual({
    reach: { left: 1000, right: 1000, back: 0, front: 2100 },
    maxWidth: 4000, maxDepth: 3000, height: 800, conflicts: [],
  })
})
it('measures a turned item in its own frame', () => {
  const sofa = at(450, 1500, { rotation: 270 }) // back to the left wall
  expect(freeSpaceAround(plan(sofa), sofa.id)?.reach).toEqual({ left: 500, right: 500, back: 0, front: 3100 })
})
it('turned by 30° beside a free wall at 30°: the back reach is the gap', () => {
  // A free wall 100 thick at 30°, its face 100 mm behind the sofa's back; no room.
  expect(reach.back).toBeGreaterThanOrEqual(99)
  expect(reach.back).toBeLessThanOrEqual(100)
})
it('an armchair stops the right side; a rug does not; a hung shelf only for a tall height', () => {
  // armchair 400 x 900 x 800 at x 3600, y 450 -> right 400
  // a rug 400 x 900 x 10 there instead -> right 1000
  // a shelf 400 x 300 x 300 at x 3600, y 150, elevation 1500 -> right 1000; with { height: 2000 } -> 400
})
it('a door swing stops the reach at its arc; a cabinet above the door top does not', () => {
  // door in the right wall (edge from room.points[1]), offset 100, hinge start, swing inward:
  // its area spans x 3200..4000, y 100..900 -> reach.right 200
  // a wall cabinet elevation 2100 in the same place is not stopped by the door
})
it('a window limits only a tall height, and only past half its glass', () => {
  // window in the top wall at offset 1000 (x 1000..2200, sill 900, top 2300)
  // sofa 1000 x 900 at x 3200, y 450
  // height 800 -> left 2700 (the wall); { height: 2000 } -> left 1100 (covers 600 of 1200 at most)
})
it('a lamp on the table does not limit the table, and the table does not limit the lamp', () => {})
it('names a conflict and measures around it', () => {
  // door in the top wall at offset 2700, swing inward; sofa at x 2000, y 450 overlaps it
  // -> conflicts ['door'], reach.right 1000
})
it('a sofa 5 mm into the wall behind it: back 0, the rest as usual', () => {
  const sofa = at(2000, 445)
  expect(freeSpaceAround(plan(sofa), sofa.id)).toMatchObject({
    reach: { left: 1000, right: 1000, back: 0, front: 2105 }, conflicts: ['building'],
  })
})
it('a table on a balcony stops at the railing', () => {
  // a balcony 3000 x 1200 with every edge boundary 'railing'; a table 1200 x 600 in the middle -> reach 900 / 300 each way
})
it('nothing within 10 m: null reach and null maxima', () => {
  // no rooms -> every reach null, maxWidth null, maxDepth null
})
it('null for an unknown id', () => { expect(freeSpaceAround(plan(), 'nope')).toBeNull() })
```

Turn the comments into assertions with the numbers given. Build the openings with `createOpening(type, host, offset, line)`, as `items.test.ts:392-404` does.

- [ ] **Step 2: Run, expect FAIL** (`freeSpaceAround` is not defined)

Run: `pnpm vitest run src/domain/plan/freeSpace.test.ts`

- [ ] **Step 3: Implement `freeSpace.ts` by the algorithm above, and add the export to `src/domain/index.ts`**

- [ ] **Step 4: Run, expect PASS; then `pnpm typecheck && pnpm lint`**

- [ ] **Step 5: Commit**

```bash
git add src/domain/plan/freeSpace.ts src/domain/plan/freeSpace.test.ts src/domain/index.ts
git commit -m "feat(domain): free space around an item"
```

### Task 4: `fitsInPlace`

**Files:**
- Create: `src/domain/plan/fitsInPlace.ts`
- Modify: `src/domain/index.ts` (add `export * from './plan/fitsInPlace'`)
- Test: `src/domain/plan/fitsInPlace.test.ts`

**Interfaces:**
- Consumes: `measurePlace` and `PlaceMeasure` (Task 3); `candidateOf`, `limitsAround` and `itemFrame` (Task 2).
- Produces:
  - `type Fit = { fits: true; centre: Point } | { fits: false; reason: 'too-tall' | 'no-room' }`.
  - `fitsInPlace(plan: PlanDocument, itemId: string, size: { width: number; depth: number; height?: number }): Fit | null`. It returns null for an unknown id, or when a size is not a positive finite number.

**Algorithm:**
1. `height = size.height ?? item.height`. If `item.elevation + height > plan.ceilingHeight`, the answer is `too-tall`.
2. `m = measurePlace(plan, item, height, limits)`. A side is **against** something when `m.contact[side] !== null`.
3. Depth, in the item's frame:
   - back against: `y0 = m.contact.back`;
   - else front against: `y0 = m.contact.front - D`;
   - else `y0 = -D / 2`.
4. Width:
   - both sides against: `x0 = -W / 2`;
   - left only: `x0 = m.contact.left`;
   - right only: `x0 = m.contact.right - W`;
   - neither: slide `x0` within `[lo, hi]`, where `lo = min(w / 2 - W, -w / 2)` and `hi = max(-w / 2, w / 2 - W)`, starting from `p0 = -W / 2`.
5. **Candidate positions when sliding**, each rounded to whole mm (`ceil` for a left end, `floor` for a right end):
   - `p0`, `lo` and `hi`;
   - for every limit piece and every part of the candidate: clip the piece to the part's band in Y (using `clipConvex` with a wide rectangle in the item's frame) and take the X range `[qMin, qMax]`. The blocked interval for the left end is `(qMin - partRight, qMax - partLeft)`, and both its ends are positions. For an ellipse, the part's bounding box is used;
   - for every window, the positions where the candidate's extent along the window line covers exactly half of the window.

   Keep those in `[lo, hi]`, sort them by distance to `p0` (left first on a tie), and take the first where no limit `blocks` the candidate placed there.
6. `centre = toPlan` of the middle of the box `[x0, x0 + W] × [y0, y0 + D]`, rounded to whole mm. Check the rounded position again with every limit. If it is blocked there, the answer is `no-room`.

- [ ] **Step 1: Write the failing tests**, in the same room and with the same helpers as Task 3 (copy them; do not import them from another test file).

```ts
it('a wider sofa slides left, away from a door', () => {
  // door in the top wall at offset 3150 (x 3150..3950); stand-in 2000 at x 2000, y 450
  expect(fitsInPlace(p, sofa.id, { width: 2400, depth: 900 })).toEqual({ fits: true, centre: { x: 1950, y: 450 } })
})
it('in a corner a wider product grows away from the wall', () => {
  // stand-in at x 1000 (left side against the left wall)
  expect(fitsInPlace(p, sofa.id, { width: 2400, depth: 900 })).toEqual({ fits: true, centre: { x: 1200, y: 450 } })
})
it('a deeper product grows forward from the wall', () => {
  expect(fitsInPlace(p, sofa.id, { width: 2000, depth: 1000 })).toEqual({ fits: true, centre: { x: 2000, y: 500 } })
})
it('a low product fits under a wall cabinet, a tall one does not', () => {
  // sideboard 1000 x 400 x 800 at x 3500, y 200 (top right corner); cabinet 400 x 350 x 700 at x 3600, y 175, elevation 1500
  // { width: 1000, depth: 400, height: 900 } -> fits; height 2000 -> { fits: false, reason: 'no-room' }
})
it('too tall for the ceiling', () => {
  expect(fitsInPlace(p, sofa.id, { width: 2000, depth: 900, height: 2700 })).toEqual({ fits: false, reason: 'too-tall' })
})
it('the cross is not a promise: 2600 at depth 950 and 1100 at width 2200, yet not 2600 x 1100', () => {
  // stand-in 2200 x 950 at x 2000, y 475
  // bookcases 300 x 1500 x 2000 at x 550 and at x 3450 (y 750)
  // coffee tables 450 high: x 1000..3000 y 1100..1500, and x 3150..3300 y 1000..1500
  // freeSpaceAround -> maxWidth 2600, maxDepth 1100
  // fits { 2600, 950 } and { 2200, 1100 }; { 2600, 1100 } -> no-room
})
it('the place already blocks a door: the same size does not fit, a narrower one slides clear', () => {
  // door in the top wall at offset 2700; stand-in 2000 at x 2000, y 450
  // { 2000, 900 } -> no-room; { 1700, 900 } -> fits at { x: 1850, y: 450 }
})
it('a sofa drawn 5 mm into the wall: the product stands flush with the face', () => {
  // stand-in at y 445 -> { 2000, 900 } fits at { x: 2000, y: 450 }
})
it('with nothing around, it fits where the stand-in is', () => {
  // no rooms; stand-in at (500, 500) -> { 3000, 1000 } fits at { x: 500, y: 500 }
})
it('null for an unknown id or a size that is not a positive number', () => {
  for (const width of [0, -1, Number.NaN, Infinity]) expect(fitsInPlace(p, sofa.id, { width, depth: 900 })).toBeNull()
  expect(fitsInPlace(p, 'nope', { width: 1, depth: 1 })).toBeNull()
})
it('what fits raises no warning once it stands there', () => {
  // For every fits:true case above: drop stackOf(plan, standIn.id), put candidateOf(standIn, size)
  // at the given centre in place of the stand-in, then expect collidingItemIds, doorBlockingItemIds
  // and windowBlockingItemIds not to contain its id.
})
```

- [ ] **Step 2: Run, expect FAIL** (`fitsInPlace` is not defined)

Run: `pnpm vitest run src/domain/plan/fitsInPlace.test.ts`

- [ ] **Step 3: Implement `fitsInPlace.ts` by the algorithm above, and add the export**

- [ ] **Step 4: Run, expect PASS; then run `pnpm test && pnpm typecheck && pnpm lint && pnpm format:check`**

- [ ] **Step 5: Measure once, without committing:** a temporary test that builds a plan of 50 items and 20 openings and times 500 calls of `fitsInPlace` and 100 calls of `freeSpaceAround`.
  - Write the per-call times in the ledger.
  - If they are over 1 ms and 5 ms, report it at the final review and do not optimise yet.
  - Delete the temporary test.

- [ ] **Step 6: Commit**

```bash
git add src/domain/plan/fitsInPlace.ts src/domain/plan/fitsInPlace.test.ts src/domain/index.ts
git commit -m "feat(domain): whether a product fits in an item's place, and where"
```

### Task 5: Documents

**Files:**
- Modify:
  - `CLAUDE.md`: a domain bullet after "Placing furniture by what is around it"; `freeSpace.ts` in the words of the bullet;
  - `docs/plans/2026-11-24-phase-3b-roadmap.md`: block C status (C1 and C2 done);
  - `docs/superpowers/specs/2026-11-25-free-space-design.md`: railings have a 50 mm band, and the ellipse caveat;
  - `docs/PLAN.md`: a decision log line for 2026-11-26, saying the spec is approved with the owner's L/U answer.

- [ ] **Step 1: Write the bullet.** Say that `freeSpaceAround` gives the reach per side in the item's frame, with the height and the conflicts, and that `fitsInPlace` gives a fit with a centre, or `too-tall` / `no-room`.
  Say that the rules are shared with the warnings (`buildingObstacles`, `itemsCollide`, `blocksDoor`, `coversWindow`), and that there is no UI yet (C3–C4).

- [ ] **Step 2: Run `pnpm format:check`**, then commit.

```bash
git add CLAUDE.md docs/
git commit -m "docs: free space around an item is built (C2)"
```
