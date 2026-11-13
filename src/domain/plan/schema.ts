import { z } from 'zod'

export const CURRENT_SCHEMA_VERSION = 2
export const DEFAULT_CEILING_HEIGHT = 2600
export const DEFAULT_WALL_THICKNESS = 150

// All real-world dimensions are integer millimetres.
const id = z.string().min(1)
const coordinate = z.int()
const positiveLength = z.int().positive()
const nonNegativeLength = z.int().nonnegative()

const pointSchema = z.strictObject({ x: coordinate, y: coordinate })

export const underlaySchema = z.strictObject({
  /** Key of the image blob in browser storage. */
  imageId: id,
  /** Position of the image's top-left corner. */
  x: coordinate,
  y: coordinate,
  /** Calibration result. Not an integer: it is a ratio, not a dimension. */
  mmPerPixel: z.number().positive(),
  opacity: z.number().min(0).max(1),
  locked: z.boolean(),
})

export const roomPointSchema = z.strictObject({
  id,
  x: coordinate,
  y: coordinate,
  /** Thickness of the wall on the edge that starts at this point. Overrides the plan value. */
  wallThickness: positiveLength.optional(),
})

export const roomSchema = z.strictObject({
  id,
  name: z.string(),
  /**
   * Inner contour, closed implicitly. The edge identified by a point id runs from that point
   * to the next one (the last point connects back to the first). Point order is not constrained.
   */
  points: z.array(roomPointSchema).min(3),
  /** Overrides the plan value. */
  ceilingHeight: positiveLength.optional(),
})

/** A free wall or partition, given by its centre line. */
export const wallSchema = z.strictObject({
  id,
  a: pointSchema,
  b: pointSchema,
  thickness: positiveLength,
  /** Defaults to the ceiling height. */
  height: positiveLength.optional(),
})

const openingHostSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('roomEdge'), roomId: id, pointId: id }),
  z.strictObject({ kind: z.literal('wall'), wallId: id }),
])

const openingShape = {
  id,
  host: openingHostSchema,
  /** Distance along the host from its start to the near side of the opening. */
  offset: nonNegativeLength,
  width: positiveLength,
  height: positiveLength,
  /** Height of the opening's bottom above the floor; 0 for doors. */
  sillHeight: nonNegativeLength,
}

/**
 * A host runs from its start to its end: a room edge from its start point to the next one,
 * a free wall from `a` to `b`. "Left" and "right" are the sides of that direction as seen on screen.
 */
export const doorSchema = z.strictObject({
  ...openingShape,
  type: z.literal('door'),
  /** Which side of the opening the hinges are on: the one nearer the host's start, or its end. */
  hinge: z.enum(['start', 'end']),
  /** The side of the host the door leaf opens to. */
  swing: z.enum(['left', 'right']),
})

export const windowSchema = z.strictObject({
  ...openingShape,
  type: z.literal('window'),
})

export const openingSchema = z.discriminatedUnion('type', [
  doorSchema,
  windowSchema,
])

export const itemSchema = z.strictObject({
  id,
  name: z.string(),
  kind: z.string().min(1),
  /** Centre of the footprint. */
  x: coordinate,
  y: coordinate,
  /** Degrees, clockwise on screen, in [0, 360). */
  rotation: z.number().min(0).lt(360),
  width: positiveLength,
  depth: positiveLength,
  height: positiveLength,
  /** Height of the item's bottom above the floor. */
  elevation: nonNegativeLength,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** Reserved for Phase 3 (real store products). */
  productId: id.optional(),
})

type IssueContext = z.core.$RefinementCtx

function checkUniqueIds(
  entries: ReadonlyArray<{ id: string }>,
  basePath: ReadonlyArray<PropertyKey>,
  ctx: IssueContext,
): void {
  const seen = new Set<string>()
  entries.forEach((entry, index) => {
    if (seen.has(entry.id)) {
      ctx.addIssue({
        code: 'custom',
        message: `Duplicate id "${entry.id}"`,
        path: [...basePath, index, 'id'],
      })
    }
    seen.add(entry.id)
  })
}

export const planSchema = z
  .strictObject({
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    units: z.literal('mm'),
    ceilingHeight: positiveLength,
    /** Default thickness of the walls derived from room edges. */
    wallThickness: positiveLength,
    underlay: underlaySchema.optional(),
    rooms: z.array(roomSchema),
    walls: z.array(wallSchema),
    openings: z.array(openingSchema),
    items: z.array(itemSchema),
  })
  .superRefine((plan, ctx) => {
    checkUniqueIds(plan.rooms, ['rooms'], ctx)
    checkUniqueIds(plan.walls, ['walls'], ctx)
    checkUniqueIds(plan.openings, ['openings'], ctx)
    checkUniqueIds(plan.items, ['items'], ctx)
    plan.rooms.forEach((room, index) => {
      checkUniqueIds(room.points, ['rooms', index, 'points'], ctx)
    })

    const roomsById = new Map(plan.rooms.map((room) => [room.id, room]))
    const wallIds = new Set(plan.walls.map((wall) => wall.id))

    plan.openings.forEach((opening, index) => {
      const hostPath = ['openings', index, 'host']
      const { host } = opening

      if (host.kind === 'wall') {
        if (!wallIds.has(host.wallId)) {
          ctx.addIssue({
            code: 'custom',
            message: `Unknown wall "${host.wallId}"`,
            path: [...hostPath, 'wallId'],
          })
        }
        return
      }

      const room = roomsById.get(host.roomId)
      if (!room) {
        ctx.addIssue({
          code: 'custom',
          message: `Unknown room "${host.roomId}"`,
          path: [...hostPath, 'roomId'],
        })
      } else if (!room.points.some((point) => point.id === host.pointId)) {
        ctx.addIssue({
          code: 'custom',
          message: `Room "${host.roomId}" has no point "${host.pointId}"`,
          path: [...hostPath, 'pointId'],
        })
      }
    })
  })

export type PlanDocument = z.infer<typeof planSchema>
export type Underlay = z.infer<typeof underlaySchema>
export type Room = z.infer<typeof roomSchema>
export type RoomPoint = z.infer<typeof roomPointSchema>
export type Wall = z.infer<typeof wallSchema>
export type Opening = z.infer<typeof openingSchema>
export type Door = z.infer<typeof doorSchema>
export type OpeningHost = z.infer<typeof openingHostSchema>
export type Item = z.infer<typeof itemSchema>
