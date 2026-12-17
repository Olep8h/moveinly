# Ideas from Sweet Home 3D and SketchUp

Stage 5 of `docs/plans/2026-12-16-first-users-feedback.md`: a study, no code. Status: waits for the owner.
Read from their own guides ([Sweet Home 3D](https://www.sweethome3d.com/users-guide/),
[SketchUp: drawing basics](https://help.sketchup.com/en/sketchup/introducing-drawing-basics-and-concepts),
[measuring](https://help.sketchup.com/en/sketchup/measuring-angles-and-distances-model-precisely)); I did not work in either program for this.

## What they have and what we have

| | Theirs | Ours | Verdict |
|---|---|---|---|
| Plan image scaled by a known length | SH3D: a line over the image, type its length | The same | have it |
| Doors cut the wall by themselves | SH3D | The same | have it |
| Walls at tidy angles | SH3D: steps of 15°, can be switched off | Straight, diagonal and square to the wall it starts from; Alt switches snapping off | have it; say so on screen |
| Rooms from walls | SH3D: a double click inside closed walls | The opposite: a room has walls | see below |
| Labels of what the cursor caught | SketchUp: "Midpoint", "On edge", "From point"… | A pulse, no words | stage 3 |
| Type a size during almost any tool | SketchUp: the Measurements box | Only after drawing | stage 3, drawing first |
| Tape measure | SketchUp | None | stage 3 |
| Dimension lines kept on the plan | SH3D: drawn by hand, or picked from a wall or a piece | Sizes of the selection only | **later, wanted** |
| Text on the plan | SH3D | None | later, with dimension lines |
| Guide lines | SketchUp: dashed helpers | Alignment guides while dragging | no |
| Split a wall in two | SH3D: a menu command | A corner can be added to a room | have it |
| Levels and stairs | SH3D | None | no, until someone asks |
| Locking a direction, guide points, groups | SketchUp | None | no: tools for people who draw for a living |

**Kept dimension lines** are the best of the rest: a person takes the plan to a kitchen studio and needs the numbers on it. It is a change of the plan schema (version 9) and only
pays off with a printout or PDF, which we do not have. Treat the two as one feature.

## Walls first

Their person draws four walls and says "this is a room". Ours draws the room and the walls follow. Many people think the first way.

- **(a) "Make a room here".** Right click inside an area closed by free walls (and edges of rooms) and the room appears. The area is traced along the faces of the walls; the walls that
  surround it become the room's own, with their thickness and their doors; what sticks out stays a free wall. Size: M to L.
- **(b) A walls-first mode.** Draw a chain of walls; when it closes, it is a room. It is (a) done by itself, plus drawing in a chain. Size: L.
- **(c) Leave it.**

| Risk | (a) | (b) |
|---|---|---|
| Doors and windows | Must move from a free wall to a room's edge by their place on the plan; dividing a room does the same today (`rehosted`) | The same, for every closed chain |
| Shared walls | A wall between two areas becomes two edges one thickness apart; the code for linked edges then works as is | The same; the second room changes a wall the first already has |
| A gap in the corner | The commonest case: "not closed" must show where. We know how to reach a wall a little short (`wallAcross.ts`) | It must not close by mistake either |
| Undo | One step | Closing is a second step, as dividing a room is today |
| Plan schema | No change | No change |

**Recommended: (c) now, (a) when the numbers ask for it.** The template of stage 3 gives the outer walls at once and leaves the inner ones to be drawn, which *is* working in walls, on code we have. What would change my mind: accounts that draw free walls and
no room. A cheap first step with stage 3: when free walls close an area and there is no room in it, `Hint` says how to get one.

## What we should not copy

Windows full of settings for each object (SH3D), three axes and colours with a meaning (SketchUp), modes one must remember to leave, and labels in a draftsman's words. Our person plans one flat, once.

## Questions for the owner

1. Walls first: (c) now and (a) by the numbers (recommended)?
2. Kept dimension lines together with a PDF of the plan: put on the list after stage 4 (recommended), or not at all?
