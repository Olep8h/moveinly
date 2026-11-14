# 3D view of the plan

Date: 2026-11-14. Status: approved by the owner on 2026-11-14 (option 1, "a simple 3D viewer", on react-three-fiber).

## Intent

The plan is drawn from above. People who furnish a flat want to see the rooms as rooms: how high the wardrobe is against the window, how the sofa sits in the corner.
The 3D view shows the same plan document as a model that can be turned and looked at from any side. It is a way to look, not a second editor.

## Goals

- One switch in the editor between the plan (2D) and the model (3D) of the same project.
- Everything on the plan appears in the model, at its real size: walls with the openings of doors and windows cut out, floors, furniture in its shape and colour, columns, railings.
- Works with the mouse, touch and the keyboard.
- Costs nothing until it is opened: the 3D library is loaded on demand.

## Non-goals

- Editing in 3D (moving furniture, drawing walls).
- Furniture models, textures, shadows that pretend to be a rendering. Furniture is shown as blocks.
- Ceilings and roofs: the model is looked into from above, like a doll's house.
- Walking through the rooms (first-person camera).

## Options considered

1. **A viewer on react-three-fiber (chosen).** Declarative like react-konva, which the editor already uses; three.js is the standard, with the largest ecosystem for what comes later (models, lighting for AI renders).
2. Babylon.js: one package with everything, but heavier, and its React bindings are a thin layer over an imperative API.
3. Drawing an isometric picture on the 2D canvas: no new library, but no free rotation and no path to real 3D.

## How it is built

Two layers, as in the 2D editor:

- **`src/domain/scene`: what there is to draw, in millimetres, with no rendering library.**
  `planScene(plan)` turns a plan document into prisms: a footprint polygon on the floor and the heights it spans.
  A wall with a door and a window in it becomes several prisms: the pieces between the openings at full height, a lintel over the door, a breast and a lintel around the window.
  An opening cuts every wall its cut passes through, also the wall of a neighbouring room that lies in the same band, as on the plan.
  Furniture uses the same convex parts as the overlap check (`footprintParts`), so round and corner pieces come for free.
  This layer is covered by unit tests; it is also what a future export (glTF) or an AI render would start from.
- **`src/features/viewer3d`: the renderer.** A react-three-fiber canvas that extrudes every prism. Millimetres become metres; the plan's Y (down the screen) becomes the depth axis, so the model is not mirrored. Orbit controls turn and zoom; buttons do the same for the keyboard and set a top view.

The editor screen holds which of the two views is shown. The model is built from the editor store's current plan, so it always shows the latest state, and switching back keeps the selection and the undo history.

## Decisions made by the implementer

- Heights: a room's walls are as high as its ceiling (`ceilingHeight` of the room, else of the plan); a free wall uses its own height when set. A railing is 1 m high. An open side has nothing.
- Windows get a pane of glass; doors are shown as openings, without a leaf.
- Colours: walls and columns off-white with outlined edges, floors white (outdoor floors slightly darker), furniture in its plan colour.
- If WebGL is not available the view says so instead of failing.
- Shortcuts: `3` shows the model, `2` the plan.

## Left to the builder

Camera start position and limits, light set-up, the exact look of edges, how many sides a round piece gets in 3D (the 2D outline is reused).

## Done when

Unit tests for `planScene` pass; e2e switches to the model and back in all three browsers; lint, types and the existing suites pass; `CLAUDE.md` and `docs/PLAN.md` are updated.
