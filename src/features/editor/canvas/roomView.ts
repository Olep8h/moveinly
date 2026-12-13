// Pure helpers that turn rooms of the plan into what the canvas shows and hit-tests.
import {
  FLAT_ITEM_MAX_HEIGHT,
  boundingBox,
  convexPolygonsOverlap,
  footprintContainsPoint,
  footprintOutline,
  footprintParts,
  mmToPx,
  polygonCentroid,
  polygonContainsPoint,
  roomOuterOutline,
  roomWalls,
  signedArea,
  vec,
} from '#/domain'
import type { Item, PlanDocument, Point, Room, Viewport } from '#/domain'

/** Gap between the outer face of a wall and its dimension label, in pixels. */
export const EDGE_LABEL_OFFSET_PX = 14
/** Half the width of a typical dimension label ("400 cm" at 12 px), in pixels. */
const EDGE_LABEL_HALF_WIDTH_PX = 22

export interface Rect {
  x: number
  y: number
  width: number
  depth: number
}

/** A rectangle from two opposite corners given in any order. */
export function rectFromCorners(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    depth: Math.abs(a.y - b.y),
  }
}

/**
 * The room under a plan point (millimetres). Walls count as part of their room.
 * Where rooms overlap, the one drawn last (on top) wins.
 */
export function findRoomAt(plan: PlanDocument, point: Point): Room | null {
  for (let index = plan.rooms.length - 1; index >= 0; index--) {
    const room = plan.rooms[index]
    const outline = roomOuterOutline(room, plan.wallThickness)
    if (
      polygonContainsPoint(outline.length >= 3 ? outline : room.points, point)
    )
      return room
  }
  return null
}

export interface EdgeLabel {
  /** Id of the start point of the edge. */
  pointId: string
  lengthMm: number
  lengthPx: number
  /** Centre of the label in screen pixels. */
  x: number
  y: number
  /** The same label on the other side of the wall, inside the room. */
  inside: Point
}

/** Where to show the length of every room edge: outside the wall, at the middle of the edge. */
export function roomEdgeLabels(
  room: Room,
  wallThickness: number,
  viewport: Viewport,
): EdgeLabel[] {
  // With Y growing down, a positive shoelace area means the outside is to the left of travel.
  const outside = signedArea(room.points) > 0 ? 1 : -1
  return roomWalls(room, wallThickness).map((wall) => {
    const [start, end, outerEnd, outerStart] = wall.polygon
    const innerMiddle = vec.scale(vec.add(start, end), 0.5)
    const outerMiddle = vec.scale(vec.add(outerEnd, outerStart), 0.5)
    // Perpendicular to the edge, on the side where the wall is. The outer face is only used
    // to pick the side: its middle is shifted along the wall when the two corners differ.
    const direction = vec.normalize(vec.sub(end, start))
    const normal = { x: direction.y, y: -direction.x }
    // An open edge has no outer face to tell the side by: there, the way the room is drawn decides.
    const side =
      wall.thickness === 0
        ? outside
        : vec.dot(normal, vec.sub(outerMiddle, innerMiddle)) >= 0
          ? 1
          : -1
    const outward = vec.scale(normal, side)
    const anchor = mmToPx(
      vec.add(innerMiddle, vec.scale(outward, wall.thickness)),
      viewport,
    )
    const inner = mmToPx(innerMiddle, viewport)
    const lengthMm = vec.distance(start, end)
    // Labels are horizontal text: beside a vertical wall they need half their width as extra room.
    const gap = {
      x:
        outward.x *
        (EDGE_LABEL_OFFSET_PX + Math.abs(outward.x) * EDGE_LABEL_HALF_WIDTH_PX),
      y: outward.y * EDGE_LABEL_OFFSET_PX,
    }

    return {
      pointId: wall.pointId,
      lengthMm,
      lengthPx: lengthMm * viewport.scale,
      x: anchor.x + gap.x,
      y: anchor.y + gap.y,
      inside: { x: inner.x - gap.x, y: inner.y - gap.y },
    }
  })
}

/** Items in the order they are drawn: what stands lower first, so that a lamp shows on its table and a rug under it. */
export function itemsInDrawOrder<T extends Pick<Item, 'elevation' | 'height'>>(
  items: ReadonlyArray<T>,
): T[] {
  return [...items].sort(
    (a, b) => a.elevation - b.elevation || a.height - b.height,
  )
}

/**
 * The pieces a piece drawn after them covers whole (a pouf pushed under a sofa): on the plan they
 * cannot be seen, so they get a dashed outline over the top (owner, 2026-12-05). Each point of a
 * piece's outline, moved 1 mm in towards its middle (so a piece flush with an edge counts), must be
 * on one piece drawn later.
 */
export function hiddenItemIds<T extends Item>(
  items: ReadonlyArray<T>,
): Set<string> {
  const order = itemsInDrawOrder(items)
  const hidden = new Set<string>()
  order.forEach((item, index) => {
    const inward = footprintOutline(item).map((point) => {
      const dx = item.x - point.x
      const dy = item.y - point.y
      const length = Math.hypot(dx, dy)
      return length === 0
        ? point
        : { x: point.x + dx / length, y: point.y + dy / length }
    })
    const coveredBy = order
      .slice(index + 1)
      .some((above) =>
        inward.every((point) => footprintContainsPoint(above, point)),
      )
    if (coveredBy) hidden.add(item.id)
  })
  return hidden
}

/** A box of a given size (plan millimetres) around a point. */
function boxAround(centre: Point, size: { width: number; depth: number }) {
  const halfWidth = size.width / 2
  const halfDepth = size.depth / 2
  return [
    { x: centre.x - halfWidth, y: centre.y - halfDepth },
    { x: centre.x + halfWidth, y: centre.y - halfDepth },
    { x: centre.x + halfWidth, y: centre.y + halfDepth },
    { x: centre.x - halfWidth, y: centre.y + halfDepth },
  ]
}

/** An item as the caption search sees it: its convex pieces and the box around them. */
export interface CaptionObstacle {
  parts: Point[][]
  box: { minX: number; minY: number; maxX: number; maxY: number }
}

/** The furniture a caption should keep clear of. Rugs are left out: a caption reads fine on one. */
export function captionObstacles(
  items: ReadonlyArray<Item>,
): CaptionObstacle[] {
  return items
    .filter((item) => item.height > FLAT_ITEM_MAX_HEIGHT)
    .flatMap((item) => {
      const parts = footprintParts(item)
      const box = boundingBox(parts.flat())
      return box ? [{ parts, box }] : []
    })
}

/** True when a caption of this size at this place would lie over one of the obstacles. */
export function captionCoversObstacle(
  centre: Point,
  size: { width: number; depth: number },
  obstacles: ReadonlyArray<CaptionObstacle>,
): boolean {
  const halfWidth = size.width / 2
  const halfDepth = size.depth / 2
  const box = boxAround(centre, size)
  return obstacles.some(
    (obstacle) =>
      // The boxes first: most furniture is nowhere near.
      obstacle.box.minX < centre.x + halfWidth &&
      obstacle.box.maxX > centre.x - halfWidth &&
      obstacle.box.minY < centre.y + halfDepth &&
      obstacle.box.maxY > centre.y - halfDepth &&
      obstacle.parts.some((part) => convexPolygonsOverlap(part, box)),
  )
}

/** True when a caption of this size at this place would lie over a piece of furniture. */
export function captionCoversItem(
  centre: Point,
  size: { width: number; depth: number },
  items: ReadonlyArray<Item>,
): boolean {
  return captionCoversObstacle(centre, size, captionObstacles(items))
}

/** How finely a room is searched for a free place for its caption. */
const CAPTION_GRID = 12

/**
 * Where the name and area of a room go: its middle when that is free, otherwise the free place
 * nearest to it. Furniture is avoided (rugs are not: a caption reads fine on one). When the room
 * has no free place the caption stays in the middle, over whatever stands there.
 * `size` is the size of the caption in plan millimetres. `obstacles` may be given when they
 * have been worked out already for the whole plan.
 */
export function roomCaptionPoint(
  room: Room,
  items: ReadonlyArray<Item>,
  size: { width: number; depth: number },
  obstacles: ReadonlyArray<CaptionObstacle> = captionObstacles(items),
): Point {
  const middle = polygonCentroid(room.points)
  const box = boundingBox(room.points)
  if (!box) return middle
  // Only what stands in or near this room can be in the way.
  const furniture = obstacles.filter(
    (obstacle) =>
      obstacle.box.minX < box.maxX &&
      obstacle.box.maxX > box.minX &&
      obstacle.box.minY < box.maxY &&
      obstacle.box.maxY > box.minY,
  )
  const isInside = (centre: Point) =>
    boxAround(centre, size).every((corner) =>
      polygonContainsPoint(room.points, corner),
    )
  const isFree = (centre: Point) =>
    isInside(centre) && !captionCoversObstacle(centre, size, furniture)
  if (isFree(middle)) return middle

  const candidates: Point[] = []
  for (let column = 1; column < CAPTION_GRID; column++)
    for (let row = 1; row < CAPTION_GRID; row++)
      candidates.push({
        x: box.minX + ((box.maxX - box.minX) * column) / CAPTION_GRID,
        y: box.minY + ((box.maxY - box.minY) * row) / CAPTION_GRID,
      })
  candidates.sort((a, b) => vec.distance(a, middle) - vec.distance(b, middle))
  return (
    candidates.find(isFree) ??
    // Nothing is free: the middle, or for a room whose middle is outside it, a place inside.
    (isInside(middle) ? middle : (candidates.find(isInside) ?? middle))
  )
}
