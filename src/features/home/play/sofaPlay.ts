import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CEILING_HEIGHT,
  DEFAULT_DOOR,
  DEFAULT_WALL_THICKNESS,
  collidingItemIds,
  doorBlockingItemIds,
  openingHostLine,
  openingSymbol,
} from '#/domain'
import type { Item, PlanDocument, Point } from '#/domain'

/**
 * H2: one thing to play with on the home page. The picture of step 4 is a small plan, a room of
 * 4 × 2.5 m with a door and a coffee table, where the sofa can be moved, and the page says whether
 * it fits there, with the editor's own rules (`collidingItemIds`, `doorBlockingItemIds`).
 */

/** The room's inner size, in mm. */
export const ROOM = { width: 4000, depth: 2500 } as const

/** The picture's scale: its room is 320 × 200 px at (20, 20) in a 360 × 240 view box. */
const MM_PER_PX = 12.5
const ORIGIN_PX = 20

/** Where the sofa stands at first: against the top wall, left of the picture's label. */
export const SOFA_START: Point = { x: 1600, y: 480 }
export const SOFA = { width: 2000, depth: 900, height: 850 } as const
export const TABLE = { x: 1000, y: 1700, size: 700, height: 450 } as const
/** The door, in the bottom wall: its offset from the room's bottom right corner, along the wall. */
export const DOOR_OFFSET = 300

export type SofaVerdict = 'fits' | 'overlaps' | 'blocks-door'

const ID = {
  room: 'play-room',
  corners: ['play-a', 'play-b', 'play-c', 'play-d'],
  door: 'play-door',
  sofa: 'play-sofa',
  table: 'play-table',
} as const

function item(
  id: string,
  kind: string,
  at: Point,
  size: { width: number; depth: number; height: number },
  shape: Item['shape'],
): Item {
  return {
    id,
    name: kind,
    kind,
    x: at.x,
    y: at.y,
    rotation: 0,
    ...size,
    elevation: 0,
    color: '#fbc1b8',
    shape,
  }
}

/** The plan with the sofa at `sofa`. */
export function playPlan(sofa: Point = SOFA_START): PlanDocument {
  const [a, b, c, d] = ID.corners
  const { width, depth } = ROOM
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    units: 'mm',
    ceilingHeight: DEFAULT_CEILING_HEIGHT,
    wallThickness: DEFAULT_WALL_THICKNESS,
    rooms: [
      {
        id: ID.room,
        name: '',
        kind: 'room',
        points: [
          { id: a, x: 0, y: 0 },
          { id: b, x: width, y: 0 },
          { id: c, x: width, y: depth },
          { id: d, x: 0, y: depth },
        ],
      },
    ],
    walls: [],
    structures: [],
    openings: [
      {
        id: ID.door,
        type: 'door',
        // The bottom wall runs from its right corner to its left.
        host: { kind: 'roomEdge', roomId: ID.room, pointId: c },
        offset: DOOR_OFFSET,
        ...DEFAULT_DOOR,
        hinge: 'start',
        swing: 'right',
        operation: 'swing',
      },
    ],
    items: [
      item(ID.sofa, 'sofa', sofa, SOFA, { kind: 'rect' }),
      item(
        ID.table,
        'coffee-table',
        TABLE,
        { width: TABLE.size, depth: TABLE.size, height: TABLE.height },
        { kind: 'ellipse' },
      ),
    ],
    products: [],
  }
}

/** Whether the sofa fits at `sofa`: in the way of something, in front of the door, or fine. */
export function sofaVerdict(sofa: Point): SofaVerdict {
  const plan = playPlan(sofa)
  if (collidingItemIds(plan).has(ID.sofa)) return 'overlaps'
  if (doorBlockingItemIds(plan).has(ID.sofa)) return 'blocks-door'
  return 'fits'
}

/** A point of the plan in the picture's pixels, and back (whole millimetres). */
export const toPx = (point: Point): Point => ({
  x: ORIGIN_PX + point.x / MM_PER_PX,
  y: ORIGIN_PX + point.y / MM_PER_PX,
})
export const toMm = (point: Point): Point => ({
  x: Math.round((point.x - ORIGIN_PX) * MM_PER_PX),
  y: Math.round((point.y - ORIGIN_PX) * MM_PER_PX),
})

/** The sofa moved by `deltaPx` (a drag, or an arrow key's step), its middle kept in the room. */
export function moveSofa(sofa: Point, deltaPx: Point): Point {
  const clamp = (value: number, max: number) =>
    Math.min(max, Math.max(0, Math.round(value)))
  return {
    x: clamp(sofa.x + deltaPx.x * MM_PER_PX, ROOM.width),
    y: clamp(sofa.y + deltaPx.y * MM_PER_PX, ROOM.depth),
  }
}

/** The door as the editor draws it, in the picture's pixels: the gap in the wall, the leaf, its swing. */
export function doorPicture(): {
  gap: Point[]
  leaf: [Point, Point] | null
  arc: Point[]
} {
  const plan = playPlan()
  const door = plan.openings.at(0)
  const line = door ? openingHostLine(plan, door.host) : null
  if (!door || !line) return { gap: [], leaf: null, arc: [] }
  const symbol = openingSymbol(line, door)
  return {
    gap: symbol.polygon.map(toPx),
    leaf: symbol.leaf ? [toPx(symbol.leaf[0]), toPx(symbol.leaf[1])] : null,
    arc: (symbol.arc ?? []).map(toPx),
  }
}
