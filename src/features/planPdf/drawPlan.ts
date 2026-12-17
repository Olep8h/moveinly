// The flat itself on paper: walls, what is cut into them, columns and furniture. Without sizes
// and names: each kind of sheet writes its own.
import {
  footprintOutline,
  openingHostLine,
  openingSymbol,
  roomWalls,
  wallPolygon,
} from '#/domain'
import { itemsInDrawOrder } from '#/features/editor/canvas/roomView'
import { INK } from './sheet'
import type { Item, Opening, PlanDocument, Point } from '#/domain'
import type { Projection } from './projection'
import type { SheetShape } from './sheet'

const THIN = 0.15
const LEAF = 0.3

function drawOpening(
  plan: PlanDocument,
  opening: Opening,
  paper: (points: ReadonlyArray<Point>) => Point[],
): SheetShape[] {
  const line = openingHostLine(plan, opening.host)
  if (!line) return []
  const symbol = openingSymbol(line, opening)
  const stroke = (
    points: ReadonlyArray<Point> | undefined,
    width: number,
    color: string = INK.wall,
  ): SheetShape[] =>
    points
      ? [{ kind: 'line', points: paper(points), stroke: color, width }]
      : []
  return [
    {
      kind: 'polygon',
      points: paper(symbol.polygon),
      fill: INK.paper,
      stroke: INK.wall,
      width: THIN,
    },
    ...stroke(symbol.glass, THIN),
    ...stroke(symbol.secondGlass, THIN),
    ...stroke(symbol.track, THIN, INK.line),
    ...stroke(symbol.leaf, LEAF),
    ...stroke(symbol.arc, THIN, INK.line),
    ...(symbol.pocket
      ? stroke([...symbol.pocket, symbol.pocket[0]], THIN)
      : []),
  ]
}

/** The doors, windows and passages given, cut into the walls of the whole plan. */
export function drawOpenings(
  plan: PlanDocument,
  openings: ReadonlyArray<Opening>,
  projection: Projection,
): SheetShape[] {
  const paper = (points: ReadonlyArray<Point>) => points.map(projection.toPaper)
  return openings.flatMap((opening) => drawOpening(plan, opening, paper))
}

/** Furniture as outlines, the lowest first, as the editor draws it. */
export function drawItems(
  items: ReadonlyArray<Item>,
  projection: Projection,
): SheetShape[] {
  return itemsInDrawOrder(items).map((item) => ({
    kind: 'polygon',
    points: footprintOutline(item).map(projection.toPaper),
    fill: INK.item,
    stroke: INK.itemEdge,
    width: 0.18,
  }))
}

/** The outlines of what is drawn as solid wall. */
export const solidOutlines = (shapes: ReadonlyArray<SheetShape>): Point[][] =>
  shapes.flatMap((shape) =>
    shape.kind === 'polygon' && shape.fill === INK.wall ? [shape.points] : [],
  )

/** Walls, railings and columns. */
export function drawBuilding(
  plan: Pick<PlanDocument, 'rooms' | 'walls' | 'structures' | 'wallThickness'>,
  projection: Projection,
): SheetShape[] {
  const paper = (points: ReadonlyArray<Point>) => points.map(projection.toPaper)
  const solid = (points: ReadonlyArray<Point>): SheetShape => ({
    kind: 'polygon',
    points: paper(points),
    fill: INK.wall,
    // The line closes the hairline gaps between two walls that meet.
    stroke: INK.wall,
    width: 0.12,
  })
  return [
    ...plan.rooms.flatMap((room) =>
      roomWalls(room, plan.wallThickness).flatMap((wall): SheetShape[] => {
        // An open side has no wall: a thin line shows where the floor ends.
        if (wall.boundary === 'none')
          return [
            {
              kind: 'line',
              points: paper(wall.polygon.slice(0, 2)),
              stroke: INK.line,
              width: THIN,
            },
          ]
        if (wall.boundary === 'railing')
          return [
            {
              kind: 'polygon',
              points: paper(wall.polygon),
              fill: INK.paper,
              stroke: INK.wall,
              width: THIN,
            },
          ]
        return [solid(wall.polygon)]
      }),
    ),
    ...plan.walls.map((wall) => solid(wallPolygon(wall))),
    ...plan.structures.map((column) => solid(footprintOutline(column))),
  ]
}
