// The draft as the result step shows it: converted to a plan (`fromDraft`), with the person's own
// scale once they calibrated, and drawn over the sheet in its pixels. Pure.
import {
  calibrateUnderlay,
  fromDraft,
  openingHostLine,
  planAreas,
  pointOnHost,
  roomWalls,
  vec,
} from '#/domain'
import type { Draft, FromDraftResult, PlanDocument, Point } from '#/domain'
import type { Size } from './tiles'

/**
 * The draft converted, with `mmPerPixel` when the person set the scale. `fromDraft` takes the
 * scale from the draft, so the person's scale is given as the draft's own (from a dimension);
 * `scaleRefused` says it was not plausible for a flat (the draft's own result is kept then).
 */
export function convertDraft(
  draft: Draft,
  sheet: Size,
  mmPerPixel: number | null,
): { result: FromDraftResult; scaleRefused: boolean } {
  if (mmPerPixel === null)
    return { result: fromDraft(draft, sheet), scaleRefused: false }
  // The person's length settles the scale: the sheet's other readings and the model's doubt go.
  const result = fromDraft(
    {
      ...draft,
      warnings: draft.warnings.filter((w) => w.code !== 'scale-doubt'),
      scale: {
        mmPerPixel,
        source: 'dimension',
        evidence: 'set by the person',
        readings: [],
      },
    },
    sheet,
  )
  if (result.status === 'ok' && !result.scaleKnown)
    return { result: fromDraft(draft, sheet), scaleRefused: true }
  return { result, scaleRefused: false }
}

/**
 * The scale from a line the person marked on the sheet (pixels) and its real length, by the
 * editor's own calibration (`calibrateUnderlay`). Null when the line or the length cannot be used.
 */
export function scaleFromLine(
  a: Point,
  b: Point,
  realLengthMm: number,
): number | null {
  const underlay = calibrateUnderlay(
    { imageId: 'sheet', x: 0, y: 0, mmPerPixel: 1, opacity: 1, locked: false },
    a,
    b,
    realLengthMm,
  )
  return underlay ? underlay.mmPerPixel : null
}

export interface DraftShapes {
  rooms: Array<{
    id: string
    name: string
    outdoor: boolean
    floor: Point[]
    walls: Point[][]
  }>
  openings: Array<{
    id: string
    type: 'door' | 'window' | 'passage'
    a: Point
    b: Point
  }>
}

/** The plan's rooms, walls and openings in the sheet's pixels, to draw over the picture. */
export function draftShapes(
  plan: PlanDocument,
  mmPerPixel: number,
): DraftShapes {
  const toPx = (p: Point): Point => ({
    x: p.x / mmPerPixel,
    y: p.y / mmPerPixel,
  })
  return {
    rooms: plan.rooms.map((room) => ({
      id: room.id,
      name: room.name,
      outdoor: room.kind !== 'room',
      floor: room.points.map(toPx),
      walls: roomWalls(room, plan.wallThickness)
        .filter((wall) => wall.thickness > 0)
        .map((wall) => wall.polygon.map(toPx)),
    })),
    openings: plan.openings.flatMap((opening) => {
      const line = openingHostLine(plan, opening.host)
      if (!line) return []
      return [
        {
          id: opening.id,
          type: opening.type,
          a: toPx(pointOnHost(line, opening.offset, 0)),
          b: toPx(pointOnHost(line, opening.offset + opening.width, 0)),
        },
      ]
    }),
  }
}

export interface DraftSummary {
  rooms: number
  doors: number
  windows: number
  passages: number
  /** Square metres, one decimal. */
  indoor: number
  outdoor: number
}

export function draftSummary(plan: PlanDocument): DraftSummary {
  const count = (type: string) =>
    plan.openings.filter((opening) => opening.type === type).length
  const areas = planAreas(plan)
  const m2 = (mm2: number) => Math.round(mm2 / 1e5) / 10
  return {
    rooms: plan.rooms.length,
    doors: count('door'),
    windows: count('window'),
    passages: count('passage'),
    indoor: m2(areas.indoor),
    outdoor: m2(areas.outdoor),
  }
}

/** Where a room's name goes on the preview: the middle of its corners. */
export function labelPoint(points: readonly Point[]): Point {
  const sum = points.reduce((acc, p) => vec.add(acc, p), { x: 0, y: 0 })
  return vec.scale(sum, 1 / Math.max(1, points.length))
}
