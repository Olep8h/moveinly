// A large plan for tests and measurements: six rooms of a flat (3 x 2, walls 150 thick),
// 20 doors and windows, two partitions, two columns and 50 items of every shape, some turned,
// one hung on a wall, one standing on a table. Positions come from a seeded random sequence,
// so every call gives the same flat (with new ids).
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createStructure,
  createWall,
} from './factory'
import { createOpening, openingHostLine } from './openings'
import type { Item, ItemShape, Opening, PlanDocument, Room } from './schema'

const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3500
const WALL = 150

/** A small seeded generator of numbers in [0, 1) (mulberry32). */
export function sequence(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Piece {
  kind: string
  width: number
  depth: number
  height: number
  shape?: ItemShape
  elevation?: number
  clearanceUnder?: number
}

const PIECES: readonly Piece[] = [
  { kind: 'sofa', width: 2000, depth: 900, height: 800 },
  { kind: 'armchair', width: 800, depth: 800, height: 800 },
  { kind: 'wardrobe', width: 1200, depth: 600, height: 2100 },
  { kind: 'bed', width: 1600, depth: 2000, height: 500 },
  {
    kind: 'table',
    width: 1400,
    depth: 800,
    height: 750,
    clearanceUnder: 700,
  },
  { kind: 'chair', width: 450, depth: 500, height: 900 },
  { kind: 'bookcase', width: 800, depth: 300, height: 2000 },
  { kind: 'sideboard', width: 1600, depth: 450, height: 800 },
  { kind: 'coffee_table', width: 900, depth: 600, height: 450 },
  { kind: 'rug', width: 2000, depth: 1400, height: 10 },
  {
    kind: 'sofa_corner',
    width: 2400,
    depth: 1600,
    height: 800,
    shape: { kind: 'l', cutWidth: 1400, cutDepth: 800, cutSide: 'right' },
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
  },
  {
    kind: 'wall_unit',
    width: 800,
    depth: 350,
    height: 700,
    elevation: 1500,
  },
]

const TURNS = [0, 0, 0, 90, 180, 270, 30, 15]

/** The rooms, row by row: one wall thickness apart. */
function roomsOf(): Room[] {
  const rooms: Room[] = []
  for (let row = 0; row < 2; row++)
    for (let column = 0; column < 3; column++)
      rooms.push(
        createRectRoom({
          x: column * (ROOM_WIDTH + WALL),
          y: row * (ROOM_DEPTH + WALL),
          width: ROOM_WIDTH,
          depth: ROOM_DEPTH,
          name: `Room ${row * 3 + column + 1}`,
        }),
      )
  return rooms
}

/** An opening on a side of a room (0 top, 1 right, 2 bottom, 3 left), `offset` from its start. */
function openingOn(
  plan: PlanDocument,
  room: Room,
  side: number,
  type: Opening['type'],
  offset: number,
): Opening {
  const host = {
    kind: 'roomEdge' as const,
    roomId: room.id,
    pointId: room.points[side].id,
  }
  const line = openingHostLine(plan, host)
  if (!line) throw new Error('no host line')
  return createOpening(type, host, offset, line)
}

/** Six rooms, 20 openings, 2 partitions, 2 columns and 50 items; the same for the same seed. */
export function largeApartment(seed = 1): PlanDocument {
  const next = sequence(seed)
  const rooms = roomsOf()
  const base: PlanDocument = { ...createEmptyPlan(), rooms }
  const [a, b, c, d, e, f] = rooms
  const openings: Opening[] = [
    // Doors between neighbours (on one room's side of the shared wall).
    openingOn(base, a, 1, 'door', 1200),
    openingOn(base, b, 1, 'door', 2000),
    openingOn(base, d, 1, 'door', 600),
    openingOn(base, e, 1, 'door', 1500),
    openingOn(base, a, 2, 'door', 1000),
    openingOn(base, b, 2, 'passage', 2500),
    openingOn(base, c, 2, 'door', 400),
    // Windows in the outer walls.
    openingOn(base, a, 0, 'window', 800),
    openingOn(base, a, 0, 'window', 2400),
    openingOn(base, b, 0, 'window', 1400),
    openingOn(base, c, 0, 'window', 600),
    openingOn(base, c, 1, 'window', 1100),
    openingOn(base, f, 1, 'window', 900),
    openingOn(base, f, 2, 'window', 1300),
    openingOn(base, e, 2, 'window', 500),
    openingOn(base, e, 2, 'window', 2300),
    openingOn(base, d, 2, 'window', 1400),
    openingOn(base, d, 3, 'window', 1000),
    openingOn(base, a, 3, 'window', 1800),
    openingOn(base, c, 0, 'window', 2400),
  ]
  const walls = [
    createWall({
      a: { x: 2 * (ROOM_WIDTH + WALL) + 2500, y: 0 },
      b: { x: 2 * (ROOM_WIDTH + WALL) + 2500, y: 1800 },
    }),
    createWall({
      a: { x: 0, y: ROOM_DEPTH + WALL + 2200 },
      b: { x: 1500, y: ROOM_DEPTH + WALL + 2200 },
    }),
  ]
  const structures = [
    createStructure({
      x: ROOM_WIDTH + WALL + 3700,
      y: ROOM_DEPTH - 300,
      width: 400,
      depth: 400,
    }),
    createStructure({
      x: 2 * (ROOM_WIDTH + WALL) + 300,
      y: ROOM_DEPTH + WALL + 300,
      width: 400,
      depth: 400,
      shape: { kind: 'ellipse' },
    }),
  ]
  const items: Item[] = []
  for (let index = 0; index < 49; index++) {
    const room = rooms[index % rooms.length]
    // The first is a table, for the lamp.
    const piece =
      index === 0 ? PIECES[4] : PIECES[Math.floor(next() * PIECES.length)]
    const rotation = TURNS[Math.floor(next() * TURNS.length)]
    const { x, y } = room.points[0]
    // Mostly against a wall (top or left), sometimes in the room's middle.
    const where = next()
    const centre =
      where < 0.4
        ? { x: x + 300 + next() * (ROOM_WIDTH - 600), y: y + piece.depth / 2 }
        : where < 0.6
          ? { x: x + piece.depth / 2, y: y + 300 + next() * (ROOM_DEPTH - 600) }
          : {
              x: x + 600 + next() * (ROOM_WIDTH - 1200),
              y: y + 600 + next() * (ROOM_DEPTH - 1200),
            }
    items.push(
      createItem({
        ...piece,
        name: `${piece.kind} ${index + 1}`,
        ...centre,
        rotation: where < 0.6 ? (where < 0.4 ? 0 : 90) : rotation,
        color: '#cccccc',
      }),
    )
  }
  // A lamp on the table.
  const table = items[0]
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
  return { ...base, openings, walls, structures, items }
}
