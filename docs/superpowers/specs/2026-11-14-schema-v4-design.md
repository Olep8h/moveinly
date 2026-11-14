# Plan schema version 4

Date: 2026-11-14. Status: chosen by the implementer, **awaiting the owner's confirmation** (owner's decision of 2026-11-14: decide, then confirm).
Source: `docs/reviews/2026-11-14-manual-testing.md`, items 7-11.

## Why

The second manual review asked for a passage without a door, sliding doors, floor-length windows, U-shaped sofas, and for things standing on or under other things without a warning.
Four of these need data the document does not hold. They are done as one schema change, with one migration, before anyone has saved projects of an older shape.

## Goals and non-goals

- Goals: every item of the review is expressible; the migration from version 3 loses nothing; old documents open unchanged in behaviour.
- Non-goals: folding and double doors (the owner postponed them), free-form furniture polygons, a kitchen run as one object.

## What changes

| Thing | Change | Why this shape |
|---|---|---|
| Opening | new type `passage`: the common opening fields only | A gap in a wall is not a door: it has no hinge and no leaf. The wall stays one object, the gap can be moved and removed |
| Door | new field `operation`: `swing`, `sliding` or `pocket` | One door object for all three, so switching between them loses nothing |
| Door, sliding or pocket | `hinge` is the side the leaf slides to; `swing` is the face of the wall a sliding leaf runs along | Reuses the two fields every door has. A union per operation was considered: it makes switching lossy and every reader branch three ways |
| Window | no new field | "Floor-length" is a sill at the floor: `sillHeight` already says it. Presets live in the interface |
| Item shape | new shape `u`: `armWidth`, `seatDepth` | The same idea as `l`: a notch in the front of the bounding box, here in the middle |
| Item | optional `clearanceUnder` | Free height under a table, a chair, a bed on legs |
| Item | optional `seatHeight` | The height of the part that can go under something else: the seat of a chair, without its back. Also what the 3D model needs |
| Item | optional `ignoreOverlap` | The user's way out when the rule is wrong for one item |

Migration 3 to 4: every door gets `operation: "swing"`. Nothing else changes; the new item fields are optional.

## The overlap rule

Two items are in each other's way when their footprints overlap and their heights do.

- An item occupies the heights from `elevation + clearanceUnder` to `elevation + height`.
- An item goes under another when `elevation + (seatHeight ?? height)` is not above the other's `elevation + clearanceUnder`.
- Items up to 50 mm tall (rugs) are in nobody's way, as before.
- An item with `ignoreOverlap` is never flagged.

This covers a rug under a sofa, a lamp on a nightstand, a shelf over a sofa, a stool under a table and a chair pushed under a table.
Alternative considered: a table of pairs of item kinds ("what may stand with what"). It grows with every new kind and gives 3D nothing.

"Stand on" sets the `elevation` of an item to the top of what is under its centre; "On the floor" sets it to 0.

## Approaches considered for the passage

1. A new opening type (chosen).
2. A door with `operation: "none"`. Rejected: every reader of doors would have to remember that some doors are not doors.
3. Removing a piece of the wall. Rejected: lengths and areas would have to cope with broken walls.

## Left to the implementation

- Symbols on the plan for sliding and pocket doors, the passage and the floor-length window.
- The warning when a sliding door has no free wall beside it, and when tall furniture stands in front of a low window.
- Which catalogue entries get `clearanceUnder` and `seatHeight`.
