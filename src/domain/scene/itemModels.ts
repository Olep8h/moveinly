// What furniture looks like in 3D: each item as a handful of solids (a top on legs, a seat and
// a back) built to the item's own sizes. Editing stays on the plan; this only makes a chair look
// like a chair. An item of a kind that has no model here is shown as its footprint, raised.
import { footprintParts } from '../geometry/items'
import type { Point } from '../geometry/vec'
import type { Item } from '../plan/schema'
import type { ItemLook, SurfaceFinish } from './productLook'

/** One solid of a model: a convex footprint in plan coordinates between two heights, in a colour and a finish. */
export interface ItemSolid {
  footprint: Point[]
  from: number
  to: number
  color: string
  finish: SurfaceFinish
}

/** A colour made darker (factor below 1) or lighter (above 1), as #rrggbb. */
function shade(color: string, factor: number): string {
  const channel = (index: number) => {
    const value = parseInt(color.slice(1 + index * 2, 3 + index * 2), 16)
    const shaded = factor <= 1 ? value * factor : 255 - (255 - value) / factor
    return Math.max(0, Math.min(255, Math.round(shaded)))
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

/** As many sides as a round footprint has on the plan: the faces are then too close to a curve to be outlined one by one. */
const ROUND_SIDES = 32

/**
 * Builds solids in the item's own axes: x along its width from the left edge, y from its back
 * to its front, z up from its bottom. All in millimetres, each from 0 to the item's size.
 */
function builder(item: Item, finish: SurfaceFinish) {
  const angle = (item.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const solids: ItemSolid[] = []
  const toPlan = (x: number, y: number): Point => {
    const localX = x - item.width / 2
    const localY = y - item.depth / 2
    return {
      x: item.x + localX * cos - localY * sin + 0,
      y: item.y + localX * sin + localY * cos + 0,
    }
  }
  const add = (footprint: Point[], z0: number, z1: number, color: string) => {
    // Nothing reaches outside the height the item has on the plan.
    const from = Math.max(0, Math.min(item.height, z0))
    const to = Math.max(0, Math.min(item.height, z1))
    if (to - from < 1) return
    solids.push({
      footprint,
      from: item.elevation + from,
      to: item.elevation + to,
      color,
      finish,
    })
  }
  return {
    solids,
    /** A box from (x0, y0) to (x1, y1), between two heights. */
    box(
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      z0: number,
      z1: number,
      color = item.color,
    ) {
      if (x1 - x0 < 1 || y1 - y0 < 1) return
      add(
        [toPlan(x0, y0), toPlan(x1, y0), toPlan(x1, y1), toPlan(x0, y1)],
        z0,
        z1,
        color,
      )
    },
    /** A round or oval piece centred on (cx, cy). */
    round(
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      z0: number,
      z1: number,
      color = item.color,
    ) {
      add(
        Array.from({ length: ROUND_SIDES }, (_, index) => {
          const turn = (index / ROUND_SIDES) * 2 * Math.PI
          return toPlan(cx + rx * Math.cos(turn), cy + ry * Math.sin(turn))
        }),
        z0,
        z1,
        color,
      )
    },
    /** The footprint of the item itself (its real shape), between two heights. */
    outline(z0: number, z1: number, color = item.color) {
      for (const part of footprintParts(item)) add(part, z0, z1, color)
    },
  }
}

type Build = ReturnType<typeof builder>

/** Four legs set in from the corners of a box. */
function legs(
  build: Build,
  item: Item,
  top: number,
  thickness: number,
  inset = 0,
  color?: string,
) {
  const { width: w, depth: d } = item
  for (const x of [inset, w - inset - thickness])
    for (const y of [inset, d - inset - thickness])
      build.box(x, y, x + thickness, y + thickness, 0, top, color)
}

function table(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const under = item.clearanceUnder ?? Math.max(0, h - Math.min(50, h / 4))
  const dark = shade(item.color, 0.82)
  if (item.shape.kind === 'ellipse') {
    // A round table stands on one column with a foot.
    build.round(w / 2, d / 2, w * 0.28, d * 0.28, 0, Math.min(40, under), dark)
    build.round(w / 2, d / 2, w * 0.06, d * 0.06, 40, under, dark)
    build.round(w / 2, d / 2, w / 2, d / 2, under, h)
    return
  }
  const leg = Math.max(30, Math.min(70, Math.min(w, d) / 12))
  if (item.shape.kind === 'rect') {
    legs(build, item, under, leg, Math.min(40, leg), dark)
    build.box(0, 0, w, d, under, h)
    return
  }
  // A corner desk: the top has the shape of the item, with a leg under each end of the back.
  build.box(0, 0, leg, leg, 0, under, dark)
  build.box(w - leg, 0, w, leg, 0, under, dark)
  build.outline(under, h)
}

function chair(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const seat = item.seatHeight ?? Math.round(h * 0.55)
  const slab = Math.min(60, seat / 4)
  const leg = Math.max(25, Math.min(45, Math.min(w, d) / 10))
  const dark = shade(item.color, 0.82)
  legs(build, item, seat - slab, leg, 0, dark)
  build.box(0, 0, w, d, seat - slab, seat)
  // A stool is a chair that ends at its seat.
  build.box(0, 0, w, Math.min(50, d / 6), seat, h)
}

function officeChair(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const seat = item.seatHeight ?? Math.round(h * 0.5)
  const dark = shade(item.color, 0.7)
  build.round(w / 2, d / 2, w * 0.45, d * 0.45, 0, 60, dark)
  build.round(w / 2, d / 2, w * 0.06, d * 0.06, 60, seat - 70, dark)
  build.box(w * 0.05, d * 0.1, w * 0.95, d, seat - 70, seat)
  build.box(w * 0.1, d * 0.05, w * 0.9, d * 0.05 + 60, seat, h)
}

function sofa(build: Build, item: Item) {
  const { width: w, depth: d, height: h, shape } = item
  const seat = Math.round(h * 0.5)
  const back = Math.min(220, d / 4)
  const arm = Math.min(200, w / 8)
  const armTop = Math.round(h * 0.72)
  const dark = shade(item.color, 0.9)
  build.outline(0, seat)
  // The back runs along the back of the item, whatever its shape.
  build.box(0, 0, w, back, seat, h, dark)
  if (shape.kind === 'l') {
    // The long part of a corner sofa has its own back, along its outer side.
    const x = shape.cutSide === 'right' ? 0 : w - back
    build.box(x, back, x + back, d, seat, h, dark)
    const armX = shape.cutSide === 'right' ? w - arm : 0
    build.box(armX, back, armX + arm, d - shape.cutDepth, seat, armTop, dark)
    return
  }
  if (shape.kind === 'u') {
    build.box(0, back, back, d, seat, h, dark)
    build.box(w - back, back, w, d, seat, h, dark)
    return
  }
  build.box(0, back, arm, d, seat, armTop, dark)
  build.box(w - arm, back, w, d, seat, armTop, dark)
}

function bed(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const frame = Math.round(h * 0.55)
  const mattress = Math.round(h * 0.85)
  const head = Math.min(80, d / 20)
  const wood = shade(item.color, 0.8)
  build.box(0, 0, w, d, 0, frame, wood)
  build.box(30, head, w - 30, d - 30, frame, mattress, shade(item.color, 1.6))
  build.box(0, 0, w, head, frame, h, wood)
  // A pillow for each sleeper.
  const pillows = w >= 1400 ? 2 : 1
  const pillowWidth = Math.min(600, (w - 120) / pillows - 40)
  for (let index = 0; index < pillows; index++) {
    const centre = (w * (index + 0.5)) / pillows
    build.box(
      centre - pillowWidth / 2,
      head + 60,
      centre + pillowWidth / 2,
      head + 60 + Math.min(400, d / 5),
      mattress,
      h,
      '#ffffff',
    )
  }
}

function bunkBed(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const post = 60
  const wood = shade(item.color, 0.8)
  legs(build, item, h, post, 0, wood)
  for (const level of [0.18, 0.68]) {
    build.box(0, 0, w, d, h * level, h * level + 80, wood)
    build.box(
      post,
      post,
      w - post,
      d - post,
      h * level + 80,
      h * level + 220,
      shade(item.color, 1.6),
    )
  }
}

function cabinet(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  // What hangs on a wall has no plinth to stand on.
  const plinth = h > 600 && item.elevation === 0 ? Math.min(80, h / 10) : 0
  build.box(20, 0, w - 20, d - 30, 0, plinth, shade(item.color, 0.7))
  build.box(0, 0, w, d, plinth, h)
  // Doors: a hair proud of the body, with a gap between them.
  const doors = Math.max(1, Math.round(w / 550))
  for (let index = 0; index < doors; index++)
    build.box(
      (w * index) / doors + 6,
      d,
      (w * (index + 1)) / doors - 6,
      d + 0.001 + 18,
      plinth + 6,
      h - 6,
      shade(item.color, 0.93),
    )
}

function shelves(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const board = 25
  const dark = shade(item.color, 0.85)
  build.box(0, 0, board, d, 0, h)
  build.box(w - board, 0, w, d, 0, h)
  build.box(board, 0, w - board, 12, 0, h, dark)
  const levels = Math.max(2, Math.round(h / 350))
  for (let index = 0; index <= levels; index++) {
    const z = ((h - board) * index) / levels
    build.box(board, 12, w - board, d, z, z + board)
  }
}

function kitchenUnit(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const worktop = Math.min(40, h / 4)
  const plinth = Math.min(100, h / 4)
  const dark = shade(item.color, 0.6)
  const top = shade(item.color, 0.78)
  if (item.shape.kind !== 'rect') {
    // A corner unit: the same three layers, in the shape of the item.
    build.outline(0, plinth, dark)
    build.outline(plinth, h - worktop)
    build.outline(h - worktop, h, top)
    return
  }
  build.box(0, 0, w, d - 50, 0, plinth, dark)
  build.box(0, 0, w, d - 20, plinth, h - worktop)
  build.box(0, 0, w, d, h - worktop, h, top)
}

function plant(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  build.round(
    w / 2,
    d / 2,
    w * 0.3,
    d * 0.3,
    0,
    h * 0.3,
    shade(item.color, 0.8),
  )
  build.round(w / 2, d / 2, w * 0.08, d * 0.08, h * 0.3, h * 0.5, '#8a6f4e')
  build.round(w / 2, d / 2, w / 2, d / 2, h * 0.5, h, '#9cc59a')
}

function lamp(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  const dark = shade(item.color, 0.6)
  build.round(w / 2, d / 2, w * 0.35, d * 0.35, 0, Math.min(30, h / 10), dark)
  build.round(
    w / 2,
    d / 2,
    w * 0.04 + 8,
    d * 0.04 + 8,
    Math.min(30, h / 10),
    h * 0.75,
    dark,
  )
  build.round(w / 2, d / 2, w / 2, d / 2, h * 0.75, h)
}

function bathtub(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  build.box(0, 0, w, d, 0, h - 20)
  const rim = Math.min(70, Math.min(w, d) / 6)
  // The rim, and the water line inside it.
  build.box(0, 0, w, rim, h - 20, h)
  build.box(0, d - rim, w, d, h - 20, h)
  build.box(0, rim, rim, d - rim, h - 20, h)
  build.box(w - rim, rim, w, d - rim, h - 20, h)
  build.box(rim, rim, w - rim, d - rim, h - 20, h - 10, '#cfe6fa')
}

function toilet(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  build.box(w * 0.05, 0, w * 0.95, d * 0.28, 0, h)
  build.round(w / 2, d * 0.62, w * 0.42, d * 0.38, 0, h * 0.5)
}

function washbasin(build: Build, item: Item) {
  const { width: w, depth: d, height: h } = item
  build.box(w * 0.3, 0, w * 0.7, d * 0.5, 0, h - 150, shade(item.color, 0.9))
  // The bowl is a rim around the water, a little below its edge.
  build.box(0, 0, w, d, h - 150, h - 20)
  const rim = Math.min(60, Math.min(w, d) / 6)
  build.box(0, 0, w, rim, h - 20, h)
  build.box(0, d - rim, w, d, h - 20, h)
  build.box(0, rim, rim, d - rim, h - 20, h)
  build.box(w - rim, rim, w, d - rim, h - 20, h)
  build.box(rim, rim, w - rim, d - rim, h - 20, h - 10, '#cfe6fa')
}

const MODELS: Readonly<
  Partial<Record<string, (build: Build, item: Item) => void>>
> = {
  table,
  table_round: table,
  coffee_table: table,
  desk: table,
  desk_corner: table,
  kids_desk: table,
  bench: table,
  chair,
  bar_stool: chair,
  office_chair: officeChair,
  sofa,
  sofa_small: sofa,
  sofa_corner: sofa,
  sofa_u: sofa,
  sofa_bed: sofa,
  armchair: sofa,
  bed,
  bed_single: bed,
  crib: bed,
  bunk_bed: bunkBed,
  wardrobe: cabinet,
  hall_wardrobe: cabinet,
  dresser: cabinet,
  sideboard: cabinet,
  nightstand: cabinet,
  tv_stand: cabinet,
  shoe_cabinet: cabinet,
  bathroom_cabinet: cabinet,
  kitchen_tall: cabinet,
  kitchen_wall_60: cabinet,
  kitchen_wall_80: cabinet,
  fridge: cabinet,
  bookshelf: shelves,
  shelf: shelves,
  counter: kitchenUnit,
  kitchen_base_40: kitchenUnit,
  kitchen_base_60: kitchenUnit,
  kitchen_base_80: kitchenUnit,
  kitchen_sink: kitchenUnit,
  kitchen_hob: kitchenUnit,
  kitchen_island: kitchenUnit,
  kitchen_corner: kitchenUnit,
  cooker: kitchenUnit,
  dishwasher: kitchenUnit,
  washing_machine: kitchenUnit,
  plant,
  floor_lamp: lamp,
  table_lamp: lamp,
  bathtub,
  toilet,
  washbasin,
}

/** Models that follow whatever shape the item has, and those that are round themselves. */
const ANY_SHAPE = new Set<unknown>([table, kitchenUnit])
const ROUND = new Set<unknown>([lamp, plant, officeChair])

/**
 * The solids an item is shown as in 3D. A model is picked by the kind of the item; an item of
 * an unknown kind is a table when it has room under it, a chair when it has a seat height, and
 * otherwise its footprint raised to its height. Every solid lies within the item's height.
 * `look` (see `itemLook`) gives the colour its shades are made from and the finish; without it
 * the item is in its own colour, plain.
 */
export function itemSolids(
  item: Item,
  look: ItemLook = { color: item.color, finish: 'plain' },
): ItemSolid[] {
  const model =
    MODELS[item.kind] ??
    (item.clearanceUnder ? table : item.seatHeight ? chair : undefined)
  // The models shade `item.color`: what is built is the item in the colour of its look.
  const shown =
    look.color === item.color ? item : { ...item, color: look.color }
  const build = builder(shown, look.finish)
  // A model made of boxes would fill the whole box of an item that is round, an L or a U on
  // the plan: such an item is shown as its own shape instead.
  const fitsShape =
    item.shape.kind === 'rect' ||
    (model !== undefined && ANY_SHAPE.has(model)) ||
    (model === sofa && item.shape.kind !== 'ellipse') ||
    (ROUND.has(model) && item.shape.kind === 'ellipse')
  if (model && fitsShape) model(build, shown)
  // A model that came out empty (an item a few millimetres high) falls back to the plain shape.
  if (build.solids.length === 0) build.outline(0, item.height)
  return build.solids
}
