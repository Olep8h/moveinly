# Plan from a photo, S3: from the model's draft to a plan (pure domain code)

Status: the owner answered 2026-12-06 (Q1 A, Q2 A with `other`, Q3 A plus exterior walls); built on `feat/plan-from-draft` (`src/domain/draft/`); the regression run of the changed prompt is in the measurement report. Parent plan: `docs/plans/2026-12-06-plan-from-photo.md` (S3,
"Main technical risk"). Measured input: `docs/reviews/2026-12-06-plan-recognition-measure.md`.

## What S3 delivers

One pure function in `src/domain`: the model's draft and the picture's size in, a plan v7 that `parsePlan` accepts and a list of warnings out,
with the picture placed as the underlay so the draft lies exactly over it. No UI, no server, no model call. Tests first.

## What the measurement tells us about the input

- The draft (S0 schema): rooms as inner contours in picture pixels with a kind and the labelled area, openings as segments with a type,
  the scale in mm per pixel with its source, the kind of sheet, the number of levels, free-text warnings.
- It is already good: cover 96%, rooms 98%, scale within 1%, areas within 3% (median), openings 93%.
  So S3 must **not make it worse**; its job is to make it a clean, editable plan: straight walls, shared walls that move together,
  doors and windows in their walls, and a valid plan every time (the one failure in 33 was two rooms overlapping on n1).
- What the parent plan expected but the draft does not carry: dimension labels with their segments, and the rooms on both sides of an opening.
  The measurement shows we do not need them (the scale is within 1% without them); adding them would change the prompt.

## What exists in the domain (recon of `dev`)

- `createEmptyPlan`, `createPolygonRoom`, `isSimplePolygon`, `parsePlan`, `repairPlan`, `planAreas`, polygon area and vectors.
- Shared walls are worked out, not stored: `linkedEdges` treats two parallel edges (within about 0.06°) facing each other with a gap up to
  the wall thickness + 2 mm as one wall. So the draft must be squared and its gaps closed **before** the editor sees it.
- Openings: `findOpeningHostAt` / `locateOnHost` find the wall under a point; `createOpening` makes a default door, window or passage
  (door 800 × 2000, inward swing; window 1200 × 1400, sill 900); `isOpeningSpanFree` checks overlaps across a shared wall.
- Nothing squares a polygon, simplifies it, or offsets it inward: that is new code.
- The underlay is `{ imageId, x, y, mmPerPixel, opacity, locked }`: with x = y = 0 and the draft's scale, plan mm = pixel × scale.

## The owner's answers (2026-12-06)

- Q1: A, square and snap as drawn. Rebuilding from a wall graph (B) only later, if the drafts turn out bad.
- Q2: A, warning codes in the schema and our own text in en and cs, plus the code `other` that carries the model's own text,
  shown as it is, so a new kind of warning is never lost. The regression run after the prompt change: yes.
- Q3: A for partitions (one thickness per plan, the median gap, 80-300 mm). Exterior walls are measured separately: their own median
  along the outer contour, 200-600 mm, set as the thickness of the outer edges (the per-edge `wallThickness`), so outer walls are not
  thin and windows and doors in 3D not shallow.
- Claude's calls below: no objection.

### Open (asked 2026-12-06): where the outer contour comes from

The draft has only the rooms' inner contours and the openings; nothing in it says where the outside face of an exterior wall is.
- **A. A new field `outline` in the draft: the outer face of the exterior walls, corner by corner (recommended).** It goes into the same
  prompt change as the warning codes, so one regression run covers both. The thickness is the distance from each outer room edge to the
  outline, plus the gaps between a room and a balcony or loggia (that wall is an exterior one too); the median, rounded to 10 mm, 200-600.
- B. Measure it in the browser from the picture: from each outer edge, the run of wall-coloured pixels outward. No prompt change, but it
  is image code in S4, and it fails on walls drawn as two thin lines (common on developers' sheets).
- C. Only the room-to-balcony gaps; without a balcony a default of 300 mm. No new field, but most flats without a balcony get the default.

Built as A (my reading of "along the outer contour"; the owner may still choose B or C): the outline is in the schema and the prompt, the regression run measures it,
and without an outline S3 takes the room-to-balcony gaps, then 300 mm (my call for the default).

Without a scale the thicknesses are measured in made-up millimetres: S4 calibrates first and then runs `fromDraft` again with the
person's scale (it is pure and fast), so the walls come out right.

The texts of the warning codes in en and cs come with S4, where they are shown (`src/domain` has no messages).

## Decisions taken (options and recommendation, as asked)

### Q1. How far the conversion goes

- **A. Square and snap the rooms as drawn (recommended).** In order:
  1. Tidy each contour: drop repeated and nearly collinear corners.
  2. Turn walls that are within a few degrees of the sheet's main directions into exact ones; slanted walls stay slanted (n3 has one).
  3. Close the gaps between neighbouring rooms to one wall thickness, moving both faces symmetrically about the middle of the gap.
  4. Place openings on their walls.
  5. Compare areas with the labels.
  6. Validate.

  Every step is a small pure function with its own tests, and the rooms stay where the picture has them.
- B. Rebuild from walls: derive a wall graph (centre lines) from all contours, then grow the rooms again from it. Cleaner topology,
  about twice the code, and a wrong graph breaks a whole plan rather than one wall.
- C. Only tidy, validate and place openings (what the measurement script does). Fastest; walls stay a few pixels crooked, neighbours do
  not move together in the editor, and the overlap on n1 stays a failure.

### Q2. The warnings the person sees

The draft's warnings are free English text from the model; the app speaks English and Czech.
- **A. Give the draft schema warning codes (recommended).** The codes are `other-levels`, `height-step` (with the room), `sketch`,
  `curved-walls`, `cut-off` and `other`, plus free text kept only for our 30-day log. S3 turns each code into our own message in both languages.
  This changes the prompt and the schema, so the regression set runs again (about 1.7 USD) and must hold the bar.
- B. Keep the schema; S3 recognises the three known warnings by words (as the scoring does) and drops the rest. No prompt change, but a
  warning the words miss is lost, and Czech readers lose the others.
- C. Show the model's text as it is. Simplest; English only, and the model's wording is not ours to vouch for.

S3's own warnings are ours in any case: an area that differs from its label by more than 10%, no scale found, a room left out,
an opening that found no wall.

### Q3. Wall thickness between rooms

- **A. One thickness per plan, measured from the drawing (recommended).** It is the median gap between facing rooms,
  rounded to 10 mm and kept within 80–300 mm. It becomes `plan.wallThickness`, and every pair is set to it. Each face moves at most half of
  its own gap's difference from the median, so rooms stay on the underlay and the 3D view gets the house's real partitions.
- B. Always our default 150 mm: simpler, but on a plan drawn with 100 mm partitions every room shifts by up to 25 mm off the picture.
- C. Each gap keeps its own thickness (a per-edge override). Most exact, but every wall carries an override, and changing the plan's thickness
  in the editor would then change nothing.

## Claude's calls (tell me if any is wrong)

- Where: `src/domain/draft/` with the draft schema (moved from the scripts, so the product and the regression set share one schema),
  `fromDraft(draft, picture: { width, height }) → { plan, warnings, scaleKnown }`, exported through `#/domain`.
- Scale: the model's own (measured within 1%). With two or more labelled areas the scale is cross-checked against them, and a difference
  over 5% is a warning. Without a scale, the plan uses 10 mm per pixel and `scaleKnown: false`, so S4 asks for the calibration step before
  "use this draft".
- A room that still overlaps another by more than 5% after snapping, or is not a simple polygon, is left out, and a warning names it
  ("Bathroom could not be placed: draw it by hand"). The draft is always valid, never refused for one room.
- Openings: the segment's middle is projected onto the nearest wall within half a wall thickness plus 2% of the sheet, and the width comes
  from the segment, clamped to the wall. A door gets the domain's default hinge and an inward swing; a window gets the default heights.
  An opening that finds no wall, or overlaps another, is left out with a count in the warnings.
- Balconies, loggias, terraces: sides against the house stay walls, other sides become railings (`edgesAgainstOtherRooms`).
- Room names: the draft's names as written on the sheet (the person renames them).
- `not-a-plan` gives no plan; `sketch` converts normally with the sketch warning; several levels convert the drawn one with the warning.
- Tests:
  - small synthetic drafts in the repository: two rooms with a crooked shared wall, the n1-like overlap, a slanted wall, a door on a shared wall,
    no scale, a balcony, a not-a-plan;
  - a test over the S0 answers outside the repository that runs only when `PLAN_DATASET` is set (skipped in CI). Every answer must
    convert to a valid plan, and the cover against the truth after conversion must not fall by more than 1 point;
  - the n1 answer whose rooms overlap (`s3-cases/n1-rooms-overlap.json`) must come out valid.

## Rollout

Pure code, no migration, no dependency. Branch `feat/plan-from-draft` from `dev`; tests first; the whole e2e is unaffected but runs before the merge.
If Q2 is A, the schema and prompt change goes with a regression run whose numbers go into the report.
