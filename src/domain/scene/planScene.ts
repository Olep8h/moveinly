// The plan as solid shapes: what a 3D view, an export or a render has to draw.
// Everything is in plan millimetres and knows nothing about the library that draws it.
import { wallPolygon } from '../geometry/freeWall'
import { convexPolygonsOverlap, footprintParts } from '../geometry/items'
import { boundingBox } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import { dot, sub } from '../geometry/vec'
import { isOutdoorKind } from '../plan/areas'
import { openingHostLine, pointOnHost, sameHost } from '../plan/openings'
import { itemSolids } from './itemModels'
import { itemLook } from './productLook'
import type { Point } from '../geometry/vec'
import type { ItemSolid } from './itemModels'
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
  /** The underside of the ceiling of every indoor room, at its height: shown only while walking. */
  ceilings: Array<{ footprint: Point[]; height: number }>
  /** Walls of rooms and free walls, already cut around doors and windows. */
  walls: Prism[]
  railings: Prism[]
  columns: Prism[]
  /** Window panes. */
  glass: Prism[]
  /**
   * Furniture: the solids each item is made of (see `itemSolids`), each in its colour and finish:
   * the item's own, or its catalogue product's (`itemLook`).
   */
  items: ItemSolid[]
  /** The box around everything, and how high the tallest thing reaches. Null for an empty plan. */
  bounds: {
    minX: number
    minY: number
    maxX: number
    maxY: number
    height: number
  } | null
}

/** One wall or railing as it stands on the plan: the line openings are measured along, its outline and its height. */
interface WallBand {
  host: OpeningHost
  line: HostLine
  /** The outline as drawn, corners included: a convex polygon. */
  outline: Point[]
  /** How far the outline reaches along the line: past its ends where the corners are mitred. */
  alongFrom: number
  alongTo: number
  height: number
  isRailing: boolean
}

/** A piece taken out of a wall: from `a` to `b` along it, between two heights. */
interface Cut {
  a: number
  b: number
  from: number
  to: number
}

/** Pieces thinner than this (millimetres) are slivers left by rounding, not walls. */
const MIN_PIECE = 0.5

function alongOf(line: HostLine, point: Point): number {
  return dot(sub(point, line.start), line.direction)
}

function bandOf(
  host: OpeningHost,
  line: HostLine,
  outline: Point[],
  height: number,
  isRailing: boolean,
): WallBand {
  const along = outline.map((point) => alongOf(line, point))
  return {
    host,
    line,
    outline,
    alongFrom: Math.min(...along),
    alongTo: Math.max(...along),
    height,
    isRailing,
  }
}

/**
 * The part of a convex outline that lies between two places along a line.
 * Cutting the real outline, rather than building a rectangle, keeps mitred and bevelled corners
 * exact and can never produce a shape that folds over itself.
 */
function sliceAlong(
  outline: ReadonlyArray<Point>,
  line: HostLine,
  from: number,
  to: number,
): Point[] {
  /** Keeps what is on the wanted side of the place `at` along the line. */
  const clip = (
    points: ReadonlyArray<Point>,
    at: number,
    keepAbove: boolean,
  ) => {
    const result: Point[] = []
    points.forEach((current, index) => {
      const next = points[(index + 1) % points.length]
      const a = alongOf(line, current) - at
      const b = alongOf(line, next) - at
      const isInside = keepAbove ? a >= 0 : a <= 0
      const isNextInside = keepAbove ? b >= 0 : b <= 0
      if (isInside) result.push(current)
      if (isInside !== isNextInside) {
        const share = a / (a - b)
        result.push({
          x: current.x + (next.x - current.x) * share,
          y: current.y + (next.y - current.y) * share,
        })
      }
    })
    return result
  }
  return clip(clip(outline, from, true), to, false)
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
      const along = footprint.map((point) => alongOf(band.line, point))
      a = Math.max(band.alongFrom, Math.min(...along))
      b = Math.min(band.alongTo, Math.max(...along))
    } else continue
    if (b - a < MIN_PIECE) continue
    cuts.push({
      a,
      b,
      // Never past the top of the wall: nothing is built higher than it.
      from: Math.min(band.height, opening.sillHeight),
      to: Math.min(band.height, opening.sillHeight + opening.height),
    })
  }
  return cuts.sort((first, second) => first.a - second.a)
}

/** The solid pieces of a wall once its openings are cut out. */
function wallPrisms(band: WallBand, cuts: ReadonlyArray<Cut>): Prism[] {
  const { line, outline, height } = band
  const prisms: Prism[] = []
  const add = (u: number, v: number, from: number, to: number) => {
    if (v - u < MIN_PIECE || to - from < MIN_PIECE) return
    const footprint = sliceAlong(outline, line, u, v)
    if (footprint.length >= 3) prisms.push({ footprint, from, to })
  }

  let cursor = band.alongFrom
  for (const cut of cuts) {
    // Openings do not overlap; if two ever do, the second starts where the first ended.
    const a = Math.max(cursor, cut.a)
    add(cursor, a, 0, height)
    if (cut.b <= a) continue
    add(a, cut.b, 0, cut.from)
    add(a, cut.b, cut.to, height)
    cursor = cut.b
  }
  add(cursor, band.alongTo, 0, height)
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
  for (const room of plan.rooms) {
    const height = room.ceilingHeight ?? plan.ceilingHeight
    for (const wall of roomWalls(room, plan.wallThickness)) {
      if (wall.thickness === 0) continue
      const host: OpeningHost = {
        kind: 'roomEdge',
        roomId: room.id,
        pointId: wall.pointId,
      }
      const line = openingHostLine(plan, host)
      if (!line) continue
      const isRailing = wall.boundary === 'railing'
      bands.push(
        bandOf(
          host,
          line,
          wall.polygon,
          isRailing ? RAILING_HEIGHT : height,
          isRailing,
        ),
      )
    }
  }
  for (const wall of plan.walls) {
    const host: OpeningHost = { kind: 'wall', wallId: wall.id }
    const line = openingHostLine(plan, host)
    const outline = wallPolygon(wall)
    if (!line || outline.length === 0) continue
    bands.push(
      bandOf(host, line, outline, wall.height ?? plan.ceilingHeight, false),
    )
  }

  // A railing is cut like a wall: a door of the room behind it must not open onto a fence.
  const built = bands.map((band) => ({
    band,
    prisms: wallPrisms(band, cutsFor(band, openings)),
  }))
  const walls = built.flatMap(({ band, prisms }) =>
    band.isRailing ? [] : prisms,
  )
  const railings = built.flatMap(({ band, prisms }) =>
    band.isRailing ? prisms : [],
  )

  const glass = openings.flatMap(({ opening, line }): Prism[] => {
    if (opening.type !== 'window') return []
    // The pane ends where its wall does.
    const top = bands.find((band) => sameHost(band.host, opening.host))?.height
    const from = opening.sillHeight
    const to = Math.min(top ?? Infinity, opening.sillHeight + opening.height)
    if (to - from < MIN_PIECE) return []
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
        from,
        to,
      },
    ]
  })

  const floors = plan.rooms.map((room) => ({
    footprint: room.points.map(({ x, y }) => ({ x, y })),
    isOutdoor: isOutdoorKind(room.kind),
  }))
  const ceilings = plan.rooms
    .filter((room) => !isOutdoorKind(room.kind))
    .map((room) => ({
      footprint: room.points.map(({ x, y }) => ({ x, y })),
      height: room.ceilingHeight ?? plan.ceilingHeight,
    }))
  const columns = plan.structures.flatMap((structure) =>
    footprintParts(structure).map((footprint) => ({
      footprint,
      from: 0,
      to: structure.height ?? plan.ceilingHeight,
    })),
  )
  const products = new Map(
    plan.products.map((product) => [product.id, product]),
  )
  const items = plan.items.flatMap((item) =>
    itemSolids(
      item,
      itemLook(
        item,
        item.productId === undefined ? undefined : products.get(item.productId),
      ),
    ),
  )

  const solids = [...walls, ...railings, ...columns, ...glass, ...items]
  const box = boundingBox([
    ...floors.flatMap((floor) => floor.footprint),
    ...solids.flatMap((solid) => solid.footprint),
  ])
  return {
    floors,
    ceilings,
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
