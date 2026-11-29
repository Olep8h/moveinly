# Products for a place: fits, snug, unknown, does not fit (C3)

Date: 2026-11-29. Roadmap: C3 in `docs/plans/2026-11-24-phase-3b-roadmap.md`. Builds on `fitsInPlace` (C2, `docs/superpowers/specs/2026-11-25-free-space-design.md`) and the catalogue search (B2).
Short design, approved by the owner in the conversation of 2026-11-29.

## Intent

A person selects a stand-in on the plan ("sofa 220 × 95") and sees real products for that place. Each product gets a fit status, and the list is ordered by it, then by taste, then by price.
No shop knows the room; this is what sets moveinly apart. Domain and tests only; the interface is C4 / B8.

## Decided by the owner

- **"Snug" (впритык) means a margin for errors in the sizes** (the plan drawn to about a centimetre, shop sizes rounded to a centimetre, walls not straight), not comfort of passage (2026-11-29).
- **The margin is 2 cm** on each of width, depth and height (2026-11-29).

## Design

- `fitForPlace(plan, itemId, size)` gives one product a status:
  - `fits`: `fitsInPlace` accepts the product's size, and also the size with 20 mm more width, depth and height;
  - `snug`: it accepts the product's size but not the larger one;
  - `unknown`: a side is not known, and the product fits with that side at its smallest (1 mm). The answer says which sides are missing;
  - `no`: not accepted (with a missing side at its smallest), with `fitsInPlace`'s reason (`too-tall`, `no-room`).
  - (Changed after the review, my call: the first version filled a missing side with the stand-in's own and could say "does not fit" for a shallower product that fits. The stand-in's size is no guide to a real product's.)
  - `fits` and `snug` carry the centre `fitsInPlace` gave for the product's own size (C4 puts the product there).
- `rankForPlace(plan, itemId, products)` gives every product its status and orders them: `fits`, `snug`, `unknown`, `no`; within a status by the taste score (higher first; no score after any score), then by price (lower first), then by id, so the order is stable.
- Products are plain data (`id`, `width`, `depth`, `height` in mm or null, `score` or null, `price`): the domain knows nothing of the catalogue's server types.
- A side the stand-in has no use for (a rug's height) is still checked: `fitsInPlace` is the one judge.
- Nothing is hidden: whether `no` products are shown is for the interface.

## Approaches considered

1. **The cross only** (compare a product with `freeSpaceAround`'s maximum width and depth): fast, but the cross is wrong for rooms that are not rectangles. The server's size filter already does this as a coarse first cut.
2. **`fitsInPlace` twice per product (chosen)**: exact, and the margin is the same check with a larger size. Two calls per product; the C2 target is under 1 ms per call.
3. **A margin by distances to the limits**: would need a new measure of how far each side is from the nearest limit after placing; the second `fitsInPlace` call gives the same answer with code that already exists.

## Constraints

- Pure TypeScript in `src/domain/plan/`; tested; no catalogue or React imports.
- 200 products on a plan of 50 items and 20 openings under half a second in the browser (measured once, not a test).

## Left to the builder

- Names of the types; how the stand-in's size fills a missing side when the product's other sides are given.
