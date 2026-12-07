import { z } from 'zod'
import { MATERIAL_IDS, PALETTE_IDS } from '../taste/styles'

export const CURRENT_SCHEMA_VERSION = 8
export const DEFAULT_CEILING_HEIGHT = 2600
export const DEFAULT_WALL_THICKNESS = 150

// All real-world dimensions are integer millimetres.
const id = z.string().min(1)
/** Coordinates stay within 10 km of the origin, sizes within 1 km: far more than any building, */
/** and small enough that arithmetic on them stays exact. */
export const MAX_COORDINATE = 10_000_000
export const MAX_LENGTH = 1_000_000
/** How many rooms, walls, openings, items or structures one plan can hold. */
export const MAX_ENTITIES = 5000

const coordinate = z.int().min(-MAX_COORDINATE).max(MAX_COORDINATE)
const positiveLength = z.int().positive().max(MAX_LENGTH)
const nonNegativeLength = z.int().nonnegative().max(MAX_LENGTH)

const pointSchema = z.strictObject({ x: coordinate, y: coordinate })

/** The largest pixel coordinate of a plan image's crop: far beyond any image a browser can decode. */
export const MAX_IMAGE_PIXEL = 1_000_000

const imagePixel = z.int().nonnegative().max(MAX_IMAGE_PIXEL)
const imagePixelLength = z.int().positive().max(MAX_IMAGE_PIXEL)

/**
 * The part of a plan image that is shown (schema version 8), in the image's own pixels, so it stays
 * on the same part of the picture when the image is moved or scaled. The file is kept whole. The
 * image's size is not in the document: whoever draws or measures the crop clamps it to the image.
 */
export const underlayCropSchema = z.strictObject({
  x: imagePixel,
  y: imagePixel,
  width: imagePixelLength,
  height: imagePixelLength,
})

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
  /** Only this part of the image is shown; the whole image when absent. */
  crop: underlayCropSchema.optional(),
})

export const roomPointSchema = z.strictObject({
  id,
  x: coordinate,
  y: coordinate,
  /** Thickness of the wall on the edge that starts at this point. Overrides the plan value. */
  wallThickness: positiveLength.optional(),
  /**
   * What stands on the edge that starts at this point; a wall when absent.
   * "railing" is a thin barrier (a balcony), "none" is an open side, or a side that lies
   * against another room's wall. Openings are hosted on walls only.
   */
  boundary: z.enum(['wall', 'railing', 'none']).optional(),
})

/** The largest price, in the smallest unit of its currency: a hundred million of the whole unit. */
export const MAX_PRICE = 10_000_000_000
/** An ISO 4217 code: three capital letters. */
const currencyCode = z.string().regex(/^[A-Z]{3}$/)

/**
 * What the owner means to spend on a room's furniture (schema version 7): an amount in the
 * smallest unit of its currency, never converted. Not part of the room's place, so a lock
 * does not hold it.
 */
export const roomBudgetSchema = z.strictObject({
  amount: z.int().min(1).max(MAX_PRICE),
  currency: currencyCode,
})

export const roomSchema = z.strictObject({
  id,
  name: z.string(),
  /** What the space is. Everything but "room" is outdoor area and is totalled separately. */
  kind: z.enum(['room', 'balcony', 'loggia', 'terrace']),
  /**
   * Inner contour, closed implicitly. The edge identified by a point id runs from that point
   * to the next one (the last point connects back to the first). Point order is not constrained.
   */
  points: z.array(roomPointSchema).min(3).max(MAX_ENTITIES),
  /** Overrides the plan value. */
  ceilingHeight: positiveLength.optional(),
  /** Set by the user: it cannot be moved, resized, turned or deleted until it is unlocked. */
  locked: z.boolean().optional(),
  /** What the owner means to spend on its furniture (schema version 7). */
  budget: roomBudgetSchema.optional(),
})

const rectShape = z.strictObject({ kind: z.literal('rect') })
/** Inscribed in the width x depth box: a circle when the two are equal. */
const ellipseShape = z.strictObject({ kind: z.literal('ellipse') })
/**
 * A rectangle with a rectangular notch cut from its front, on the given side
 * (a corner sofa, an L-shaped desk). The other two corners are these two turned around.
 */
const lShape = z.strictObject({
  kind: z.literal('l'),
  /** Size of the notch along the width and along the depth of the item. */
  cutWidth: positiveLength,
  cutDepth: positiveLength,
  cutSide: z.enum(['left', 'right']),
})

/**
 * A rectangle with a rectangular notch cut from the middle of its front (a U-shaped sofa):
 * a back part `seatDepth` deep across the whole width, and an arm `armWidth` wide on each side.
 */
const uShape = z.strictObject({
  kind: z.literal('u'),
  armWidth: positiveLength,
  seatDepth: positiveLength,
})

/** The outline of a furniture item within its width x depth box. */
export const itemShapeSchema = z.discriminatedUnion('kind', [
  rectShape,
  ellipseShape,
  lShape,
  uShape,
])

/**
 * A part of the building that stands in a room: not furniture, so it is not bought,
 * not in the catalogue and not moved with the furniture. Placed like an item.
 */
export const structureSchema = z.strictObject({
  id,
  kind: z.enum(['column']),
  shape: z.discriminatedUnion('kind', [rectShape, ellipseShape]),
  /** Centre of the footprint. */
  x: coordinate,
  y: coordinate,
  /** Degrees, clockwise on screen, in [0, 360). */
  rotation: z.number().min(0).lt(360),
  width: positiveLength,
  depth: positiveLength,
  /** Defaults to the ceiling height. */
  height: positiveLength.optional(),
  /** Set by the user: it cannot be moved, resized, turned or deleted until it is unlocked. */
  locked: z.boolean().optional(),
})

/** A free wall or partition, given by its centre line. */
export const wallSchema = z.strictObject({
  id,
  a: pointSchema,
  b: pointSchema,
  thickness: positiveLength,
  /** Defaults to the ceiling height. */
  height: positiveLength.optional(),
  /** Set by the user: it cannot be moved, resized, turned or deleted until it is unlocked. */
  locked: z.boolean().optional(),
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
  /** Set by the user: it cannot be moved, resized, turned or deleted until it is unlocked. */
  locked: z.boolean().optional(),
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
  /**
   * How the door opens: a leaf on hinges, a leaf that slides along the wall, or one that slides
   * into it. A sliding or pocket leaf goes to the `hinge` side of the opening; a sliding leaf
   * runs along the `swing` face of the wall.
   */
  operation: z.enum(['swing', 'sliding', 'pocket']),
})

/** A gap in a wall to walk through: no leaf, no hinges. */
export const passageSchema = z.strictObject({
  ...openingShape,
  type: z.literal('passage'),
})

export const windowSchema = z.strictObject({
  ...openingShape,
  type: z.literal('window'),
})

export const openingSchema = z.discriminatedUnion('type', [
  doorSchema,
  windowSchema,
  passageSchema,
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
  shape: itemShapeSchema,
  /** Free height under the item (a table, a bed on legs): what is lower than this can stand under it. */
  clearanceUnder: nonNegativeLength.optional(),
  /** Height of the part that can go under another item: the seat of a chair, without its back. */
  seatHeight: positiveLength.optional(),
  /** Set by the user: this item is never reported as being in the way. */
  ignoreOverlap: z.boolean().optional(),
  /** The real product this item is going to be (one of the plan's `products`). */
  productId: id.optional(),
  /**
   * The item this one stands on (schema version 6): a lamp on a table. Its `elevation` is then
   * the top of that item, and it goes where that item goes (see `plan/stacking.ts`).
   */
  standsOn: id.optional(),
  /** Width, depth and height are those of the item's product, and follow them. */
  sizeFromProduct: z.boolean().optional(),
  /** Set by the user: it cannot be moved, resized, turned or deleted until it is unlocked. */
  locked: z.boolean().optional(),
})

/** How many products one plan can hold. */
export const MAX_PRODUCTS = 500

/** Half of a character that takes two units (an emoji cut in the middle): text like that cannot be stored on the server. */
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
const wholeText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => !LONE_SURROGATE.test(value), 'Half of a character')

/** An address on the web: http or https, nothing else (no scripts, no data). */
const webAddress = (protocols: ReadonlyArray<string>) =>
  z
    .string()
    .max(2000)
    .refine((value) => {
      try {
        return protocols.includes(new URL(value).protocol)
      } catch {
        return false
      }
    }, 'Must be a web address')

/**
 * A real product of a real shop (schema version 5). Everything but the name is optional: a
 * product is often known by its link first, and its price or size is filled in later.
 */
export const productSchema = z
  .strictObject({
    id,
    name: wholeText(200).min(1),
    /** The product's page in the shop. */
    url: webAddress(['http:', 'https:']).optional(),
    /** The shop, as shown in the shopping list (usually the site's address). */
    store: wholeText(100).min(1).optional(),
    /** In the smallest unit of `currency` (haléře, cents): an integer, like every dimension. */
    price: z.int().nonnegative().max(MAX_PRICE).optional(),
    /** ISO 4217 code. */
    currency: currencyCode.optional(),
    /** A picture of the product on the shop's site. It is linked, not copied. */
    imageUrl: webAddress(['https:']).optional(),
    /** The size the shop states, in millimetres. */
    width: positiveLength.optional(),
    depth: positiveLength.optional(),
    height: positiveLength.optional(),
    note: wholeText(1000).optional(),
    /** Ticked off in the shopping list. */
    bought: z.boolean().optional(),
    /**
     * What the catalogue says the product looks like (schema version 7): its palette and
     * materials, the B6 tags. Filled only for a product chosen from the catalogue; the 3D view
     * colours the item's model by them (`itemLook`).
     */
    palette: z.enum(PALETTE_IDS).optional(),
    materials: z
      .array(z.enum(MATERIAL_IDS))
      .min(1)
      .max(MATERIAL_IDS.length)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'A material is listed twice',
      })
      .optional(),
  })
  .refine(
    (product) => product.price === undefined || product.currency !== undefined,
    { message: 'A price needs a currency', path: ['currency'] },
  )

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
    rooms: z.array(roomSchema).max(MAX_ENTITIES),
    walls: z.array(wallSchema).max(MAX_ENTITIES),
    structures: z.array(structureSchema).max(MAX_ENTITIES),
    openings: z.array(openingSchema).max(MAX_ENTITIES),
    items: z.array(itemSchema).max(MAX_ENTITIES),
    products: z.array(productSchema).max(MAX_PRODUCTS),
  })
  .superRefine((plan, ctx) => {
    checkUniqueIds(plan.rooms, ['rooms'], ctx)
    checkUniqueIds(plan.walls, ['walls'], ctx)
    checkUniqueIds(plan.openings, ['openings'], ctx)
    checkUniqueIds(plan.items, ['items'], ctx)
    checkUniqueIds(plan.structures, ['structures'], ctx)
    checkUniqueIds(plan.products, ['products'], ctx)

    const productIds = new Set(plan.products.map((product) => product.id))
    plan.items.forEach((item, index) => {
      if (item.productId !== undefined && !productIds.has(item.productId))
        ctx.addIssue({
          code: 'custom',
          message: `Unknown product "${item.productId}"`,
          path: ['items', index, 'productId'],
        })
    })

    // What stands on what: on an item that is there, and never in a circle.
    const supportOf = new Map(
      plan.items.flatMap((item) =>
        item.standsOn === undefined ? [] : [[item.id, item.standsOn] as const],
      ),
    )
    const itemIds = new Set(plan.items.map((item) => item.id))
    plan.items.forEach((item, index) => {
      if (item.standsOn === undefined) return
      const refuse = (message: string) =>
        ctx.addIssue({
          code: 'custom',
          message,
          path: ['items', index, 'standsOn'],
        })
      if (!itemIds.has(item.standsOn))
        return refuse(`Unknown item "${item.standsOn}"`)
      const seen = new Set([item.id])
      for (
        let under: string | undefined = item.standsOn;
        under !== undefined;
        under = supportOf.get(under)
      ) {
        if (seen.has(under)) return refuse('An item cannot stand on itself')
        seen.add(under)
      }
    })

    plan.items.forEach((item, index) => {
      const tooBig = (key: string, value: number, limit: number) =>
        ctx.addIssue({
          code: 'custom',
          message: `Must be smaller than ${limit} (got ${value})`,
          path: ['items', index, key],
        })
      if (
        item.clearanceUnder !== undefined &&
        item.clearanceUnder >= item.height
      )
        tooBig('clearanceUnder', item.clearanceUnder, item.height)
      if (item.seatHeight !== undefined && item.seatHeight > item.height)
        tooBig('seatHeight', item.seatHeight, item.height + 1)
      if (item.shape.kind === 'u') {
        // The arms and the back must leave a notch between them.
        if (item.shape.armWidth * 2 >= item.width)
          tooBig('shape', item.shape.armWidth * 2, item.width)
        if (item.shape.seatDepth >= item.depth)
          tooBig('shape', item.shape.seatDepth, item.depth)
      }
      if (item.shape.kind !== 'l') return
      // The notch must leave something of the item on both sides of it.
      const cuts = [
        ['cutWidth', item.shape.cutWidth, item.width],
        ['cutDepth', item.shape.cutDepth, item.depth],
      ] as const
      for (const [key, cut, size] of cuts) {
        if (cut >= size) {
          ctx.addIssue({
            code: 'custom',
            message: `The cut must be smaller than the item (${size})`,
            path: ['items', index, 'shape', key],
          })
        }
      }
    })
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
export type UnderlayCrop = z.infer<typeof underlayCropSchema>
export type Room = z.infer<typeof roomSchema>
export type RoomBudget = z.infer<typeof roomBudgetSchema>
export type RoomPoint = z.infer<typeof roomPointSchema>
export type Wall = z.infer<typeof wallSchema>
export type Opening = z.infer<typeof openingSchema>
export type Door = z.infer<typeof doorSchema>
export type OpeningHost = z.infer<typeof openingHostSchema>
export type Item = z.infer<typeof itemSchema>
export type ItemShape = z.infer<typeof itemShapeSchema>
export type Structure = z.infer<typeof structureSchema>
export type Product = z.infer<typeof productSchema>
export type RoomKind = Room['kind']
export type EdgeBoundary = NonNullable<RoomPoint['boundary']>
