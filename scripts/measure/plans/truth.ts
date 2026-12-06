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
      contour: z.array(point).min(3),
    }),
  ),
  doors: z.number().int().nonnegative(),
  windows: z.number().int().nonnegative(),
})

export type Truth = z.infer<typeof truthSchema>
