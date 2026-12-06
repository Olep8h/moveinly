// The two prompts of the measurement. A states the task and the rules; B adds a procedure: read the
// labels first, then measure, then draw, then check. `frame` says what the coordinates are.

export type PromptId = 'A' | 'B'

export function frameOf(
  input: { kind: 'picture'; width: number; height: number } | { kind: 'pdf' },
): string {
  return input.kind === 'picture'
    ? `Coordinates are pixels of the picture you are shown (${input.width} × ${input.height}): x to the right, y down, from the top-left corner.`
    : 'Coordinates are thousandths of the page as it is shown: x from 0 at the left edge to 1000 at the right edge, y from 0 at the top edge to 1000 at the bottom edge. Give the scale as millimetres per thousandth of the page width.'
}

const TASK = `You read a floor plan for an apartment planner. A person uploaded this sheet to start their plan from it; they will correct your draft by hand, so a smaller correct draft beats a complete wrong one.

Return a draft of ONE level: the main level of the apartment.
- Rooms: every room, hall, bathroom, kitchen, storage room, and every balcony, loggia or terrace, each as its inner contour: the floor inside its walls, corner by corner, in order around the room. Neighbouring rooms are one wall thickness apart; a contour never runs through a wall or covers another room. An open kitchen and living room that share one floor without a wall between them are one room.
- Openings: doors, windows and wall gaps (passages), each as the segment it occupies along its wall.
- Scale: millimetres per coordinate unit, from written dimensions (best), a scale bar, or labelled areas; say which and quote what you used. If nothing gives a scale, null with source "none".
- labelledArea: the area written in that room on the sheet (m²), else null. Never compute it yourself.
- Outline: the outer face of the walls around the apartment, corner by corner: the outside of the exterior walls and of the walls to the neighbours and the staircase. Null when the sheet does not show it.
- Warnings: what the person must check, each with a code: "other-levels" (storeys you left out), "height-step" (a podium or steps inside the storey; room is the raised room's name), "sketch" (a hand-drawn sketch, sizes approximate), "curved-walls" (curved walls drawn as straight pieces), "cut-off" (the sheet cuts off part of the apartment), "other" (anything else). room: the room it is about, else null. text: one short sentence in English.

Rules:
- One storey per draft. Several storeys on one sheet (floors, a gallery above, a cellar): draw only the main one (with the entrance, else the largest), set levelsOnSheet, and add the warning "other-levels" naming the storeys you left out.
- A podium or steps inside the storey (up to about 1.5 m) are part of it: draw the raised area as its own room and add the warning "height-step" for it.
- A hand-drawn sketch: kind "sketch", draw what is there, and add the warning "sketch".
- Not a floor plan (a photo of a room, a render, a document): kind "not-a-plan", no rooms, no openings. Never invent an apartment.
- Furniture, fixtures, hatching, dimension lines and text are not walls.`

const PROCEDURE = `
Work in this order:
1. List every label (room names, numbers, areas, dimensions, the scale) with where it stands, in "labels".
2. Work out the scale from them.
3. Draw the contours and openings.
4. Check before answering: for each room with a labelled area, your contour's area at your scale should be within about 10% of it; contours do not overlap; every room label lies inside its contour. Fix what fails.`

export function promptText(prompt: PromptId, frame: string): string {
  return `${TASK}${prompt === 'B' ? PROCEDURE : '\n\nFill "labels" with the labels you used (it may be short).'}\n\n${frame}`
}
