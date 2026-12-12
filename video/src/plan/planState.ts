// How much of each part of the plan is on screen at a frame: the scenes work it out from their
// timings, the plan components only draw it.
import type { PlanDrawing } from './drawing'

export interface PlanState {
  /** Per room (in the drawing's order): how far its walls are drawn, 0 to 1. */
  walls: number[]
  /** Per room: its floor's opacity. */
  floors: number[]
  /** Per opening: 0 closed or not there, 1 open as on the plan. */
  openings: number[]
  /** Per room: its name and area, 0 to 1 (the area counts up with it). */
  labels: number[]
  /** The overall sizes: the line extends and the numbers count, 0 to 1. */
  dimensions: number
  /** Per item id: how far it has landed (a spring: may pass 1 a little). Not listed: not there. */
  items: Readonly<Record<string, number>>
  /** Items marked on the plan: in the way (red, dashed) or fine (blue). */
  marks: Readonly<Record<string, 'clash' | 'ok'>>
}

/** The plan drawn whole, with the furniture `itemIds` in place. */
export function drawnState(
  drawing: PlanDrawing,
  itemIds: ReadonlyArray<string> = [],
): PlanState {
  return {
    walls: drawing.rooms.map(() => 1),
    floors: drawing.rooms.map(() => 1),
    openings: drawing.openings.map(() => 1),
    labels: drawing.rooms.map(() => 1),
    dimensions: 1,
    items: Object.fromEntries(itemIds.map((id) => [id, 1])),
    marks: {},
  }
}
