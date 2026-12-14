// The flat as the scenes use it: the plan, its drawing, the names of its rooms and the views.
import { fitViewport } from '../layout/views'
import { PLAN_ZONE } from '../layout/frame'
import { doorSwingArea, openingHostLine } from '#/domain'
import { planDrawing } from './drawing'
import { LIVING_DOOR_ID, ROOM_IDS, SOFA_ID, twoKk } from './twoKk'
import type { PlanDocument, Point, Viewport } from '#/domain'
import type { PlanDrawing } from './drawing'
import type { Furnishing, ViewName } from '../script/scenes'
import type { MessageKey } from '../text/messages'
import type { RoomId } from './twoKk'

export const FLAT = twoKk()

/** Where each room's name stands: off the furniture. */
const LABELS: Record<RoomId, { x: number; y: number }> = {
  living: { x: 2200, y: 1050 },
  bedroom: { x: 6250, y: 3350 },
  hall: { x: 5250, y: 4850 },
  bathroom: { x: 6900, y: 4950 },
  loggia: { x: 2200, y: -1050 },
}

export const DRAWING = planDrawing(FLAT, LABELS)

/** The drawing of the flat changed (the sofa resized), with the same labels. */
export function drawingOf(plan: PlanDocument): PlanDrawing {
  return planDrawing(plan, LABELS)
}

/** The floor the living room door's leaf sweeps: what a too big sofa stands in. */
export const LIVING_DOOR_SWING: Point[] = (() => {
  const door = FLAT.openings.find((opening) => opening.id === LIVING_DOOR_ID)
  const line = door ? openingHostLine(FLAT, door.host) : null
  return door && line ? doorSwingArea(line, door) : []
})()

export const ROOM_NAMES: Record<RoomId, MessageKey> = {
  [ROOM_IDS.living]: 'room_living',
  [ROOM_IDS.bedroom]: 'room_bedroom',
  [ROOM_IDS.hall]: 'room_hall',
  [ROOM_IDS.bathroom]: 'room_bathroom',
  [ROOM_IDS.loggia]: 'room_loggia',
}

/** The furniture that stands on the plan for a furnishing, in the order it lands. */
export function itemsOf(furnishing: Furnishing): string[] {
  if (furnishing === 'empty') return []
  const ids = FLAT.items.map((item) => item.id)
  return furnishing === 'full' ? ids : ids.filter((id) => id !== SOFA_ID)
}

/** The part of the flat the fit check looks at: the sofa, the door it may block, the tables. */
const LIVING_AREA = { minX: 1500, minY: 1300, maxX: 4800, maxY: 5600 }

export const VIEWS = {
  /** The whole flat under the caption. */
  whole: fitViewport(DRAWING.bounds, PLAN_ZONE),
  /** Close on the living room's sofa and the hall door. */
  living: fitViewport(LIVING_AREA, { x: 64, y: 560, width: 886, height: 960 }),
} satisfies Record<ViewName, Viewport>
