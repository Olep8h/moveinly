// The plan as things to draw, in plan millimetres, worked out by the app's own domain code: the
// rooms' walls (`roomWalls`), doors and windows (`openingSymbol`), furniture outlines
// (`footprintOutline`). Nothing here knows about SVG or frames.
import {
  footprintOutline,
  openingHostLine,
  openingSymbol,
  polygonArea,
  roomWalls,
} from '#/domain'
import type { Item, OpeningSymbol, PlanDocument, Point } from '#/domain'

export interface RoomDrawing {
  id: string
  name: string
  isOutdoor: boolean
  /** The inner contour: the floor. */
  floor: Point[]
  /** The walls in the order a pen would draw them around the room. Railings are thinner. */
  walls: Array<{ polygon: Point[]; isRailing: boolean }>
  area: number
  /** Where its name stands. */
  label: Point
}

export interface OpeningDrawing {
  id: string
  type: 'door' | 'window' | 'passage'
  symbol: OpeningSymbol
  /** The hinge, for a door: its leaf turns around it. */
  hinge: Point | null
}

export interface ItemDrawing {
  id: string
  kind: string
  item: Item
  outline: Point[]
}

export interface PlanDrawing {
  rooms: RoomDrawing[]
  openings: OpeningDrawing[]
  items: ItemDrawing[]
  /** The box around every wall. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
}

/** The middle of a rectangle-ish contour: the mean of its corners. */
function middleOf(points: ReadonlyArray<Point>): Point {
  const sum = points.reduce(
    (total, p) => ({ x: total.x + p.x, y: total.y + p.y }),
    {
      x: 0,
      y: 0,
    },
  )
  return { x: sum.x / points.length, y: sum.y / points.length }
}

function boundsOf(points: ReadonlyArray<Point>): PlanDrawing['bounds'] {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  }
}

/**
 * Everything of a plan to draw. `labels` moves a room's name off its middle (by room id), where
 * furniture would stand under it.
 */
export function planDrawing(
  plan: PlanDocument,
  labels: Readonly<Record<string, Point>> = {},
): PlanDrawing {
  const rooms = plan.rooms.map((room): RoomDrawing => {
    const walls = roomWalls(room, plan.wallThickness)
      .filter((wall) => wall.thickness > 0)
      .map((wall) => ({
        polygon: wall.polygon,
        isRailing: wall.boundary === 'railing',
      }))
    return {
      id: room.id,
      name: room.name,
      isOutdoor: room.kind !== 'room',
      floor: room.points.map(({ x, y }) => ({ x, y })),
      walls,
      area: polygonArea(room.points),
      label: labels[room.id] ?? middleOf(room.points),
    }
  })

  const openings = plan.openings.flatMap((opening): OpeningDrawing[] => {
    const line = openingHostLine(plan, opening.host)
    if (!line) return []
    const symbol = openingSymbol(line, opening)
    return [
      {
        id: opening.id,
        type: opening.type,
        symbol,
        hinge: symbol.leaf ? symbol.leaf[0] : null,
      },
    ]
  })

  const items = plan.items.map((item) => ({
    id: item.id,
    kind: item.kind,
    item,
    outline: footprintOutline(item),
  }))

  const corners = rooms.flatMap((room) => [
    ...room.floor,
    ...room.walls.flatMap((wall) => wall.polygon),
  ])
  return { rooms, openings, items, bounds: boundsOf(corners) }
}

/**
 * A wall band `share` of the way drawn along its length: the inner and the outer face grow
 * together from the wall's start, so a room's walls are drawn like a pen going around it.
 */
export function partOfWall(
  polygon: ReadonlyArray<Point>,
  share: number,
): Point[] {
  const [innerStart, innerEnd, outerEnd, outerStart] = polygon
  const s = Math.min(1, Math.max(0, share))
  const along = (a: Point, b: Point) => ({
    x: a.x + (b.x - a.x) * s,
    y: a.y + (b.y - a.y) * s,
  })
  return [
    innerStart,
    along(innerStart, innerEnd),
    along(outerStart, outerEnd),
    outerStart,
  ]
}

/** How far along a room's whole outline its `index`-th wall is drawn, when the room is `share` drawn. */
export function wallShare(index: number, count: number, share: number): number {
  return Math.min(1, Math.max(0, share * count - index))
}
