// Squaring a draft's rooms: walls within a few degrees of the sheet's main directions run exactly
// along them, slanted walls stay slanted, and the rooms stay where they were drawn.
// A room is held as a ring of lines while it is changed: each wall is a direction (one of the
// plan's `classes`) and a position across it, so a wall can be moved without bending the room,
// and the corners are worked out again at the end (`contourOf`).
import { isSimplePolygon, signedArea } from '../geometry/polygon'
import { cross, distance, dot, normalize, sub } from '../geometry/vec'
import type { Point } from '../geometry/vec'

/** A wall this close (degrees) to a main direction is turned onto it. */
const SQUARE_DEGREES = 5
/** Slanted walls this close (degrees) to each other run the same way. */
const SLANT_DEGREES = 2
/** A main direction this close (degrees) to the sheet's edges is taken as the sheet's own. */
const SHEET_DEGREES = 0.5
/** A piece of wall shorter than this (millimetres) is noise in the drawing. */
const MIN_WALL = 50
/** No side of a room may get shorter than this (millimetres), as in the editor. */
const MIN_SIDE = 10

/** One wall of a room: it runs along `sign` × the class's direction, `t` across it. */
export interface LineEdge {
  cls: number
  sign: 1 | -1
  /** Where the line lies: `cross(direction, p)` for any point p on it. */
  t: number
  /** How long the wall was drawn; it weighs the wall when two are taken as one. */
  length: number
}

/** Drops repeated points, a closing repeat, and points within `straight` of the line through their neighbours. */
export function tidyContour(
  points: readonly Point[],
  straight: number,
): Point[] {
  const out: Point[] = []
  for (const p of points) {
    const last = out.at(-1)
    if (!last || last.x !== p.x || last.y !== p.y) out.push(p)
  }
  while (
    out.length > 1 &&
    out[0].x === out[out.length - 1].x &&
    out[0].y === out[out.length - 1].y
  )
    out.pop()
  let changed = true
  while (changed && out.length > 3) {
    changed = false
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length]
      const p = out[i]
      const b = out[(i + 1) % out.length]
      const length = distance(a, b)
      const off =
        length === 0 ? 0 : Math.abs(cross(sub(b, a), sub(p, a))) / length
      const between = dot(sub(p, a), sub(b, p)) >= 0
      if (off <= straight && between) {
        out.splice(i, 1)
        changed = true
        break
      }
    }
  }
  return out
}

const degrees = (radians: number) => (radians * 180) / Math.PI
const radians = (deg: number) => (deg * Math.PI) / 180
/** A unit direction; exact along the axes, so a plan drawn straight keeps whole millimetres. */
const direction = (angle: number): Point => {
  const exact = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v + 0)
  return { x: exact(Math.cos(angle)), y: exact(Math.sin(angle)) }
}

/** Angle of a direction from `base`, folded into [0, period). */
function folded(angle: number, base: number, period: number): number {
  const r = (degrees(angle - base) % period) + period
  return r % period
}

interface DrawnEdge {
  angle: number
  length: number
}

function drawnEdges(contour: readonly Point[]): DrawnEdge[] {
  return contour.map((p, i) => {
    const q = contour[(i + 1) % contour.length]
    return {
      angle: Math.atan2(q.y - p.y, q.x - p.x),
      length: distance(p, q),
    }
  })
}

/** The sheet's main direction: the length-weighted mean of the walls' directions modulo 90°. */
function mainAngle(edges: readonly DrawnEdge[]): number {
  const meanOf = (chosen: readonly DrawnEdge[], period: number) => {
    let c = 0
    let s = 0
    const k = 360 / period
    for (const e of chosen) {
      c += e.length * Math.cos(k * e.angle)
      s += e.length * Math.sin(k * e.angle)
    }
    return c === 0 && s === 0 ? 0 : Math.atan2(s, c) / k
  }
  const first = meanOf(edges, 90)
  // Again with only the walls near it, so slanted walls do not pull it aside.
  const near = edges.filter((e) => {
    const r = folded(e.angle, first, 90)
    return Math.min(r, 90 - r) <= 10
  })
  const angle = meanOf(near.length > 0 ? near : edges, 90)
  return Math.abs(degrees(angle)) <= SHEET_DEGREES ? 0 : angle
}

/** Which class a drawn wall belongs to, given the classes found so far. */
function classify(angle: number, main: number): 0 | 1 | null {
  const r = folded(angle, main, 180)
  if (r <= SQUARE_DEGREES || r >= 180 - SQUARE_DEGREES) return 0
  if (Math.abs(r - 90) <= SQUARE_DEGREES) return 1
  return null
}

/** Groups the slanted walls whose directions differ by at most SLANT_DEGREES; a direction per group. */
function slantedClasses(edges: readonly DrawnEdge[], main: number): number[] {
  const slanted = edges
    .filter((e) => e.length > 0 && classify(e.angle, main) === null)
    .map((e) => ({ r: folded(e.angle, 0, 180), length: e.length }))
    .sort((a, b) => a.r - b.r)
  const groups: Array<typeof slanted> = []
  for (const e of slanted) {
    const group = groups.at(-1)
    const last = group?.at(-1)
    if (group && last && e.r - last.r <= SLANT_DEGREES) group.push(e)
    else groups.push([e])
  }
  return groups.map((group) => {
    let c = 0
    let s = 0
    for (const e of group) {
      c += e.length * Math.cos(radians(2 * e.r))
      s += e.length * Math.sin(radians(2 * e.r))
    }
    return Math.atan2(s, c) / 2
  })
}

function nearestSlanted(angle: number, slants: readonly number[]): number {
  let best = 0
  let bestOff = Infinity
  slants.forEach((slant, index) => {
    const r = folded(angle, slant, 180)
    const off = Math.min(r, 180 - r)
    if (off < bestOff) {
      bestOff = off
      best = index
    }
  })
  return best
}

/** The ring of lines of one contour, or null when fewer than three walls are left. */
function linesOf(
  contour: readonly Point[],
  classes: readonly Point[],
  main: number,
  slants: readonly number[],
): LineEdge[] | null {
  const ring: LineEdge[] = []
  contour.forEach((p, i) => {
    const q = contour[(i + 1) % contour.length]
    const length = distance(p, q)
    if (length === 0) return
    const angle = Math.atan2(q.y - p.y, q.x - p.x)
    const cls = classify(angle, main) ?? 2 + nearestSlanted(angle, slants)
    const along = classes[cls]
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
    ring.push({
      cls,
      sign: dot(normalize(sub(q, p)), along) >= 0 ? 1 : -1,
      t: cross(along, mid),
      length,
    })
  })
  return simplify(ring)
}

/** Drops walls too short to be walls and takes neighbours along one line as one wall. */
function simplify(input: LineEdge[]): LineEdge[] | null {
  const ring = input.filter((edge) => edge.length >= MIN_WALL)
  let changed = true
  while (changed && ring.length >= 3) {
    changed = false
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]
      const j = (i + 1) % ring.length
      const b = ring[j]
      if (a.cls !== b.cls) continue
      // The wall turns straight back on itself: not a room we can square.
      if (a.sign !== b.sign) return null
      const length = a.length + b.length
      ring[i] = { ...a, t: (a.t * a.length + b.t * b.length) / length, length }
      ring.splice(j, 1)
      changed = true
      break
    }
  }
  return ring.length >= 3 ? ring : null
}

/**
 * Squares every contour against the same main directions. `classes` are the directions: the
 * sheet's two main ones first, then one per group of slanted walls. A room comes back null when
 * it cannot be squared (too few walls, or a wall that turns back on itself).
 */
export function squareContours(contours: ReadonlyArray<readonly Point[]>): {
  classes: Point[]
  rooms: Array<LineEdge[] | null>
} {
  const oriented = contours.map((contour) =>
    signedArea(contour) < 0 ? [...contour].reverse() : [...contour],
  )
  const edges = oriented.flatMap(drawnEdges)
  const main = mainAngle(edges)
  const slants = slantedClasses(edges, main)
  const classes = [
    direction(main),
    direction(main + Math.PI / 2),
    ...slants.map(direction),
  ]
  return {
    classes,
    rooms: oriented.map((contour) => linesOf(contour, classes, main, slants)),
  }
}

/** Where two lines cross; null when they run the same way. */
function meet(
  a: LineEdge,
  b: LineEdge,
  classes: readonly Point[],
): Point | null {
  const d1 = classes[a.cls]
  const d2 = classes[b.cls]
  const det = cross(d1, d2)
  if (Math.abs(det) < 1e-9) return null
  return {
    x: (a.t * d2.x - b.t * d1.x) / det + 0,
    y: (a.t * d2.y - b.t * d1.y) / det + 0,
  }
}

/**
 * The corners of a ring of lines: corner i is where wall i starts. Null when the ring is not a
 * room: two neighbours run the same way, a wall turned round or got too short, or sides cross.
 */
export function contourOf(
  edges: readonly LineEdge[],
  classes: readonly Point[],
): Point[] | null {
  const corners: Point[] = []
  for (let i = 0; i < edges.length; i++) {
    const corner = meet(
      edges[(i + edges.length - 1) % edges.length],
      edges[i],
      classes,
    )
    if (!corner) return null
    corners.push(corner)
  }
  for (let i = 0; i < edges.length; i++) {
    const side = sub(corners[(i + 1) % corners.length], corners[i])
    const along = classes[edges[i].cls]
    if (dot(side, along) * edges[i].sign < MIN_SIDE) return null
  }
  return isSimplePolygon(corners) ? corners : null
}
