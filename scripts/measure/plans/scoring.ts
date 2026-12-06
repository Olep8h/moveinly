// Pure scoring of a draft against the traced truth, in the pixels of the prepared picture.
// Areas are counted on a grid of `cell`-pixel squares, by each square's centre.

export interface Pt {
  x: number
  y: number
}
export type Frame =
  { kind: 'picture'; width: number; height: number } | { kind: 'pdf' }

/** A point of an answer in the picture's pixels: PDF answers are in thousandths of the page. */
export function toPixels(
  p: Pt,
  frame: Frame,
  width: number,
  height: number,
): Pt {
  return frame.kind === 'pdf'
    ? { x: (p.x * width) / 1000, y: (p.y * height) / 1000 }
    : p
}

/** The cells a polygon covers (even-odd), as indices into a grid of the picture. */
function cellsOf(
  polygon: readonly Pt[],
  width: number,
  height: number,
  cell: number,
): Set<number> {
  const cols = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  const cells = new Set<number>()
  if (polygon.length < 3) return cells
  const ys = polygon.map((p) => p.y)
  const top = Math.max(0, Math.floor(Math.min(...ys) / cell))
  const bottom = Math.min(rows - 1, Math.ceil(Math.max(...ys) / cell))
  for (let row = top; row <= bottom; row++) {
    const y = (row + 0.5) * cell
    const xs: number[] = []
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i]
      const b = polygon[(i + 1) % polygon.length]
      if (a.y <= y === b.y <= y) continue
      xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
    }
    xs.sort((p, q) => p - q)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil(xs[k] / cell - 0.5))
      const to = Math.min(cols - 1, Math.floor(xs[k + 1] / cell - 0.5))
      for (let col = from; col <= to; col++) cells.add(row * cols + col)
    }
  }
  return cells
}

/** The union of polygons as a grid of 0 and 1 (for tests and pictures). */
export function rasterize(
  polygons: readonly Pt[][],
  width: number,
  height: number,
  cell: number,
): Uint8Array {
  const grid = new Uint8Array(
    Math.ceil(width / cell) * Math.ceil(height / cell),
  )
  for (const polygon of polygons)
    for (const index of cellsOf(polygon, width, height, cell)) grid[index] = 1
  return grid
}

function iouOf(a: Set<number>, b: Set<number>): number {
  if (a.size === 0 && b.size === 0) return 1
  let common = 0
  for (const index of a) if (b.has(index)) common++
  return common / (a.size + b.size - common)
}

function unionOf(
  polygons: readonly Pt[][],
  width: number,
  height: number,
  cell: number,
): Set<number> {
  const all = new Set<number>()
  for (const polygon of polygons)
    for (const index of cellsOf(polygon, width, height, cell)) all.add(index)
  return all
}

/** How well the drawn floor covers the true floor: intersection over union of all rooms together. */
export function coverIoU(
  truth: readonly Pt[][],
  drawn: readonly Pt[][],
  width: number,
  height: number,
  cell: number,
): number {
  return iouOf(
    unionOf(truth, width, height, cell),
    unionOf(drawn, width, height, cell),
  )
}

export interface RoomMatch {
  truth: number
  drawn: number | null
  iou: number
}

/** Each truth room's drawn room: the pairs with the highest IoU first, each room used once. */
export function matchRooms(
  truth: readonly Pt[][],
  drawn: readonly Pt[][],
  width: number,
  height: number,
  cell: number,
): RoomMatch[] {
  const t = truth.map((p) => cellsOf(p, width, height, cell))
  const d = drawn.map((p) => cellsOf(p, width, height, cell))
  const pairs: RoomMatch[] = []
  t.forEach((tc, i) =>
    d.forEach((dc, j) =>
      pairs.push({ truth: i, drawn: j, iou: iouOf(tc, dc) }),
    ),
  )
  pairs.sort((p, q) => q.iou - p.iou)
  const result: RoomMatch[] = truth.map((_, i) => ({
    truth: i,
    drawn: null,
    iou: 0,
  }))
  const usedTruth = new Set<number>()
  const usedDrawn = new Set<number>()
  for (const pair of pairs) {
    if (
      pair.iou <= 0 ||
      usedTruth.has(pair.truth) ||
      usedDrawn.has(pair.drawn!)
    )
      continue
    usedTruth.add(pair.truth)
    usedDrawn.add(pair.drawn!)
    result[pair.truth] = pair
  }
  return result
}

/** Shoelace area in square pixels. */
export function areaOf(polygon: readonly Pt[]): number {
  let sum = 0
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

export interface Opening {
  type: 'door' | 'window' | 'passage'
  from: Pt
  to: Pt
}

/**
 * Each truth opening's drawn opening: the nearest one whose middle lies within `tolerance` pixels or
 * half the truth opening's length of the truth's middle, each drawn opening used once.
 * `found` needs the same type too; `foundAnyType` only the place.
 */
export function matchOpenings(
  truth: readonly Opening[],
  drawn: readonly Opening[],
  tolerance: number,
) {
  const mid = (o: Opening) => ({
    x: (o.from.x + o.to.x) / 2,
    y: (o.from.y + o.to.y) / 2,
  })
  const count = (sameType: boolean) => {
    const used = new Set<number>()
    let found = 0
    for (const t of truth) {
      const m = mid(t)
      const reach = Math.max(
        tolerance,
        Math.hypot(t.to.x - t.from.x, t.to.y - t.from.y) / 2,
      )
      let best = -1
      let bestDistance = Infinity
      drawn.forEach((d, j) => {
        if (used.has(j) || (sameType && d.type !== t.type)) return
        const distance = Math.hypot(mid(d).x - m.x, mid(d).y - m.y)
        if (distance <= reach && distance < bestDistance) {
          best = j
          bestDistance = distance
        }
      })
      if (best >= 0) {
        used.add(best)
        found++
      }
    }
    return found
  }
  return {
    truth: truth.length,
    drawn: drawn.length,
    found: count(true),
    foundAnyType: count(false),
  }
}

/** The share of the smaller polygon that the other one covers (0 when they only touch). */
export function overlapShare(
  a: readonly Pt[],
  b: readonly Pt[],
  width: number,
  height: number,
  cell: number,
): number {
  const ca = cellsOf(a, width, height, cell)
  const cb = cellsOf(b, width, height, cell)
  const smaller = Math.min(ca.size, cb.size)
  if (smaller === 0) return 0
  let common = 0
  for (const index of ca) if (cb.has(index)) common++
  return common / smaller
}
