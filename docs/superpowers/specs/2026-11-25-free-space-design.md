# Free space around an item (Phase 3b, C1–C2)

Date: 2026-11-25. Roadmap: `docs/plans/2026-11-24-phase-3b-roadmap.md`, block C.

## Intent

A person puts a stand-in item on the plan, for example "sofa 220 × 95", and later asks "which real products fit here?" (C3–C4).
No shop has a plan with real sizes, so this filter is what sets moveinly apart. C1–C2 build only the part in `src/domain`:
how much room the stand-in's place has, and whether a given product fits there and where it would stand.
There is no interface yet, and no catalogue.

## Goals

- `freeSpaceAround(plan, itemId, options?)`: how far each side of the item can move out before it runs into something (the "cross").
  It is shown on the plan later and gives a quick idea of the room.
- `fitsInPlace(plan, itemId, size)`: an exact answer for one product size. It says whether the product fits, and if it does, where its centre goes.
- Both take a height. Room depends on height: a low sofa can stand under a window and under a wall cabinet, but a wardrobe cannot.
- The rules are the editor's own: the same walls, overlaps, door swings and window rule that the warnings use today. The rules are not copied: they are shared.

## Non-goals

- Interface, ranking, "snug" (впритык), taste match and price: C3–C4.
- Moving other furniture. Turning the product by 90°: a product's front is its front.
- Letting a product move away from the stand-in's place. The owner chose this on 2026-11-25: the product grows from the stand-in's place.
  It may slide along its width while it still covers the place (see "Where a product stands").
- Learning a product's own notch: shops give only overall sizes, so an L or U product is taken to have the stand-in's notch (see "The candidate"; owner's decision, 2026-11-26).

## Anti-goals

- Saying "fits" when it does not. Someone would buy a sofa on that answer. When in doubt, answer "no", and round reach down.
- Rules that drift apart from the warnings: a product that `fitsInPlace` accepts must raise no overlap, door or window warning once it stands there.
- Slow answers: C3 asks `fitsInPlace` for hundreds of products at once in the browser.
  Target: under 1 ms for one product on a plan of 50 items and 20 openings, and under 5 ms for `freeSpaceAround`. This is not a test, but measure it once.

## Approaches considered

1. **Cross only**: four reaches, so the widest at the current depth and the deepest at the current width.
   Simple to compute and to show. But it says "fits" wrongly: the room around an item is often not a rectangle.
   For example, 260 × 95 and 220 × 110 both fit, but 260 × 110 does not, because a table stands in front of one end.
2. **Staircase**: a list of "depth up to D → width up to W" pairs. It is exact and quick to check a product against.
   But it is hard to show, and hard to compute when the place can grow both ways on both axes.
3. **Cross for showing, plus an exact check per product** (chosen by the owner, 2026-11-25).
   The check also gives the position, which C4 needs anyway when the product takes the stand-in's place.

## Terms

- **The item's frame.** The origin is the item's centre. X runs along its width from left to right; Y runs along its depth from back (−) to front (+).
  This is the same frame `itemPolygon` uses: unturned, the back is the top edge on screen. All geometry is worked out in this frame,
  so a turned item gives the same answers as an unturned one.
  The sides are `left`, `right`, `back`, `front` (not `Side` from `align.ts`, which names sides along the plan's axes).
- **The candidate** is the stand-in with another width, depth and height. It keeps its own centre (unless placed otherwise), rotation, elevation and shape kind.
  - A rect stays a rect, and an ellipse stays an ellipse.
  - For an L or U shape, the notch keeps its sizes in mm. If the notch no longer fits the schema rules for the new size, the candidate is a rect.
  - `clearanceUnder` and `seatHeight` are kept, limited to stay below the new height as the schema demands.
  - `ignoreOverlap` is dropped: it is the user's word about the stand-in, not about a product.
- **Limits**: what the candidate must not overlap. Each one has a kind, `building`, `item`, `door` or `window`.
  - `building`:
    - walls of rooms with thickness > 0, free walls and columns, as in `collidingItemIds`;
    - a **railing** (an edge with `boundary: 'railing'`) is among them: `roomWalls` gives it a 50 mm band, so furniture on a balcony stops at the railing.
      An edge with `boundary: 'none'` has no band and is not a limit.
  - `item`: every other item the candidate would collide with by the `itemsCollide` rule (heights compared, `fitsUnder`, rugs never limit).
    The following are left out:
    - the stand-in itself;
    - everything that stands on it, directly or not (`stackOf` without the stand-in): those things move with it;
    - items with `ignoreOverlap`, as today.

    What the stand-in stands on is not a limit, because `fitsUnder` already lets it be.
  - `door`: the area a door's leaf sweeps (`doorSwingArea`), when the candidate's bottom is below the top of the door. It is always a hard limit: the owner's decision.
  - `window`: the candidate must not cover more than half of a window both sideways and in height. This is the `windowBlockingItemIds` rule.
    So a candidate low enough is never limited by a window, and a tall one may still stand before up to half of it.
  - An overlap of half a millimetre or less does not count (`OVERLAP_TOLERANCE`), as now.
- **Shared rules.** Take the per-item tests out of `collidingItemIds`, `doorBlockingItemIds` and `windowBlockingItemIds`:
  - the building obstacles of a plan;
  - "these two items collide";
  - "this item is in this door's way";
  - "this item covers this window".

  Then both the warnings and this feature call them. The warnings must behave exactly as before, and their tests stay green.

## `freeSpaceAround(plan, itemId, options?: { height?: number }): FreeSpace | null`

Null for an unknown id. `height` defaults to the item's own height.

```ts
type FreeSide = 'left' | 'right' | 'back' | 'front'
type LimitKind = 'building' | 'item' | 'door' | 'window'

interface FreeSpace {
  /** How far (mm, whole, rounded down) the side can move out with the other three staying where they are; null when nothing stops it within MAX_REACH. */
  reach: Record<FreeSide, number | null>
  /** width + left + right; null when either side has no limit. */
  maxWidth: number | null
  /** depth + back + front; null when either has no limit. */
  maxDepth: number | null
  /** The height the room was measured for. */
  height: number
  /** Kinds of limit the item's own place already breaks (it overlaps a wall, a door's swing...). Empty when the place is free. */
  conflicts: LimitKind[]
}
```

- A side's reach is the **first contact**: the side moves out one millimetre at a time, with the other sizes and the given height kept, and the reach is the last whole millimetre before the candidate overlaps a limit.
  Growing further may clear that limit again: `fitsUnder` compares areas, so a candidate that grows can stop counting as being in a small neighbour's way. That later room is not counted.
  So the reach answers "how far before it runs into something", and that is safer than counting the later room.
- **A place that is not free.** Each limit is tested on its own: one wall piece (a room's edge, a free wall, a column, a railing), one item, one door, one window.
  - A limit the item already overlaps where it stands goes into `conflicts` by its kind.
  - An item, a door or a window the item already overlaps is left out of the reach. The cross then still says how much room there is "apart from the problem already there", and the interface can name the problem.
  - A **building** piece the item already overlaps is not left out, because the reach would then run through a wall.
    Its overlap with the item, in the item's frame, is on a side when it lies wholly beyond the item's middle towards that side: a sofa 3 mm into the wall behind it overlaps on the back only.
    The reach of that side is 0, and the piece does not count for the other sides. When the overlap reaches across the middle on both axes, every side is 0.
    This follows the `clearances` rule that an item partly in a wall is against the face it crossed.
- `MAX_REACH = 10_000` mm. Reach beyond it is null: no room in an apartment is that large, and an item outside every room has no limit.
- A side with a reach of `ANCHOR_GAP = 10` mm or less is **against** something.

## `fitsInPlace(plan, itemId, size: { width: number; depth: number; height?: number }): Fit | null`

Null for an unknown id. `height` defaults to the item's own height (a product without a stated height is taken to be the stand-in's height).

```ts
type Fit =
  | { fits: true; centre: Point } // the plan point the product's centre goes to, whole mm
  | { fits: false; reason: 'too-tall' | 'no-room' }
```

- `too-tall`: the elevation plus the height is more than `plan.ceilingHeight`. This is the same ceiling `settleStacking` uses, so the two cannot disagree. A room's own `ceilingHeight` is not used here.
- `no-room`: no allowed position has the candidate free of every limit. Here every limit counts, including the ones the stand-in itself already breaks.
- The answer must match the warnings, and a test checks this on every fitting case.
  The test takes the plan and leaves out everything that stands on the stand-in (as the limits do).
  It replaces the stand-in with the candidate as it is: the product's centre, sizes and shape, and the stand-in's elevation and rotation, without settling the stacking.
  Then `collidingItemIds`, `doorBlockingItemIds` and `windowBlockingItemIds` do not name it.
  What happens to the things standing on it, and to a stand-in that itself stands on something, when the product really takes its place, is for C4. It goes through `updateItem` there.

### Where a product stands

The product keeps the stand-in's rotation. Its position is worked out in the item's frame from which sides of the stand-in are **against** something (the `freeSpaceAround` reach at the stand-in's own size and the product's height).
A side that is against something gives the product a **contact line**. This is the stand-in's side moved to where it just meets what it is against:
- out by the reach when there is a gap of up to 10 mm;
- in by the depth of the overlap when the stand-in is a little into a wall.

Then a product is flush against the wall even when the stand-in was drawn a few millimetres off, or a few millimetres into it.

- **Depth never slides.**
  - Back against something: the product's back is on the back contact line, and it grows or shrinks at the front.
  - Otherwise, front against something: the front contact line stays.
  - Otherwise the centre stays on that axis.
- **Width:**
  - Both sides against something: the centre stays.
  - Only the left side: the left contact line stays. Only the right side: the right contact line stays.
  - Neither side: the product may **slide** along its width while it covers the place.
    - Wider than the stand-in: it spans the whole of the stand-in's width.
    - Not wider: it lies within the stand-in's width.

    Of the allowed positions that are free, the one nearest to the stand-in's centre wins. A tie goes to the left.
- The answer is exact to the millimetre: if any position in whole millimetres is free, the product fits.
  The builder chooses the method, for example the centred position plus the positions where an edge of the product meets an edge of a limit, or where it covers exactly half of a window.

### Speed: the contact search stops at 10 mm (2026-12-01)

`fitsInPlace` needs from the free space only which sides are **against** something and where (the contact lines), never how far a side could go. So it asks `contactsOf`, not the whole measure.
Both run the same search. A side's reach is `hit - 1`, where `hit` is the smallest growth, over all limits, at which a limit stops the side; for each limit `hit` is found by bisection between 1 and `MAX_REACH`.
A side is against something exactly when that reach is 10 mm or less, that is when `hit <= ANCHOR_GAP + 1 = 11`. A larger `hit`, or none, gives no contact line, whatever its value. So the search only has to tell "11 or less, and which" from "more than 11".

- The bisection is not changed, only cut short. It takes the same steps as before, and its lower end only rises; its answer is where it ends.
  So once the lower end passes 11, the answer can only be beyond 11, and the search stops. Up to that point every step is a step of the full search, so an answer of 11 or less is the same number, and so is the contact line.
  This holds even where a test switches more than once (an item that fits under another only for a stretch): the steps are the same steps, not a new search.
- Over the limits of one side, only a hit nearer than the nearest so far can change the smallest, so each limit's search is cut at the nearest hit so far minus one (this also serves the whole measure behind `freeSpaceAround`, with the same answers).
- What a side sweeps at a growth does not depend on the limit, so it is worked out once per side and growth and shared by every limit (the same numbers as before, not recomputed).

`fitsInPlace.equivalence.test.ts` holds this to the search as it was (kept only for the test, in `freeSpace.reference.fixture.ts` and `fitsInPlace.reference.fixture.ts`): `fitForPlace`, `fitsInPlace`, `fitAmount` and `freeSpaceAround` give equal answers on two large flats (every item, sizes from 200 mm smaller to 200 mm larger, a side not stated) and on 2000 random plans (`randomPlan.fixture.ts`, seeds from `FIT_EQUIVALENCE_SEED`, 20261201 by default; the failing seed is in the message).
48 cards on the large flat (`pnpm exec tsx scripts/bench/fit-in-place.ts`, median of 7 runs), before → after: sofa 69 → 21 ms, wardrobe 95 → 25 ms, bed 137 → 37 ms on the whole plan; 57 → 15, 82 → 19, 115 → 29 ms on the place's neighbourhood (the cut alone gave about 70 → 49, 93 → 54, 133 → 76 on the whole plan; sharing the sweep gives the rest).
A check at 11 mm alone, without the bisection's own steps (`meets(11)` false, so nothing nearer), would save a further 5-10 % but rests on the sweep growing exactly with every millimetre in floating point and the 0.5 mm overlap tolerance; it was left out.

## Where it lives

- `src/domain/plan/freeSpace.ts` with `freeSpace.test.ts`. It is exported through `#/domain` like the other plan modules.
- The shared rules stay where their warnings are: `geometry/items.ts` for building obstacles and item collisions, `plan/clearance.ts` for doors and windows.
  They are exported from there to the domain, and are not a new public interface unless something outside the domain needs them.
- No change to the plan schema. Nothing is stored.

## Behaviour the tests pin (examples, in mm)

Room 4000 × 3000, walls 100 thick.

1. A sofa 2000 × 900 × 800, centred, back against the top wall:
   - reach: left 1000, right 1000, back 0, front 2100;
   - `maxWidth` 4000, `maxDepth` 3000;
   - `conflicts` empty.
2. The same sofa turned by 90° and set against the left wall gives the same reach in its own frame.
3. An armchair 400 to the right of the sofa stops the right reach at 400. A rug there does not.
   A shelf hung at 1500 does not stop a sofa 800 tall, but it does with `height: 2000`.
4. The door swing in the right wall stops the reach at its arc. An item hung above the top of the door is not stopped.
5. A window 1200 wide in the top wall, sill at 900:
   - a sofa 800 tall is not limited;
   - for `height: 2000` the side stops where the candidate would cover 600 of the window.
6. A lamp standing on a table does not limit the table.
7. A sofa already overlapping a door's swing: `conflicts` is `['door']`, and the reach is measured without that door.
   `fitsInPlace` with the same size says `no-room`. A product 300 narrower fits, slid within the stand-in's width away from the door.
   A sofa drawn 5 mm into the wall behind it has back reach 0 and the other sides as usual, and a product put in its place is flush with the wall face.
8. A table on a balcony stops at the railing. An item with nothing around it within 10 m has null reach.
9. `fitsInPlace`:
   - a sofa 2400 wide fits by sliding left when the door's swing is 150 to the right of the stand-in, and `centre` says where;
   - in a corner (left against a wall) a wider product grows to the right;
   - a product 900 tall fits under a wall cabinet that a 2000 one does not;
   - `too-tall` above the ceiling;
   - the non-rectangle case: the cross allows 2600 at depth 950 and 1100 at width 2200 (a table in front of one end), yet 2600 × 1100 is `no-room`.
10. Every `fits: true` above, put on the plan, raises no warning (the consistency check).

## What is left to the builder

- How reach and sliding are computed (exact clipping of convex pieces, bisection on a predicate, or another method), as long as the answers are exact to the millimetre and the speed target is met.
- The names of the shared helper functions.
- Built (2026-11-26): sliding is exact for rect, L and U products; for an ellipse the places it may slide to are found from the bounding box of its outline and then checked exactly, so a narrow gap can be missed (an answer of "no", never a wrong "fits").
