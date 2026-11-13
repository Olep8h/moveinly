// Pure helpers that turn rooms of the plan into what the canvas shows and hit-tests.
import {
  mmToPx,
  polygonContainsPoint,
  roomOuterOutline,
  roomWalls,
  signedArea,
  vec,
} from '#/domain'
import type { PlanDocument, Point, Room, Viewport } from '#/domain'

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
    const lengthMm = vec.distance(start, end)

    return {
      pointId: wall.pointId,
      lengthMm,
      lengthPx: lengthMm * viewport.scale,
      // Labels are horizontal text: beside a vertical wall they need half their width as extra room.
      x:
        anchor.x +
        outward.x *
          (EDGE_LABEL_OFFSET_PX +
            Math.abs(outward.x) * EDGE_LABEL_HALF_WIDTH_PX),
      y: anchor.y + outward.y * EDGE_LABEL_OFFSET_PX,
    }
  })
}
