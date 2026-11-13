# Plan schema version 3: furniture shapes, structures, outdoor rooms

Date: 2026-11-13. Status: **chosen by the implementer, awaits the owner's confirmation.**
The owner asked for the data shape to be settled before M6 (saving), and delegated the choice for the night of 2026-11-13 (see `docs/PLAN.md`).
Source of the requirements: `docs/2026-11-13-manual-testing.md`, items 6, 7 and 8.

## Intent

Three things a real flat has and the plan document cannot describe yet:

- furniture that is not a rectangle (a corner sofa, a round table);
- columns and other parts of the building that stand in a room;
- balconies, loggias and terraces, which are open or half-open and are not living area.

From M6 on, projects are saved in the user's browser. Changing the document after that means migrating real data, so the shape is fixed now, in one migration. The interface for the new things can follow later; the document must be ready first.

## Goals

- One schema bump (2 to 3) with a migration that cannot lose anything.
- Every new field has a single obvious meaning in 2D now and in the 3D view later.
- Existing behaviour is unchanged for documents that use none of the new things.

## Non-goals

- Curved walls (item 10 of the notes): its own design, later.
- Arbitrary polygon furniture.
- Stairs, level changes, multi-storey plans.
- New kinds of openings (sliding or double doors). Nobody asked; adding a field later is an ordinary migration.

## 1. Furniture shapes

Every item keeps `x`, `y`, `rotation`, `width`, `depth`: the bounding box of its footprint in its own axes. Selection, moving, resizing and rotation keep working on that box whatever the shape.

### Options

1. **Flat fields**: `shape: "rect" | "ellipse" | "l"` plus optional `cutWidth`, `cutDepth`, `cutSide` on every item.
   Simple to read, but the schema cannot say "the cut exists exactly when the shape is an L" without extra checks, and every new shape adds loose optional fields.
2. **A `shape` object, discriminated by `kind` (chosen).**
   `{ kind: "rect" } | { kind: "ellipse" } | { kind: "l", cutWidth, cutDepth, cutSide }`.
   The parameters of a shape live with the shape; TypeScript narrows on `kind`; a new shape is one more member.
3. **An outline polygon per item.** Any shape at all, but it needs a polygon editor for furniture, makes "width × depth" ambiguous and the product page of a sofa does not give a polygon. Rejected.

### Chosen shape

```
item.shape:
  { kind: "rect" }
  { kind: "ellipse" }                       // inscribed in the width × depth box; a circle when they are equal
  { kind: "l",
    cutWidth: int > 0,                      // size of the rectangular notch, along the item's width
    cutDepth: int > 0,                      // and along its depth
    cutSide: "left" | "right" }             // the notch is at the front, on this side
```

- The notch of an L is always at the **front** of the item (the back is the edge drawn with the heavier line). Front-left and front-right are mirror images; the other two corners are these two turned by 180°, so two values are enough.
- The schema checks `cutWidth < width` and `cutDepth < depth`.
- Collisions: an ellipse is tested as a polygon inscribed with enough sides to be within a few millimetres; an L as its two rectangles. The domain gets `itemOutline(item)` (drawing, hit-testing) and `itemParts(item)` (convex parts for the overlap test).
- Migration: every existing item gets `shape: { kind: "rect" }`.

## 2. Structures: columns

### Options

1. **A separate `structures` collection (chosen).** A column belongs to the building. It must not appear in the shopping list (Phase 3), must not be picked from the furniture catalogue or moved along with a group of furniture, and in 3D it reaches the ceiling.
2. **A furniture item with a flag** (`fixed: true` or a `structure` kind). No new collection, but every feature that walks `items` (budget, list of furniture, "clear the furniture") would have to remember to skip them.
3. **A short, thick free wall.** Works today for a square column, cannot be round, and a wall hosts openings.

### Chosen shape

```
structures: [{
  id,
  kind: "column",                           // room for "chimney", "shaft" later without a migration of the shape
  shape: { kind: "rect" } | { kind: "ellipse" },
  x, y: int                                 // centre
  rotation: number                          // degrees, clockwise on screen, in [0, 360)
  width, depth: int > 0
  height?: int > 0                          // defaults to the ceiling height
}]
```

- Position and rotation mean exactly what they mean for an item, so the same geometry functions serve both.
- A structure takes part in the overlap warning for furniture and is a snapping target. It hosts no openings.
- Migration: `structures: []`.

## 3. Outdoor rooms: balcony, loggia, terrace

Two questions: what a space **is**, and what is on each of its **edges**.

### Options for the kind of space

1. **`room.kind` as an enum (chosen)**: `"room" | "balcony" | "loggia" | "terrace"`. Tells the label, the area total it counts towards, and later the 3D treatment (no ceiling over a terrace). B2B users (developers, realtors) report these areas separately.
2. **A boolean `outdoor`.** Enough for the area split, not for labels or 3D.
3. **A separate `outdoorAreas` collection.** Duplicates everything a room already has (contour, edges, openings) for no gain.

### Options for the edges

1. **A `boundary` on the edge's start point (chosen)**: `"wall" | "railing" | "none"`, optional, absent means `"wall"`. It sits next to `wallThickness`, which is already stored there, so "everything about an edge is on its start point" stays true.
2. **A map on the room** (`boundaries: { [pointId]: ... }`). Needs its own referential checks and goes stale when points are removed.

### Chosen shape

```
room.kind: "room" | "balcony" | "loggia" | "terrace"
room.points[].boundary?: "wall" | "railing" | "none"     // of the edge that starts at this point
```

- `"wall"`: as today, thickness from the plan or the edge.
- `"railing"`: a thin barrier (drawn as a line; a fixed nominal thickness in the domain). Openings are not hosted on it.
- `"none"`: nothing there: the open side of a terrace, or the side of a balcony that lies against the flat's own wall (so the wall is not drawn twice). Openings are not hosted on it.
- Whether an opening may sit on an edge is checked where other geometric rules are (the editor, `reconcileOpenings`), not in the schema, in line with the rule that the schema checks shape and references only.
- Area: rooms of kind `"room"` add up to the indoor total; the other kinds to the outdoor total. A loggia counts as outdoor, as in Czech and Slovak practice.
- A balcony door is an ordinary door hosted on the flat's wall.
- Migration: every existing room gets `kind: "room"`. Points are untouched.

## The document, version 3

```
{
  schemaVersion: 3, units: "mm",
  ceilingHeight, wallThickness,
  underlay?: { ... },
  rooms:      [{ id, name, kind, points: [{ id, x, y, wallThickness?, boundary? }], ceilingHeight? }],
  walls:      [{ ... }],
  structures: [{ id, kind, shape, x, y, rotation, width, depth, height? }],
  openings:   [{ ... }],
  items:      [{ ..., shape }]
}
```

Migration 2 to 3: add `kind: "room"` to rooms, `shape: { kind: "rect" }` to items, `structures: []` to the document. Nothing is removed or reinterpreted, so a version 2 document looks and behaves the same after it.

## Order of work

1. Schema, migration and factories (before M6). Domain functions take the new fields into account where ignoring them would be wrong (`roomWalls` for `boundary`, collisions for `shape` and `structures`), with tests.
2. M6 and M7 on top of version 3.
3. Interface, one branch each: columns; furniture shapes; balconies and terraces (room kind, edge boundaries, separate area totals).

## Open points for the owner

- Is a loggia outdoor area for the totals? (Chosen: yes.)
- Is two-sided L enough, or is a U-shaped sofa needed soon? (Chosen: L only; a U would be one more `shape` member.)
- Nominal railing thickness is a drawing constant, not stored. If railings of different thickness matter, `wallThickness` on the point already allows an override.
