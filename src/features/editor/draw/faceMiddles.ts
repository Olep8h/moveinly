import { vec } from '#/domain'
import type { Point, WallFace } from '#/domain'

/** The middle of anything shorter is not worth catching, in millimetres. */
const MIN_FACE = 400

/** The middles of the faces, as whole millimetres. */
export const faceMiddles = (faces: ReadonlyArray<WallFace>): Point[] =>
  faces
    .filter((face) => vec.distance(face.a, face.b) >= MIN_FACE)
    .map(({ a, b }) =>
      vec.roundPoint({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
    )

/** The middle of a face within reach of the pointer, the nearest one. */
export function middleWithin(
  faces: ReadonlyArray<WallFace>,
  point: Point,
  reach: number,
): Point | null {
  let best: { at: Point; gap: number } | null = null
  for (const at of faceMiddles(faces)) {
    const gap = vec.distance(at, point)
    if (gap <= reach && (best === null || gap < best.gap)) best = { at, gap }
  }
  return best?.at ?? null
}
