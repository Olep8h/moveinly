// S0: what our own tidying makes of a draft, and whether the result is a plan the editor takes:
// it passes parsePlan, every room is a simple polygon, and no two rooms overlap.
// Tidying: contours in picture pixels lose repeated points, a closing repeat and points on a straight
// line; then they are taken to millimetres by the draft's scale (10 mm a pixel without one) and rounded.
import {
  createEmptyPlan,
  createPolygonRoom,
  isSimplePolygon,
  parsePlan
  
} from '#/domain'
import type {PlanDocument} from '#/domain';
import type { Draft } from './draft'
import { overlapShare, toPixels   } from './scoring'
import type {Frame, Pt} from './scoring';

const UNSCALED_MM_PER_PIXEL = 10
/** Rooms may overlap by this share of the smaller one: a wall line traced a little off. */
const OVERLAP_TOLERANCE = 0.05
/** A point this close (px) to the line through its neighbours lies on it. */
const STRAIGHT = 0.5
const CELL = 4

export type PlanProblem = 'no-rooms' | 'not-simple' | 'overlap' | 'parse'

export function tidyContour(points: readonly Pt[]): Pt[] {
  const out: Pt[] = []
  for (const p of points) {
    const last = out.at(-1)
    if (!last || last.x !== p.x || last.y !== p.y) out.push(p)
  }
  while (
    out.length > 1 &&
    out[0]?.x === out[out.length - 1]?.x &&
    out[0]?.y === out[out.length - 1]?.y
  )
    out.pop()
  let changed = true
  while (changed && out.length > 3) {
    changed = false
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length]
      const p = out[i]
      const b = out[(i + 1) % out.length]
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      const off =
        length === 0
          ? 0
          : Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) /
            length
      const between = (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) >= 0
      if (off <= STRAIGHT && between) {
        out.splice(i, 1)
        changed = true
        break
      }
    }
  }
  return out
}

export function draftToPlan(
  draft: Draft,
  frame: Frame,
  width: number,
  height: number,
): { valid: boolean; problem: PlanProblem | null; plan: PlanDocument | null } {
  const contours = draft.rooms
    .map((room) => ({
      room,
      contour: tidyContour(
        room.contour.map((p) => toPixels(p, frame, width, height)),
      ),
    }))
    .filter((r) => r.contour.length >= 3)
  if (contours.length === 0)
    return { valid: false, problem: 'no-rooms', plan: null }
  const scale =
    draft.scale.mmPerPixel === null
      ? UNSCALED_MM_PER_PIXEL
      : frame.kind === 'pdf'
        ? (draft.scale.mmPerPixel * 1000) / width
        : draft.scale.mmPerPixel
  const draftPlan = createEmptyPlan()
  draftPlan.rooms = contours.map(({ room, contour }) =>
    createPolygonRoom({
      name: room.name,
      kind: room.kind,
      points: contour.map((p) => ({ x: p.x * scale, y: p.y * scale })),
    }),
  )
  let plan: PlanDocument
  try {
    plan = parsePlan(JSON.parse(JSON.stringify(draftPlan)))
  } catch {
    return { valid: false, problem: 'parse', plan: null }
  }
  if (!plan.rooms.every((room) => isSimplePolygon(room.points)))
    return { valid: false, problem: 'not-simple', plan }
  for (let i = 0; i < contours.length; i++)
    for (let j = i + 1; j < contours.length; j++) {
      const a = contours[i]?.contour ?? []
      const b = contours[j]?.contour ?? []
      if (overlapShare(a, b, width, height, CELL) > OVERLAP_TOLERANCE)
        return { valid: false, problem: 'overlap', plan }
    }
  return { valid: true, problem: null, plan }
}
