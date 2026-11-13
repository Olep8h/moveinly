# Phase 1, M1: domain layer design

Date: 2026-11-13. Status: approved by the owner on 2026-11-13.

## Intent

Everything in the editor (canvas, tools, undo/redo, storage, later the 3D view) reads and writes one thing: the plan document.
M1 defines that document and the pure math around it, so M2 (canvas) can start drawing rooms without inventing data shapes or geometry on the fly.

## Goals

- A validated, versioned plan document schema (Zod 4), with TypeScript types inferred from it.
- Unit conversion and length/area formatting for `en` and `cs`.
- Pure geometry functions needed by M2 (rooms: rectangle and polygon), covered by unit tests written first.
- A migration entry point, so every stored or imported document goes through one function.
- The millimetre-to-pixel viewport transform as a pure function ("single scale function" from `CLAUDE.md`).

## Non-goals

- No UI, no React, no Konva, no Zustand store, no IndexedDB. Nothing in `src/domain` imports them.
- No `Project` wrapper (id, name, timestamps). That belongs to M6 (`features/projects`).
- No geometry for items, openings or free walls (item overlap, opening placement, wall joins). Their data shapes are in the schema now; their math comes in M4.
- No merging of shared walls between adjacent rooms.
- No new dependencies.

## Anti-goals

- Pixels or floats stored as real-world dimensions.
- Geometry that knows about the rendering library.
- A schema that has to change shape as soon as M4 adds openings and free walls.

## Approaches: how rooms relate to walls

1. **Room is the inner contour, its walls are derived (chosen by the owner, 2026-11-13).**
   `rooms[].points` are the clear inner dimensions, as printed on a developer's plan. Wall thickness is a parameter; the wall outline is computed.
   Free walls and partitions (M4) are stored separately in `walls`. Simple M2, area and dimensions always consistent.
   Cost: a wall shared by two rooms is computed twice until a merge step is added.
2. Only walls are stored, rooms are detected as closed loops in the wall graph. One source of truth, but loop detection is much harder and "draw a rectangle" becomes expensive.
3. Rooms and walls both stored with cross-references. Flexible, but duplicated data must be kept in sync on every edit.

## Plan document, schema version 1

```
PlanDocument {
  schemaVersion: 1
  units: "mm"
  ceilingHeight: int > 0                 // default 2600
  wallThickness: int > 0                 // default 150, used for walls derived from rooms
  underlay?: {
    imageId: string                      // key of the image blob in browser storage
    x, y: int                            // position of the image's top-left corner, mm
    mmPerPixel: number > 0               // calibration; the only non-integer length-like value
    opacity: number 0..1
    locked: boolean
  }
  rooms: [{
    id, name
    points: [{ id, x, y, wallThickness? }]  // at least 3; inner contour; closed implicitly
                                         // wallThickness (int > 0) overrides the plan value for the edge starting here
    ceilingHeight?: int > 0              // overrides the plan value
  }]
  walls: [{                              // free walls and partitions, used from M4
    id, a: { x, y }, b: { x, y }         // centre line
    thickness: int > 0
    height?: int > 0                     // defaults to ceiling height
  }]
  openings: [{                           // used from M4
    id
    host: { kind: "roomEdge", roomId, pointId } | { kind: "wall", wallId }
    type: "door" | "window"
    offset: int >= 0                     // from the edge/wall start to the opening's near side, along the host
    width, height: int > 0
    sillHeight: int >= 0                 // 0 for doors
  }]
  items: [{                              // used from M4
    id, name
    kind: string                         // "bed", "sofa", ...; free string, catalogue comes in M5
    x, y: int                            // centre of the footprint
    rotation: number                     // degrees, clockwise on screen, normalised to [0, 360)
    width, depth, height: int > 0
    elevation: int >= 0                  // bottom above the floor
    color: string                        // #rrggbb
    productId?: string                   // reserved for Phase 3
  }]
}
```

Conventions:

- Coordinates are integer millimetres in one plan-wide space. X grows right, Y grows **down** (same as the screen), origin is arbitrary.
- A room edge is identified by the id of its **start point**: edge `pointId` runs from that point to the next one in `points` (the last point connects back to the first).
  Point ids survive inserting or removing other vertices, so openings do not shift to another edge. An index would.
- **Adjacent rooms are drawn one wall thickness apart**, not sharing an edge. Each room keeps its clear inner dimensions and the two derived walls occupy the same band between the contours.
  In M2 the snap candidates for a new room therefore include the corners and edges of other rooms' outer wall outlines; `snap.ts` takes candidates as input and does not care where they come from.
- An opening has **one host**. A door between two rooms is hosted on an edge of either room. It is a cut through the whole wall band at that place: the renderer draws the opening over every derived wall it overlaps, so the neighbour's coinciding wall is cut too. No second host and no schema change is needed for interior doors.
- Stored point order (clockwise or counter-clockwise) is not constrained. Functions that care take it into account themselves.
- Ids are strings from `crypto.randomUUID()` (browser and Node 22). The schema only requires a non-empty string.

Validation is split in two:

- **`planSchema` (Zod):** shape, integer and range checks, unique ids within each collection, unique point ids within a room, and referential integrity of `openings[].host`. A document that fails it is rejected.
- **Geometric soundness** (self-intersecting room, zero-length edge, opening wider than its host) is **not** a schema error. The editor needs to hold such states while the user is drawing, and import should not refuse a file for them. They are reported by separate functions (`isSimplePolygon` now; opening checks in M4).

## Migrations

- `CURRENT_SCHEMA_VERSION = 1`.
- `parsePlan(input: unknown): PlanDocument` is the only way a document enters the app (storage in M6, JSON import). It reads `schemaVersion`, runs the migration chain `vN -> vN+1` up to current, then validates with `planSchema`.
- It throws a typed error for: not an object, missing or non-integer version, version newer than the app supports, validation failure after migration.
- With one version the chain is empty; the mechanism and its tests exist so that the first real shape change only adds one function.

## Modules

```
src/domain/
  units.ts            mm <-> cm / m, parsing user input, formatting length and area
  plan/
    schema.ts         Zod schemas and inferred types
    migrations.ts     CURRENT_SCHEMA_VERSION, parsePlan, PlanParseError
    factory.ts        createEmptyPlan, createRectRoom, createPolygonRoom, createId
  geometry/
    vec.ts            Point type; add, sub, scale, dot, cross, length, distance, round to integer mm
    segment.ts        length, closest point on a segment, distance from a point, segment-segment intersection
    polygon.ts        signed area, area, perimeter, bounding box, centroid, contains point, isSimplePolygon, edges
    walls.ts          roomWalls: one wall polygon per room edge, with mitre joins; roomOuterOutline
    snap.ts           snap to grid; snap to nearest candidate point within a tolerance
    viewport.ts       Viewport { scale (px per mm), offsetX, offsetY }; mmToPx, pxToMm, zoomAt
  index.ts            public surface
```

Behaviour worth pinning down:

- Geometry functions accept plain `{ x, y }` and may return floats (areas, lengths, intersection points). Anything written back into the document is rounded to integer mm first; `vec.ts` has the one rounding helper.
- `units.ts`, with `LengthUnit = "mm" | "cm" | "m"`:
  - `mmToCm`, `cmToMm`, `mmToM`, `mToMm`.
  - `parseLengthToMm(text, unit, { min = 1 })`: a plain number without a unit suffix, `.` or `,` as the decimal separator, surrounding whitespace ignored. Rounds to integer mm. Returns `null` for invalid input or a result below `min`.
    Callers pass `min: 0` for sill height, elevation and offset, and `min: -Infinity` for coordinates.
  - `formatLength(mm, { unit, locale, withUnit = false })`: at most 0 decimals for mm, 1 for cm, 2 for m, no trailing zeros; `withUnit` appends the unit after a space ("350 cm").
  - `formatArea(mm2, locale)`: square metres with exactly 2 decimals and the "m²" suffix.
  - Both use `Intl.NumberFormat`, so `cs` gets a decimal comma. Locale is a plain string argument; the domain does not import Paraglide.
- `roomWalls(room, defaultThickness)` returns one polygon per edge, each tagged with the edge's `pointId`, so M2 and M4 can select a wall, hit-test it, hang a dimension on it and place an opening on it.
  Each edge is offset outward by its own thickness (point override or the default); neighbouring polygons meet at a mitre computed from the two offset lines, which also covers different thicknesses at one corner.
  Very sharp corners are bevelled at a mitre limit so the wall cannot spike. Works for either point order and for concave rooms. Self-intersecting input is not supported and need not give a meaningful result.
  `roomOuterOutline` returns the outer boundary as one point list (for snapping and fills).
- `createRectRoom({ x, y, width, depth, name })` returns a room with four points; `createEmptyPlan()` returns a valid document with the defaults above.
- `zoomAt(viewport, screenPoint, factor)` keeps the plan point under the cursor fixed, and clamps scale to a min/max.

## Constraints

- Pure TypeScript, strict, no `any`. Only dependency: `zod` (already installed).
- An ESLint `no-restricted-imports` rule for `src/domain/**` forbids `react`, `react-dom`, `konva`, `react-konva`, `zustand`, `dexie` and anything from `#/features`, `#/routes`, `#/components`.
- Tests first (Vitest, node environment), next to the source as `*.test.ts`.
- Branch `feat/m1-domain` from `dev`; merge to `dev`, then `dev` to `main`.

## Decisions made by the implementer (not by the owner)

Proposed by the implementer, approved by the owner together with this document.

- Y axis points down.
- Edges are referenced by start-point id, so room points carry ids.
- `wallThickness` is a plan-level default (150 mm) with an optional per-edge override stored on the edge's start point. Real flats mix 300-450 mm exterior walls with 100-150 mm partitions, and adding this later would change the wall algorithm. The UI to edit it is not part of M1.
- Adjacent rooms sit one wall thickness apart; an opening has a single host and cuts the whole wall band.
- Walls are returned per edge, not only as one outline.
- Unit function contracts as listed above.
- Geometric soundness is checked outside the schema.
- Item position is the footprint centre; rotation is in degrees.
- `Project` metadata stays out of the plan document.
- Defaults: ceiling 2600 mm, wall 150 mm.

## Left to the builder

File-internal structure, helper names, exact error class shape, epsilon values for float comparisons, mitre limit value, zoom limits, and the test case list beyond the behaviours above.

## Done when

`pnpm lint`, `pnpm typecheck` and `pnpm test` pass; `docs/PLAN.md` has the decisions and the M1 status; `CLAUDE.md` status points to M2.
