// What the model is asked to return: a draft of the main level of a plan, in the pixels of the
// picture it was shown (x right, y down, from the top-left corner). Pure: the runner sends it as the
// structured output format, the scorer reads answers with it.
import { z } from 'zod'

const point = z.object({ x: z.number(), y: z.number() })

export const draftSchema = z.object({
  /** Every text on the sheet that names a room, an area, a dimension or a scale, where it stands. */
  labels: z.array(z.object({ text: z.string(), at: point })),
  /** What the sheet is. */
  kind: z.enum(['floor-plan', 'sketch', 'not-a-plan']),
  /** How many separate levels (storeys, mezzanines) are drawn on the sheet; 0 when it is not a plan. */
  levelsOnSheet: z.number(),
  /** Short notes for the person: other levels left out, unclear walls, a sketch's sizes are rough. */
  warnings: z.array(z.string()),
  scale: z.object({
    mmPerPixel: z.number().nullable(),
    source: z.enum(['dimension', 'scale-bar', 'area', 'none']),
    evidence: z.string(),
  }),
  rooms: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(['room', 'balcony', 'loggia', 'terrace']),
      /** The area written in the room on the sheet, in square metres; null when none is written. */
      labelledArea: z.number().nullable(),
      /** The inner contour: the floor inside the walls, corner by corner. */
      contour: z.array(point),
    }),
  ),
  openings: z.array(
    z.object({
      type: z.enum(['door', 'window', 'passage']),
      from: point,
      to: point,
    }),
  ),
})

export type Draft = z.infer<typeof draftSchema>
