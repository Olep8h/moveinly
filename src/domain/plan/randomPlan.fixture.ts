// For tests: small random plans from a seed, made to put things where the free-space search is
// most delicate: furniture at 0 to 12 mm from a wall or from another piece, turned or not, of
// every shape, under and on top of each other, by doors, windows, partitions, columns and railings.
// The same seed gives the same plan (with new ids).
import { sequence } from './apartment.fixture'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createStructure,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import type { ProductSize } from './fitRanking'
import type { Item, ItemShape, Opening, PlanDocument, Room } from './schema'

interface Piece {
  kind: string
  width: number
  depth: number
  height: number
  shape?: ItemShape
  elevation?: number
  clearanceUnder?: number
  seatHeight?: number
}

const PIECES: readonly Piece[] = [
  { kind: 'sofa', width: 2000, depth: 900, height: 800 },
  { kind: 'wardrobe', width: 1200, depth: 600, height: 2100 },
  { kind: 'bed', width: 1600, depth: 2000, height: 500 },
  { kind: 'table', width: 1400, depth: 800, height: 750, clearanceUnder: 700 },
  { kind: 'desk', width: 1000, depth: 500, height: 750, clearanceUnder: 680 },
  { kind: 'chair', width: 450, depth: 500, height: 900, seatHeight: 450 },
  { kind: 'stool', width: 350, depth: 350, height: 450 },
  { kind: 'rug', width: 2000, depth: 1400, height: 10 },
  { kind: 'bookcase', width: 800, depth: 300, height: 2000 },
  {
    kind: 'sofa_corner',
    width: 2400,
    depth: 1600,
    height: 800,
    shape: { kind: 'l', cutWidth: 1400, cutDepth: 800, cutSide: 'right' },
  },
  {
    kind: 'sofa_corner',
    width: 2200,
    depth: 1500,
    height: 800,
    shape: { kind: 'l', cutWidth: 1200, cutDepth: 700, cutSide: 'left' },
  },
  {
    kind: 'sofa_u',
    width: 2800,
    depth: 1800,
    height: 800,
    shape: { kind: 'u', armWidth: 800, seatDepth: 900 },
  },
  {
    kind: 'round_table',
    width: 1000,
    depth: 1000,
    height: 750,
    shape: { kind: 'ellipse' },
    clearanceUnder: 700,
  },
  { kind: 'wall_unit', width: 800, depth: 350, height: 700, elevation: 1500 },
]

const TURNS = [0, 0, 0, 90, 180, 270, 30, 15, 45]
/** Gaps to a wall or a neighbour around the 10 mm a side counts as against something. */
const GAPS = [0, 0, 1, 5, 9, 10, 11, 12, 20, 300]
/** Changes to a side of the product, around the item's own size and the 20 mm snug margin. */
export const SIDE_CHANGES = [-200, -20, -11, -10, -1, 0, 1, 10, 11, 20, 200]

/** Half the width and depth of the box an item covers on the plan when turned. */
function halfExtents(piece: Piece, rotation: number) {
  const angle = (rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  return {
    x: (piece.width * cos + piece.depth * sin) / 2,
    y: (piece.width * sin + piece.depth * cos) / 2,
  }
}

function openingOn(
  plan: PlanDocument,
  room: Room,
  side: number,
  type: Opening['type'],
  at: number,
): Opening | null {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[side].id,
  }
  const line = openingHostLine(plan, host)
  if (!line) return null
  const width = type === 'window' ? 1200 : 800
  const free = line.length - width
  if (free <= 0) return null
  return createOpening(type, host, at * free, line)
}

export interface RandomCase {
  plan: PlanDocument
  itemId: string
  size: ProductSize
}

/** A small random plan, one of its items and a product size around that item's own. */
export function randomCase(seed: number): RandomCase {
  const next = sequence(seed)
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(next() * list.length)]
  const width = 2000 + Math.round(next() * 3000)
  const depth = 2000 + Math.round(next() * 2500)
  const room = createRectRoom({ x: 0, y: 0, width, depth })
  if (next() < 0.15) {
    room.kind = 'balcony'
    room.points[Math.floor(next() * 4)].boundary = pick(['railing', 'none'])
  }
  const rooms = [room]
  if (next() < 0.4)
    rooms.push(
      createRectRoom({ x: width + 150, y: 0, width: 3000, depth: 3000 }),
    )
  const base: PlanDocument = { ...createEmptyPlan(), rooms }

  const openings: Opening[] = []
  const types: Opening['type'][] = ['door', 'window', 'passage']
  for (let index = 0, count = Math.floor(next() * 4); index < count; index++) {
    const opening = openingOn(
      base,
      pick(rooms),
      Math.floor(next() * 4),
      pick(types),
      next(),
    )
    if (opening) openings.push(opening)
  }
  const walls =
    next() < 0.25
      ? [
          createWall({
            a: { x: Math.round(300 + next() * (width - 600)), y: 0 },
            b: {
              x: Math.round(300 + next() * (width - 600)),
              y: Math.round(500 + next() * (depth - 500)),
            },
          }),
        ]
      : []
  const structures =
    next() < 0.25
      ? [
          createStructure({
            x: Math.round(next() * width),
            y: Math.round(next() * depth),
            width: 300,
            depth: 300,
            shape: next() < 0.5 ? { kind: 'ellipse' } : { kind: 'rect' },
          }),
        ]
      : []

  const items: Item[] = []
  for (
    let index = 0, count = 1 + Math.floor(next() * 6);
    index < count;
    index++
  ) {
    const piece = pick(PIECES)
    const rotation = pick(TURNS)
    const half = halfExtents(piece, rotation)
    const where = next()
    const previous = items.at(-1)
    let x = half.x + next() * Math.max(0, width - 2 * half.x)
    let y = half.y + next() * Math.max(0, depth - 2 * half.y)
    if (where < 0.3) y = half.y + pick(GAPS)
    else if (where < 0.45) x = half.x + pick(GAPS)
    else if (where < 0.55) x = width - half.x - pick(GAPS)
    else if (where < 0.65) y = depth - half.y - pick(GAPS)
    else if (where < 0.85 && previous) {
      // Beside the previous piece, along the top wall.
      const other = halfExtents(previous, previous.rotation)
      x = previous.x + other.x + half.x + pick(GAPS)
      y = half.y + pick(GAPS)
    }
    const item = createItem({
      ...piece,
      name: piece.kind,
      x,
      y,
      rotation,
      color: '#cccccc',
    })
    items.push(next() < 0.05 ? { ...item, ignoreOverlap: true } : item)
  }
  const table = items.find((item) => item.clearanceUnder !== undefined)
  if (table && next() < 0.3)
    items.push({
      ...createItem({
        kind: 'table_lamp',
        name: 'Lamp',
        x: table.x,
        y: table.y,
        width: 300,
        depth: 300,
        height: 500,
        elevation: table.elevation + table.height,
        color: '#ffffff',
      }),
      standsOn: table.id,
    })

  const item = pick(items)
  const sideOf = (own: number) =>
    next() < 0.08 ? null : Math.max(1, own + pick(SIDE_CHANGES))
  return {
    plan: { ...base, openings, walls, structures, items },
    itemId: item.id,
    size: {
      width: sideOf(item.width),
      depth: sideOf(item.depth),
      height: sideOf(item.height),
    },
  }
}
