// What the model is asked for a plan from a picture: prompt A of the measurement with the tiles
// note (the chosen variant, `docs/reviews/2026-12-06-plan-recognition-measure.md`). The product
// and the regression set (`scripts/measure/plans`) both read it from here, so the set always runs
// the product's prompt.
import type { DraftLocale } from './limits'

/** The task and its rules, the same for every input form. */
export const PLAN_TASK = `You read a floor plan for an apartment planner. A person uploaded this sheet to start their plan from it; they will correct your draft by hand, so a smaller correct draft beats a complete wrong one.

Return a draft of ONE level: the main level of the apartment.
- Rooms: every room, hall, bathroom, kitchen, storage room, and every balcony, loggia or terrace, each as its inner contour: the floor inside its walls, corner by corner, in order around the room. Neighbouring rooms are one wall thickness apart; a contour never runs through a wall or covers another room. An open kitchen and living room that share one floor without a wall between them are one room.
- Room names: each room has a short id ("r1", "r2"...) and its name as written on the sheet, without the brochure's room number or code ("1.02", "A3", "(05)"); a room named only by a number gets a plain name for what it is (hall, bathroom, kitchen...) in the language named at the end.
- Openings: doors, windows and wall gaps (passages), each as the segment it occupies along its wall. For a door also say, from its drawing: leaves, "single", "double" (two leaves meeting in the middle) or "sliding" (a sliding or pocket door: a leaf drawn as a line in or along the wall, no arc); opensInto, the id of the room the leaf swings into (for a sliding door, the room on whose side the leaf runs), or "outside" when it swings out of the apartment (to the staircase, a corridor, outside); hingeEnd, which end of your segment the leaf is hinged at, "start" (from) or "end" (to), where the swing arc meets the wall at its centre. Null for what the drawing does not show, and for windows and passages.
- Scale: millimetres per coordinate unit, from written dimensions (best), a scale bar, or labelled areas; say which and quote what you used. If nothing gives a scale, null with source "none".
- labelledArea: the area written in that room on the sheet (m²), else null. Never compute it yourself.
- Outline: the outer face of the walls around the apartment, corner by corner: the outside of the exterior walls and of the walls to the neighbours and the staircase. Null when the sheet does not show it.
- Warnings: what the person must check, each with a code: "other-levels" (storeys you left out), "height-step" (a podium or steps inside the storey; room is the raised room's name), "sketch" (a hand-drawn sketch, sizes approximate), "curved-walls" (curved walls drawn as straight pieces), "cut-off" (the sheet cuts off part of the apartment), "scale-doubt" (the sheet's numbers disagree with each other or with the areas: check the scale), "dashed-partition" (a partition drawn dashed or marked optional, so the space behind it has no number or area of its own: draw that space and its room as one room; room is that room's name), "other" (anything else). room: the room it is about, else null. text: one short sentence in the language named at the end.

Rules:
- One storey per draft. Several storeys on one sheet (floors, a gallery above, a cellar): draw only the main one (with the entrance, else the largest), set levelsOnSheet, and add the warning "other-levels" naming the storeys you left out.
- A podium or steps inside the storey (up to about 1.5 m) are part of it: draw the raised area as its own room and add the warning "height-step" for it.
- A hand-drawn sketch: kind "sketch", draw what is there, and add the warning "sketch".
- Not a floor plan (a photo of a room, a render, a document): kind "not-a-plan", no rooms, no openings. Never invent an apartment.
- Furniture, fixtures, hatching, dimension lines and text are not walls.`

/** Prompt A's closing line (prompt B of the measurement has a procedure instead). */
export const LABELS_NOTE =
  '\n\nFill "labels" with the labels you used (it may be short).'

/** What the coordinates are, for a picture of `width` × `height` pixels. */
export const pictureFrame = (width: number, height: number): string =>
  `Coordinates are pixels of the picture you are shown (${width} × ${height}): x to the right, y down, from the top-left corner.`

export const TILES_NOTE =
  "\n\nPicture 1 is the whole sheet. Pictures 2 to 5 are its four quarters enlarged (they overlap a little), to read small labels and dimensions and to see walls, doors and windows; each says where it lies on picture 1. Every coordinate in your answer is in picture 1's pixels."

/** The language the person reads the app in, for the only free text of a draft: the warnings' sentences. */
const LANGUAGES: Record<DraftLocale, string> = { en: 'English', cs: 'Czech' }

export const languageNote = (locale: DraftLocale): string =>
  `\n\nWrite every warning's text in ${LANGUAGES[locale]}.`

/** The text after the five pictures: the task, prompt A's line, the frame, the tiles note and the notes' language. */
export const draftPrompt = (
  width: number,
  height: number,
  locale: DraftLocale = 'en',
): string =>
  `${PLAN_TASK}${LABELS_NOTE}\n\n${pictureFrame(width, height)}${TILES_NOTE}${languageNote(locale)}`

/**
 * The same text in two parts, for the cached request: what is the same for everyone (kept by the
 * API between requests, so not a letter of it may depend on the picture or the person), and what
 * belongs to this sheet.
 */
export const DRAFT_INSTRUCTIONS = `${PLAN_TASK}${LABELS_NOTE}${TILES_NOTE}`

export const sheetNote = (
  width: number,
  height: number,
  locale: DraftLocale = 'en',
): string => `${pictureFrame(width, height)}${languageNote(locale)}`

/** The line before picture 1. */
export const wholeCaption = (width: number, height: number): string =>
  `Picture 1: the whole sheet, ${width} × ${height} px.`

/** The line before a quarter: where it lies on picture 1 and how much larger it is shown. */
export const tileCaption = (
  index: number,
  name: string,
  rect: { x: number; y: number; width: number; height: number },
  factor: number,
): string =>
  `Picture ${index + 2}: the ${name} quarter, from x ${rect.x}, y ${rect.y}, ${rect.width} × ${rect.height} px of picture 1, shown ${factor.toFixed(2)} times larger.`
