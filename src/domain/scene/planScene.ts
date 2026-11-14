// The plan as solid shapes: what a 3D view, an export or a render has to draw.
// Everything is in plan millimetres and knows nothing about the library that draws it.
import { wallPolygon } from '../geometry/freeWall'
import { convexPolygonsOverlap, footprintParts } from '../geometry/items'
import { boundingBox } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import { dot, sub } from '../geometry/vec'
import { isOutdoorKind } from '../plan/areas'
import { openingHostLine, pointOnHost, sameHost } from '../plan/openings'
import type { Point } from '../geometry/vec'
import type { HostLine } from '../plan/openings'
import type { Opening, OpeningHost, PlanDocument } from '../plan/schema'

/** How high a railing of a balcony or terrace stands. */
export const RAILING_HEIGHT = 1000
/** Thickness of the pane shown in a window. */
const GLASS_THICKNESS = 20

/** A solid with a flat footprint on the plan, from one height above the floor to another. */
export interface Prism {
  /** A convex polygon in plan coordinates. */
  footprint: Point[]
  from: number
  to: number
}

export interface PlanScene {
  floors: Array<{ footprint: Point[]; isOutdoor: boolean }>
  /** Walls of rooms and free walls, already cut around doors and windows. */
  walls: Prism[]
  railings: Prism[]
  columns: Prism[]
  /** Window panes. */
  glass: Prism[]
  /** Furniture: one or more blocks per item, in the item's colour. */
  items: Array<Prism & { color: string }>
  /** The box around everything, and how high the tallest thing reaches. Null for an empty plan. */
  bounds: {
    minX: number
    minY: number
    maxX: number
    maxY: number
    height: number
  } | null
}

/** One wall as it stands on the plan: the line openings are measured along, its outline and its height. */
interface WallBand {
  host: OpeningHost
  line: HostLine
  /** [start inner, end inner, end outer, start outer]: the outline, with its corners as drawn. */
  outline: Point[]
  /** Where the two faces are, across the line. */
  inner: number
  outer: number
  height: number
}

/** A piece taken out of a wall: from `a` to `b` along it, between two heights. */
interface Cut {
  a: number
  b: number
  from: number
  to: number
}

/** The cut an opening makes, as a footprint: the whole band of its own wall, for its width. */
function openingFootprint(line: HostLine, opening: Opening): Point[] {
  const near = opening.offset
  const far = opening.offset + opening.width
  return [
    pointOnHost(line, near, line.bandFrom),
    pointOnHost(line, far, line.bandFrom),
    pointOnHost(line, far, line.bandTo),
    pointOnHost(line, near, line.bandTo),
  ]
}

/** What the openings of the plan take out of one wall. An opening cuts every wall its cut passes through. */
function cutsFor(
  band: WallBand,
  openings: ReadonlyArray<{ opening: Opening; footprint: Point[] }>,
): Cut[] {
  const cuts: Cut[] = []
  for (const { opening, footprint } of openings) {
    let a: number
    let b: number
    if (sameHost(opening.host, band.host)) {
      a = opening.offset
      b = opening.offset + opening.width
    } else if (convexPolygonsOverlap(footprint, band.outline)) {
      // Another room's opening in the band the two rooms share.
      const along = footprint.map((point) =>
        dot(sub(point, band.line.start), band.line.direction),
      )
      a = Math.max(0, Math.min(...along))
      b = Math.min(band.line.length, Math.max(...along))
    } else continue
    if (b <= a) continue
    cuts.push({
      a,
      b,
      from: opening.sillHeight,
      to: Math.min(band.height, opening.sillHeight + opening.height),
    })
  }
  return cuts.sort((first, second) => first.a - second.a)
}

/** The solid pieces of a wall once its openings are cut out. */
function wallPrisms(band: WallBand, cuts: ReadonlyArray<Cut>): Prism[] {
  const { line, outline, inner, outer, height } = band
  const [startInner, endInner, endOuter, startOuter] = outline
  /** The footprint of the wall between two places along it; at its very ends, its real corners. */
  const piece = (u: number, v: number): Point[] => [
    u <= 0 ? startInner : pointOnHost(line, u, inner),
    v >= line.length ? endInner : pointOnHost(line, v, inner),
    v >= line.length ? endOuter : pointOnHost(line, v, outer),
    u <= 0 ? startOuter : pointOnHost(line, u, outer),
  ]

  const prisms: Prism[] = []
  let cursor = 0
  for (const cut of cuts) {
    // Openings do not overlap; if two ever do, the second starts where the first ended.
    const a = Math.max(cursor, cut.a)
    if (a > cursor)
      prisms.push({ footprint: piece(cursor, a), from: 0, to: height })
    if (cut.b <= a) continue
    const footprint = piece(a, cut.b)
    if (cut.from > 0) prisms.push({ footprint, from: 0, to: cut.from })
    if (cut.to < height) prisms.push({ footprint, from: cut.to, to: height })
    cursor = cut.b
  }
  if (cursor < line.length)
    prisms.push({ footprint: piece(cursor, line.length), from: 0, to: height })
  return prisms
}

/**
 * Turns a plan into solids. Walls are as high as their room (or their own height, for a free wall)
 * and come in pieces around doors and windows; railings are low; open sides have nothing.
 */
export function planScene(plan: PlanDocument): PlanScene {
  const openings = plan.openings.flatMap((opening) => {
    const line = openingHostLine(plan, opening.host)
    return line
      ? [{ opening, line, footprint: openingFootprint(line, opening) }]
      : []
  })

  const bands: WallBand[] = []
  const railings: Prism[] = []
  for (const room of plan.rooms) {
    const height = room.ceilingHeight ?? plan.ceilingHeight
    for (const wall of roomWalls(room, plan.wallThickness)) {
      if (wall.thickness === 0) continue
      if (wall.boundary === 'railing') {
        railings.push({ footprint: wall.polygon, from: 0, to: RAILING_HEIGHT })
        continue
      }
      const host: OpeningHost = {
        kind: 'roomEdge',
        roomId: room.id,
        pointId: wall.pointId,
      }
      const line = openingHostLine(plan, host)
      if (!line) continue
      bands.push({
        host,
        line,
        outline: wall.polygon,
        // The room's own edge is one face; the wall is on the other side of it.
        inner: 0,
        outer: line.bandFrom === 0 ? line.bandTo : line.bandFrom,
        height,
      })
    }
  }
  for (const wall of plan.walls) {
    const host: OpeningHost = { kind: 'wall', wallId: wall.id }
    const line = openingHostLine(plan, host)
    const outline = wallPolygon(wall)
    if (!line || outline.length === 0) continue
    bands.push({
      host,
      line,
      // `wallPolygon` starts on the left of the wall's direction, which is `bandTo`.
      outline,
      inner: line.bandTo,
      outer: line.bandFrom,
      height: wall.height ?? plan.ceilingHeight,
    })
  }

  const walls = bands.flatMap((band) =>
    wallPrisms(band, cutsFor(band, openings)),
  )
  const glass = openings.flatMap(({ opening, line }): Prism[] => {
    if (opening.type !== 'window') return []
    const middle = (line.bandFrom + line.bandTo) / 2
    const near = opening.offset
    const far = opening.offset + opening.width
    return [
      {
        footprint: [
          pointOnHost(line, near, middle - GLASS_THICKNESS / 2),
          pointOnHost(line, far, middle - GLASS_THICKNESS / 2),
          pointOnHost(line, far, middle + GLASS_THICKNESS / 2),
          pointOnHost(line, near, middle + GLASS_THICKNESS / 2),
        ],
        from: opening.sillHeight,
        to: opening.sillHeight + opening.height,
      },
    ]
  })

  const floors = plan.rooms.map((room) => ({
    footprint: room.points.map(({ x, y }) => ({ x, y })),
    isOutdoor: isOutdoorKind(room.kind),
  }))
  const columns = plan.structures.flatMap((structure) =>
    footprintParts(structure).map((footprint) => ({
      footprint,
      from: 0,
      to: structure.height ?? plan.ceilingHeight,
    })),
  )
  const items = plan.items.flatMap((item) =>
    footprintParts(item).map((footprint) => ({
      footprint,
      from: item.elevation,
      to: item.elevation + item.height,
      color: item.color,
    })),
  )

  const solids = [...walls, ...railings, ...columns, ...glass, ...items]
  const box = boundingBox([
    ...floors.flatMap((floor) => floor.footprint),
    ...solids.flatMap((solid) => solid.footprint),
  ])
  return {
    floors,
    walls,
    railings,
    columns,
    glass,
    items,
    bounds: box && {
      ...box,
      height: Math.max(0, ...solids.map((solid) => solid.to)),
    },
  }
}
