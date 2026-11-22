# Plan schema version 6: what stands on what, locks, size from the product

Date: 2026-11-22. Follows the owner's decisions on the third review round (`docs/reviews/2026-11-22-manual-testing.md`, items 1, 5 and 7):
one schema version for all three. The details below were decided by the implementer.

## What changes in the document

| Where | Field | Meaning |
|---|---|---|
| item | `standsOn?: id` | The item this one stands on. Its `elevation` is then the top of that item. |
| item | `sizeFromProduct?: boolean` | Width, depth and height are those of the item's product and follow them (interface: review item 7). |
| room, wall, opening, item, structure | `locked?: boolean` | It cannot be moved, resized, turned or deleted (interface: review item 5). |

All three are optional: the migration from version 5 only changes the number. The schema refuses `standsOn` that points at no item, at the item itself, or round in a circle.

## Standing on things (built)

- **One number is read by both views.** The plan (draw order, overlaps) and the 3D model both read `elevation`. `standsOn` is what keeps that number right:
  `settleStacking` (`src/domain/plan/stacking.ts`) sets the elevation of every item that stands on another to that item's top.
- **The link is kept while the item's middle is over what it stands on.** Dragged off, or with its support deleted or made too small, the item comes down to the floor.
- **What stands on an item goes where it goes**: moved and turned with it (`moveWithRiders`, `rotateWithRiders`), all levels of a stack.
- **Some kinds are put on things by themselves, when they are the thing being put down.** A kind listed in `SURFACE_KINDS` (now: `table_lamp`) that is added or moved
  onto the floor over something that can hold it stands on it. Only the item that was added or moved is looked at (`settleStacking(plan, { placed })`):
  a table dragged across a lamp on the floor does not take the lamp up, and a lamp sent to the floor stays there until it is moved.
  This replaces the one-off `standsOnThings` of the catalogue. A stool under a table stays on the floor: its kind is not on the list.
- **Anything can be stood on something by hand** ("Stand on what is under it"), which now stores the link. A height typed by hand removes it.
- **Not something to stand on**: a rug (on the floor and up to 50 mm high), and a thing that leaves no room under the ceiling.
- **Older plans** are put right when opened (`repairPlan` runs `settleStacking` with `placed: 'all'`): a table lamp left on the floor under a table,
  or written at the height of its top without a link, is stood on it.
- **During a drag**: while a support is resized, what stands on it stays linked (`keepLinks`) and is put down when the drag ends (`settleItems`);
  a turning drag places what stands on the item from where the drag began, so small steps do not add up their rounding.
- The dragged item does not snap to what stands on it (`stackOf`).
- The store settles the stacking in the same step as the edit that caused it, so one undo takes both back.

Rejected: working the height out when the scene is built (no stored link: an implicit rule with disputable cases); writing the height once when the item is dropped
(that is what there was: the link was lost as soon as the table moved).

## Not built yet

`locked` and `sizeFromProduct` came into the schema with version 6 and were built afterwards (review items 5 and 7): the rules are in `src/domain/plan/locks.ts` and `src/domain/plan/productSizes.ts`, and summarised in `CLAUDE.md`.

## Sync

`SYNC_PROTOCOL` is 4: a tab still running a version that does not know these fields would drop them when it writes, so it is refused until reloaded.
