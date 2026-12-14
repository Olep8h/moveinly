// The walls between a draft's rooms: which faces belong to one wall, how thick the plan's
// partitions and exterior walls are, and moving both faces of every wall to that thickness about
// its middle, so the rooms stay on the picture and the editor sees shared walls (`linkedEdges`).
import { DEFAULT_WALL_THICKNESS } from '../plan/schema'
import { cross, distance, dot, normalize, scale, sub } from '../geometry/vec'
import { contourOf } from './squaring'
import type { LineEdge } from './squaring'
import type { RoomKind } from '../plan/schema'
import type { Point } from '../geometry/vec'

/** Two rooms' faces this far apart (mm) can be the two faces of a partition... */
const PARTITION_MAX_GAP = 400
/** ...and a room's and a balcony's, of an exterior wall. */
const EXTERIOR_MAX_GAP = 700
/** Faces that overlap by up to this (mm) are one wall drawn badly; beyond it, not neighbours. */
const MAX_OVERLAP = 400
/** Faces must run beside each other for at least this long (mm) to be one wall. */
const MIN_SHARED = 100
/** An outline edge this close in direction (sine of the angle) runs along a room's edge. */
const OUTLINE_PARALLEL = Math.sin((5 * Math.PI) / 180)
/** Outer faces of one wall closer than this across (mm) are one line drawn with a step. */
export const ALIGN_STEP = 150
/** Faces further apart than this along the line (mm) are on different walls. */
const ALIGN_REACH = 700

export const PARTITION_RANGE = { min: 80, max: 300 } as const
export const EXTERIOR_RANGE = { min: 200, max: 600 } as const
export const DEFAULT_EXTERIOR_THICKNESS = 300

/**
 * What an edge of a room becomes: a face of a partition (the plan's thickness), a face of an
 * exterior wall (its own thickness), or, for a balcony, loggia or terrace, a railing.
 */
export type EdgeRole = 'partition' | 'exterior' | 'railing'

export interface RoomLines {
  kind: RoomKind
  edges: LineEdge[]
}

interface Face {
  room: number
  edge: number
  line: LineEdge
  /** Where the edge runs along its direction, as [from, to]. */
  from: number
  to: number
  outdoor: boolean
}

interface Pair {
  plus: Face
  minus: Face
  gap: number
  shared: number
  exterior: boolean
}

interface Sample {
  value: number
  weight: number
}

function facesOf(
  rooms: readonly RoomLines[],
  classes: readonly Point[],
): Face[] {
  return rooms.flatMap((room, r) => {
    const corners = contourOf(room.edges, classes)
    if (!corners) return []
    return room.edges.map((line, e) => {
      const along = classes[line.cls]
      const a = dot(corners[e], along)
      const b = dot(corners[(e + 1) % corners.length], along)
      return {
        room: r,
        edge: e,
        line,
        from: Math.min(a, b),
        to: Math.max(a, b),
        outdoor: room.kind !== 'room',
      }
    })
  })
}

/**
 * Faces of two rooms that look at each other across a wall. A face going along its direction
 * (`sign` 1) has its room on the side where `t` grows, so the other face lies below it in `t`.
 */
function pairsOf(faces: readonly Face[]): Pair[] {
  const pairs: Pair[] = []
  for (const plus of faces) {
    if (plus.line.sign !== 1) continue
    for (const minus of faces) {
      if (minus.line.sign !== -1 || minus.line.cls !== plus.line.cls) continue
      if (minus.room === plus.room) continue
      const shared =
        Math.min(plus.to, minus.to) - Math.max(plus.from, minus.from)
      if (shared < MIN_SHARED) continue
      const exterior = plus.outdoor !== minus.outdoor
      const gap = plus.line.t - minus.line.t
      const most = exterior ? EXTERIOR_MAX_GAP : PARTITION_MAX_GAP
      if (gap < -MAX_OVERLAP || gap > most) continue
      pairs.push({ plus, minus, gap, shared, exterior })
    }
  }
  return pairs
}

/** The weighted median, rounded to 10 mm and kept within the range; the default without samples. */
function thicknessOf(
  samples: readonly Sample[],
  range: { min: number; max: number },
  fallback: number,
): number {
  if (samples.length === 0) return fallback
  return withinRange(weightedMedian(samples), range)
}

const withinRange = (value: number, range: { min: number; max: number }) =>
  Math.min(range.max, Math.max(range.min, Math.round(value / 10) * 10))

/** How far a room's face is from the outline drawn around the apartment, out from the room; null when no outline edge runs along it. */
function outlineDistance(
  face: Face,
  classes: readonly Point[],
  outline: readonly Point[] | null,
): number | null {
  if (!outline || outline.length < 3) return null
  const along = scale(classes[face.line.cls], face.line.sign)
  // Room on the side where t grows for sign 1: outward is the other side.
  const normal = { x: -classes[face.line.cls].y, y: classes[face.line.cls].x }
  const outward = scale(normal, -face.line.sign)
  const length = face.to - face.from
  const base = classes[face.line.cls]
  const onLine = scale(normal, face.line.t)
  const distances = outline.flatMap((c, i) => {
    const d = outline[(i + 1) % outline.length]
    if (distance(c, d) === 0) return []
    if (Math.abs(cross(normalize(sub(d, c)), along)) > OUTLINE_PARALLEL)
      return []
    // How far the outline edge's middle is out from the face's line.
    const mid = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 }
    const away = dot(sub(mid, onLine), outward)
    const a = dot(c, base)
    const b = dot(d, base)
    const shared =
      Math.min(face.to, Math.max(a, b)) - Math.max(face.from, Math.min(a, b))
    return shared >= length / 2 && away > 50 && away <= EXTERIOR_MAX_GAP
      ? [away]
      : []
  })
  return distances.length > 0 ? Math.min(...distances) : null
}

/** How far each lone outer edge of a room is from the outline drawn around the apartment. */
function outlineSamples(
  faces: readonly Face[],
  paired: ReadonlySet<Face>,
  classes: readonly Point[],
  outline: readonly Point[] | null,
): Sample[] {
  return faces.flatMap((face) => {
    if (face.outdoor || paired.has(face)) return []
    const away = outlineDistance(face, classes, outline)
    return away === null ? [] : [{ value: away, weight: face.to - face.from }]
  })
}

/**
 * Lone outer faces of indoor rooms that look the same way, lie less than `ALIGN_STEP` apart
 * across and follow each other along the line are one exterior wall drawn with a step: they move
 * onto one line, the one the longer faces take (weighted median). A room whose ring this would
 * break keeps its faces.
 */
function alignOuterFaces(
  moved: LineEdge[][],
  lone: readonly Face[],
  classes: readonly Point[],
): void {
  const groups = new Map<string, Face[]>()
  for (const face of lone) {
    const key = `${face.line.cls}:${face.line.sign}`
    groups.set(key, [...(groups.get(key) ?? []), face])
  }
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => a.line.t - b.line.t)
    let cluster: Face[] = []
    const settle = () => {
      for (const run of runsAlong(cluster))
        if (run.length >= 2) alignCluster(moved, run, classes)
      cluster = []
    }
    for (const face of sorted) {
      if (cluster.length > 0 && face.line.t - cluster[0].line.t >= ALIGN_STEP)
        settle()
      cluster.push(face)
    }
    settle()
  }
}

/** The faces split where a gap along the line is wider than `ALIGN_REACH`: one wall each. */
function runsAlong(faces: readonly Face[]): Face[][] {
  const runs: Face[][] = []
  let end = -Infinity
  for (const face of [...faces].sort((a, b) => a.from - b.from)) {
    if (runs.length === 0 || face.from - end > ALIGN_REACH) runs.push([])
    runs[runs.length - 1].push(face)
    end = Math.max(end, face.to)
  }
  return runs
}

function alignCluster(
  moved: LineEdge[][],
  cluster: readonly Face[],
  classes: readonly Point[],
): void {
  const target = weightedMedian(
    cluster.map((face) => ({
      value: face.line.t,
      weight: face.to - face.from,
    })),
  )
  const byRoom = new Map<number, Face[]>()
  for (const face of cluster)
    byRoom.set(face.room, [...(byRoom.get(face.room) ?? []), face])
  for (const [room, faces] of byRoom) {
    const ring = moved[room].map((edge) => ({ ...edge }))
    for (const face of faces) ring[face.edge].t = target
    if (contourOf(ring, classes)) moved[room] = ring
  }
}

function weightedMedian(samples: readonly Sample[]): number {
  const sorted = [...samples].sort((a, b) => a.value - b.value)
  const half = sorted.reduce((sum, s) => sum + s.weight, 0) / 2
  let seen = 0
  for (const sample of sorted) {
    seen += sample.weight
    if (seen >= half) return sample.value
  }
  return sorted[0].value
}

/**
 * Closes the gaps between the rooms' faces: every wall gets the plan's partition thickness or the
 * exterior thickness, and its faces move by the same amount about its middle, so faces along one
 * wall end up on one line. Lone outer faces with a small step between them are put on one line
 * too, and each takes the thickness of the band drawn outside it. `rooms` must be squared rings that make rooms (`contourOf` not null).
 * Returns the moved rings, the two thicknesses and what each edge becomes.
 */
export function closeGaps(
  rooms: readonly RoomLines[],
  classes: readonly Point[],
  outline: readonly Point[] | null,
): {
  rooms: LineEdge[][]
  partition: number
  exterior: number
  roles: EdgeRole[][]
  /** Each exterior edge's own thickness (mm); null for the other edges. */
  thicknesses: Array<Array<number | null>>
} {
  const faces = facesOf(rooms, classes)
  const pairs = pairsOf(faces)
  const paired = new Set(pairs.flatMap((pair) => [pair.plus, pair.minus]))

  const partition = thicknessOf(
    pairs
      .filter((pair) => !pair.exterior && pair.gap > 0)
      .map((pair) => ({ value: pair.gap, weight: pair.shared })),
    PARTITION_RANGE,
    DEFAULT_WALL_THICKNESS,
  )
  const exterior = thicknessOf(
    [
      ...pairs
        .filter((pair) => pair.exterior && pair.gap > 0)
        .map((pair) => ({ value: pair.gap, weight: pair.shared })),
      ...outlineSamples(faces, paired, classes, outline),
    ],
    EXTERIOR_RANGE,
    DEFAULT_EXTERIOR_THICKNESS,
  )

  // Walls: faces joined by pairs, found with a union-find over the faces.
  const parent = new Map<Face, Face>()
  const find = (face: Face): Face => {
    let root = face
    while (parent.get(root) !== undefined && parent.get(root) !== root)
      root = parent.get(root) ?? root
    parent.set(face, root)
    return root
  }
  for (const pair of pairs) {
    const a = find(pair.plus)
    const b = find(pair.minus)
    if (a !== b) parent.set(a, b)
  }
  const walls = new Map<Face, Pair[]>()
  for (const pair of pairs) {
    const root = find(pair.plus)
    walls.set(root, [...(walls.get(root) ?? []), pair])
  }

  const moved = rooms.map((room) => room.edges.map((edge) => ({ ...edge })))
  const exteriorFaces = new Set<Face>()
  for (const wallPairs of walls.values()) {
    const isExterior = wallPairs.some((pair) => pair.exterior)
    const thickness = isExterior ? exterior : partition
    const weight = wallPairs.reduce((sum, pair) => sum + pair.shared, 0)
    const middle = Math.round(
      wallPairs.reduce(
        (sum, pair) =>
          sum + ((pair.plus.line.t + pair.minus.line.t) / 2) * pair.shared,
        0,
      ) / weight,
    )
    for (const pair of wallPairs)
      for (const face of [pair.plus, pair.minus]) {
        moved[face.room][face.edge].t =
          middle + (face.line.sign * thickness) / 2
        if (isExterior) exteriorFaces.add(face)
      }
  }

  const lone = faces.filter((face) => !face.outdoor && !paired.has(face))
  alignOuterFaces(moved, lone, classes)

  const roleOf = (face: Face | undefined, outdoor: boolean): EdgeRole => {
    if (face && paired.has(face))
      return exteriorFaces.has(face) ? 'exterior' : 'partition'
    return outdoor ? 'railing' : 'exterior'
  }
  const roles = rooms.map((room, r) =>
    room.edges.map((_, e) =>
      roleOf(
        faces.find((face) => face.room === r && face.edge === e),
        room.kind !== 'room',
      ),
    ),
  )
  // A lone outer face is as thick as the band drawn outside it, out to the outline; a face the
  // outline does not run along, and a wall to a balcony, take the plan's exterior thickness.
  const placed = facesOf(
    rooms.map((room, r) => ({ kind: room.kind, edges: moved[r] })),
    classes,
  )
  const thicknesses = rooms.map((room, r) =>
    room.edges.map((_, e) => {
      if (roles[r][e] !== 'exterior') return null
      const face = faces.find((f) => f.room === r && f.edge === e)
      if (!face || paired.has(face)) return exterior
      const now = placed.find((f) => f.room === r && f.edge === e)
      const away = now ? outlineDistance(now, classes, outline) : null
      return away === null ? exterior : withinRange(away, EXTERIOR_RANGE)
    }),
  )
  return { rooms: moved, partition, exterior, roles, thicknesses }
}
