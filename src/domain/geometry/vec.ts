/** A point or a vector in plan space. Units are millimetres; Y grows down. */
export interface Point {
  x: number
  y: number
}

/** Tolerance for comparing computed (floating point) coordinates, in millimetres. */
export const EPSILON = 1e-6

export function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y }
}

export function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y }
}

export function scale(p: Point, k: number): Point {
  return { x: p.x * k, y: p.y * k }
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y
}

/** Z component of the 3D cross product. */
export function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x
}

export function length(p: Point): number {
  return Math.hypot(p.x, p.y)
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Returns the unit vector; the zero vector stays zero. */
export function normalize(p: Point): Point {
  const len = length(p)
  return len === 0 ? { x: 0, y: 0 } : { x: p.x / len, y: p.y / len }
}

/** Rounds to integer millimetres. Use before writing a computed point into the plan document. */
export function roundPoint(p: Point): Point {
  // Adding 0 turns -0 into 0.
  return { x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 }
}

export function pointsEqual(
  a: Point,
  b: Point,
  epsilon: number = EPSILON,
): boolean {
  return Math.abs(a.x - b.x) <= epsilon && Math.abs(a.y - b.y) <= epsilon
}
