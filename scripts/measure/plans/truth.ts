// The traced truth of one plan, in the prepared picture's pixels. Kept outside the repository.
import { z } from 'zod'

const point = z.object({ x: z.number(), y: z.number() })

export const truthSchema = z.object({
  kind: z.enum(['floor-plan', 'sketch', 'not-a-plan']),
  levelsOnSheet: z.number().int().nonnegative(),
  /** The scale read from the sheet's dimensions or scale bar; null when the sheet gives none. */
  mmPerPixel: z.number().positive().nullable(),
  rooms: z.array(
    z.object({
      name: z.string(),
      kind: z.enum(['room', 'balcony', 'loggia', 'terrace']),
      labelledArea: z.number().nullable(),
      /** A raised part of the storey (a podium): the height-step warning counts only when it is drawn. */
      heightStep: z.boolean().optional(),
      contour: z.array(point).min(3),
    }),
  ),
  /** Doors, windows and wall gaps, each as the segment it takes along its wall. */
  openings: z.array(
    z.object({
      type: z.enum(['door', 'window', 'passage']),
      from: point,
      to: point,
    }),
  ),
  /** What the draft must warn about: a step in the floor (a podium), a sketch's rough sizes. */
  expectedWarnings: z.array(z.enum(['height-step', 'sketch', 'other-levels'])),
})

export type Truth = z.infer<typeof truthSchema>
