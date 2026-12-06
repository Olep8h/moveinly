// Soft shadows on the floor under furniture (the walk, slice 2: Q6 B of
// docs/superpowers/specs/2026-12-05-walkthrough-design.md). No light is traced: the viewer darkens
// the floor under each piece and fades it out over a soft edge around it.
import { footprintOutline } from '../geometry/items'
import { polygonContainsPoint } from '../geometry/polygon'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from '../plan/schema'

/** How far the shadow fades out around a piece, millimetres. */
export const SHADOW_SOFTNESS = 150
/** Pieces up to this tall (rugs) and this high off the floor cast none, millimetres. */
const FLAT = 50
/** How dark the floor gets under a piece standing on it, and under one on legs. */
const SOLID = 0.45
const ON_LEGS = 0.25

export interface ItemShadow {
  /** The piece's outline on the plan: the floor under it is darkest. */
  outline: Point[]
  /** The outline moved out by `SHADOW_SOFTNESS`, point for point: the shadow is gone there. */
  outer: Point[]
  strength: number
}

/**
 * A shadow for every piece that stands on the floor; none for rugs, things hung on the wall and
 * things standing on other things.
 */
export function itemShadows(plan: PlanDocument): ItemShadow[] {
  return plan.items.flatMap((item): ItemShadow[] => {
    if (item.height <= FLAT || item.elevation > FLAT || item.standsOn) return []
    const outline = footprintOutline(item)
    if (outline.length < 3) return []
    return [
      {
        outline,
        outer: grown(outline, SHADOW_SOFTNESS),
        strength: (item.clearanceUnder ?? 0) > 0 ? ON_LEGS : SOLID,
      },
    ]
  })
}

/** Each point moved out of the polygon so that every side ends up `by` farther out (mitred corners). */
function grown(points: Point[], by: number): Point[] {
  const count = points.length
  const normals = points.map((a, i) => {
    const b = points[(i + 1) % count]
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: (b.y - a.y) / length, y: -(b.x - a.x) / length }
  })
  // Which way is out, from the first side (one way for a whole simple polygon).
  const middle = {
    x: (points[0].x + points[1].x) / 2,
    y: (points[0].y + points[1].y) / 2,
  }
  const probe = { x: middle.x + normals[0].x, y: middle.y + normals[0].y }
  const out = polygonContainsPoint(points, probe) ? -1 : 1
  return points.map((point, i) => {
    const before = normals[(i + count - 1) % count]
    const after = normals[i]
    const dot = before.x * after.x + before.y * after.y
    // A sharp corner would reach far out: no farther than three times the edge.
    const reach = Math.min(3, 1 / Math.max(1 + dot, 1e-6)) * by * out
    return {
      x: point.x + (before.x + after.x) * reach,
      y: point.y + (before.y + after.y) * reach,
    }
  })
}
