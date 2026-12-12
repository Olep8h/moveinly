// What the model returns for a picture of a floor plan: a draft of the main level, in the pixels
// of the picture it was shown (x right, y down, from the top-left corner). The product sends it as
// the structured output format and the regression set (`scripts/measure/plans`) reads answers
// with it, so both always use one schema. `fromDraft` turns a draft into a plan.
import { z } from 'zod'

const point = z.object({ x: z.number(), y: z.number() })

/**
 * What the model may warn the person about. Each has our own text in the app; `other` carries
 * the model's own sentence, shown as it is, so a kind of warning we did not foresee is not lost.
 */
export const DRAFT_WARNING_CODES = [
  'other-levels',
  'height-step',
  'sketch',
  'curved-walls',
  'cut-off',
  'scale-doubt',
  'dashed-partition',
  'other',
] as const

export type DraftWarningCode = (typeof DRAFT_WARNING_CODES)[number]

export const draftSchema = z.object({
  /** Every text on the sheet that names a room, an area, a dimension or a scale, where it stands. */
  labels: z.array(z.object({ text: z.string(), at: point })),
  /** What the sheet is. */
  kind: z.enum(['floor-plan', 'sketch', 'not-a-plan']),
  /** How many separate levels (storeys, mezzanines) are drawn on the sheet; 0 when it is not a plan. */
  levelsOnSheet: z.number(),
  /** Notes for the person, each with a code; `room` names the room it is about, when there is one. */
  warnings: z.array(
    z.object({
      code: z.enum(DRAFT_WARNING_CODES),
      room: z.string().nullable(),
      /** One short sentence, in the language the request names (English by default). */
      text: z.string(),
    }),
  ),
  scale: z.object({
    mmPerPixel: z.number().nullable(),
    source: z.enum(['dimension', 'scale-bar', 'area', 'none']),
    evidence: z.string(),
    /** The sheet's other readings of the scale (another dimension, the scale bar, the areas), each as mm per pixel. */
    readings: z
      .array(
        z.object({
          source: z.enum(['dimension', 'scale-bar', 'area']),
          mmPerPixel: z.number(),
        }),
      )
      .default([]),
  }),
  /** The outer face of the walls around the apartment, corner by corner; null when not drawn. */
  outline: z.array(point).nullable(),
  rooms: z.array(
    z.object({
      /** A short id of the room in this draft ("r1"), which a door's `opensInto` names. */
      id: z.string().nullable().default(null),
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
      /** A door: the id of the room its leaf opens into, or "outside"; null when not a door or not drawn. */
      opensInto: z.string().nullable().default(null),
      /** A door: the end of the segment (from or to) its hinges are at; null for a double or sliding door. */
      hingeEnd: z.enum(['start', 'end']).nullable().default(null),
      /** A door: one leaf on hinges, two, or a leaf that slides; null when not a door or not drawn. */
      leaves: z.enum(['single', 'double', 'sliding']).nullable().default(null),
    }),
  ),
})

export type Draft = z.infer<typeof draftSchema>
export type DraftRoom = Draft['rooms'][number]
export type DraftOpening = Draft['openings'][number]
