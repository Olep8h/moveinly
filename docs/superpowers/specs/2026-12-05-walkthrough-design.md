# Walking through the flat in 3D (path A): design

Status: accepted by the owner 2026-12-05 (answers below each question; decision log `docs/PLAN.md`, 2026-12-05).
Context: `docs/plans/2026-12-04-walkthrough-idea.md` (paths A, B, C; A first, decision of 2026-12-04).

## Intent

A person who has drawn their flat and put furniture in it wants to know how it will feel to stand in it:
is the passage by the bed wide enough, what is seen from the door, does the sofa block the window.
The 3D view today is a doll's house seen from outside. Path A lets the person stand inside, at eye height,
and walk from room to room, in the same model, free, as soon as the plan changes.

It is also the base of paths B and C: the camera, the eye height, the path through the rooms and the
better light are what a walkthrough video (B) or a generated world (C) will be driven by later.

## Goals

- Stand anywhere in the flat at eye height and look around; walk with the keyboard, the mouse, a finger.
- Walls, doors and furniture are where the plan says: a person cannot walk through a wall or a wardrobe,
  and a passage too narrow for a body is felt as such (the place where moveinly beats a picture).
- Every room reachable without a pointer and without fine motor control (a list of rooms to go to).
- No motion for those who asked for less (`prefers-reduced-motion`): moves become cuts.
- Runs on the desktops and tablets the editor runs on.

## Non-goals

- Editing in 3D (the 3D view stays a view: `CLAUDE.md`, "The model is a view").
- Photoreal looks, AI, video (paths B and C).
- Phones (the editor is desktop and tablet first), VR.
- Shops' own 3D files (decision of 2026-11-24 stays: later, where a shop gives one).

## Anti-goals (a failure even if it works)

- Motion sickness: a camera that bobs, swings or accelerates on its own.
- A mode one cannot leave, or that takes the keyboard (a pointer lock that Escape fights with).
- A walk that shows the plan wrong: a passage that looks free when the warnings say it is blocked.
- Slowing the editor for those who never open 3D (all of it stays in the lazily loaded 3D chunk).

## What exists

- `planScene` (domain) turns the plan into prisms: floors, walls cut around openings, railings, columns,
  glass, furniture solids with colour and finish (`itemLook`). The plan has `ceilingHeight`; no ceiling is drawn.
- `PlanView3D`: react-three-fiber, `OrbitControls`, an ambient light and two directional lights, no shadows.
  `useCameraControls` (buttons and keys: turn, zoom, from above, reset).
- A2 (`cameraPath.ts`, `CameraSwing`): a camera swing between two views with the motion tokens, none under
  reduced motion. It is the tool for every glide below.
- Domain geometry for collisions already exists in 2D: room contours and wall bands, `footprintParts`,
  `itemsCollide`, door leaves (`slidingLeafSpan`, swing arcs). Walking is a 2D question at a fixed height.

## Questions for the owner (2-3 options each, a recommendation)

### Q1. How does one start walking?

- **1A. A "Walk" button in the 3D view** (beside "From above"): the camera glides down (A2) to eye height
  at the flat's entrance door (the door of a room edge that no other room shares; if none, the middle of the largest room),
  looking into the flat. A click or tap on the floor goes there. "Leave the walk" glides back up to the doll's house.
- **1B. "Stand here" on the plan**: in the editor a point is picked on the 2D plan (the context menu of the floor, a key);
  the 3D view opens at that point at eye height, looking the way the plan's top is.
- **1C. Both.**
- Recommendation: **1A first**, 1B in a later slice. 1A needs nothing new in the editor and keeps all of it inside
  the lazily loaded 3D chunk; 1B is a good shortcut ("how does it look from this armchair?") once the walk exists.

- **Owner: 1A.** A "Walk" button, the camera comes down to the entrance door, then a click on the floor. "Stand here" from the plan later.
- **The entrance door** (the plan does not mark it; owner: propose a rule). My rule: a door or a passage in a wall
  of an indoor room's edge (`kind: room`, `boundary: wall`) that no other room shares (`linkedEdges` gives none),
  so it leads out of the flat and not onto a balcony, a loggia or a terrace (those share the edge). Of these, the one
  in the smallest room (the hall is usually the smallest room with such a door), then the widest, then the first by id.
  The person stands 600 mm inside the room from the door's middle, looking into the room. No such door: the middle of
  the largest indoor room (the point inside it farthest from its walls), looking along its longest side.

### Q2. How does one walk with a mouse and keyboard?

- **2A. Keys and drag**: W/A/S/D and the arrows walk and turn, dragging looks around (no pointer lock), Q/E or
  Page Up/Down look up and down. Like the current view's keys.
- **2B. Point and go**: a click on the floor glides there (A2), dragging looks around; keys only turn.
- **2C. 2A + 2B together**: keys for those who know games, a click for everyone else.
- **Pointer lock** (mouse moves the view with no button, as in games) is left out in every option: Escape is
  then the browser's, the cursor disappears, and people who do not play games get lost.
- Recommendation: **2C**. Point and go is the way for most people (and it is the same gesture as on a tablet);
  keys are needed for the keyboard-only rule.

- **Owner: 2C.** WASD and arrows plus point and go, no pointer lock.

### Q3. How does one walk on a tablet?

- **3A. Tap and drag**: a tap on the floor glides there, one finger drags to look around. Same as 2B.
- **3B. A virtual stick** at the lower corner to walk, one finger on the rest to look.
- **3C. Both.**
- Recommendation: **3A**. It needs no new control on screen and matches the desktop; a stick covers part of a
  small screen and is fiddly for people who do not play games. A stick can be added if people ask.

- **Owner: 3A.** Tap and drag, no stick.

### Q4. What stops the person?

- **4A. Walls and furniture**: the person is a circle of 250 mm radius on the plan; walls, railings, columns and
  furniture taller than 300 mm stop it (rugs, a low table under it do not). Openings let it through: a passage, an
  open swing door; a door leaf is not in the way (doors are shown open). Against an obstacle the person slides along it.
- **4B. Walls only**: furniture can be walked through.
- **4C. Nothing**: a free camera at eye height.
- Recommendation: **4A**. It is what makes the walk true to the plan: a 600 mm gap between a bed and a wardrobe
  lets one through, a 400 mm one does not, and the person learns it by walking. The test is pure 2D (domain,
  unit tests), the same rules as the warnings (`itemsCollide`, the wall bands). A click on a place that cannot be
  reached glides as far as it can and says why ("Too narrow to pass").

- **Owner: 4A**, and "Too narrow" names the place and the width of the passage (for example "Too narrow to pass:
  48 cm between the bed and the wardrobe"): it is a check of passages in itself.

### Q5. Eye height and ceiling

- **5A. Eye at 1600 mm, the ceiling drawn while walking** (at `ceilingHeight`, plain white; hidden again outside the walk).
- **5B. Eye height chosen by the person** (1500 / 1650 / 1800, or a "seated" view at 1150 mm), ceiling as 5A.
- **5C. No ceiling**: the background colour above the walls.
- Recommendation: **5A**, with "seated" as a later addition if people ask. Without a ceiling a room seen from inside
  does not read as a room; a choice of heights is a setting few will touch.

- **Owner: 5A.** Eye at 1600 mm, the ceiling while walking.

### Q6. Looks in the first release

- **6A. As now**: today's flat light, only the camera changes.
- **6B. A light pass**: soft shadows under furniture (contact shadows), a ceiling light per room, the finishes
  already named by the domain (roughness, metalness) made a little more visible, daylight coming through windows as
  a brighter area on the floor. No textures.
- **6C. 6B plus textures** from product photos and an environment light.
- Recommendation: **6A in slice 1, 6B in slice 2**, 6C with path B (its stills need textures anyway). Inside, today's
  light makes walls and floor one flat colour, so 6B matters, but it is a separate measurement on tablets and should
  not hold back the walk itself.

- **Owner: 6A in slice 1; slice 2 is 6B plus the products' colours and materials from schema 7** (the palette and the
  B6 tags, `itemLook`, already shown): cheap and it changes the look a lot. Photo textures with path B.

### Q7. Going between rooms without walking

- **7A. A list of rooms** in the walk ("Go to: Kitchen, Bedroom, ..."): the camera glides (A2) to the room's door,
  looking in. A screen reader hears "In: Kitchen" when the room changes.
- **7B. "Walk me through"**: a guided path through every room, at walking pace, that stops at a key or a click.
- **7C. Both.**
- Recommendation: **7A in slice 1** (it is also the keyboard and screen-reader way), **7B later** together with path B,
  since the same path will drive the walkthrough video.

- **Owner: 7A.** The list of rooms; "Walk me through" later.

### Q8. What does reduced motion do?

- **8A. Cuts**: every glide (into the walk, to a room, to a clicked spot) is a cut; keys still move step by step
  (a key press moves 500 mm or turns 15°, no smooth motion).
- **8B. Cuts and no key walking**: only clicks and the room list.
- Recommendation: **8A**. Steps are not motion in the sense of the setting, and a keyboard-only person with reduced
  motion still needs to walk.

- **Owner: 8A.**

## My calls (accepted by the owner 2026-12-05)

- The walk is a mode of the existing 3D view (`PlanView3D`), not a new screen; it lives in the same lazy chunk.
- Walking speed 1.2 m/s, turning 90°/s with keys; a glide lasts by distance, at most 1.2 s (A2 tokens).
- The camera never moves by itself, never bobs; looking up and down is limited to ±60°.
- Collision, reachability ("too narrow") and the entrance door are pure domain functions with unit tests
  (`src/domain/scene/walk*.ts`), so path B can use them on the server later.
- Performance budget: 60 frames a second on a desktop and 30 on a mid tablet on the large test flat
  (`apartment.fixture.ts`); measured with the M4 measurement script before and after slice 2.
- E2E: entering and leaving, key walking, a wall stops, the room list, reduced motion as cuts; axe on the walk.

## Slices

1. **Walk** (Q1, Q2, Q3, Q4, Q5, Q7 list, Q8): enter and leave, keys, point and go, collisions, ceiling, room list.
2. **Light and products** (Q6 B and the owner's addition): shadows, ceiling lights, daylight, the products' palette and
   materials; measured on a tablet.
3. **Later**: "Stand here" from the plan (1B), "Walk me through" (7B, the base of path B), a seated view.

## Left to the builder

The exact look of the walk's buttons (follow `docs/DESIGN.md` and the existing `ViewerControls`), the glide's curve
within the A2 tokens, how the slide along a wall is computed, the names of messages.
