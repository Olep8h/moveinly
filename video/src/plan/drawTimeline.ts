// "The plan draws itself" (the home page's H1, `src/features/home/reveal/timeline.ts`), longer:
// the size lines extend, each room's walls are drawn around it, the windows and doors open, the
// rooms are named and their areas count up. Milliseconds from the scene's start.
import { EASE, progress } from '../motion/time'
import type { PlanDrawing } from './drawing'
import type { PlanState } from './planState'

export const DRAW = {
  grid: { start: 0, duration: 400 },
  dimensions: { start: 150, duration: 700 },
  room: { start: 250, each: 300, duration: 700 },
  opening: { start: 1900, each: 70, duration: 320 },
  label: { start: 2300, each: 110, duration: 520 },
} as const

/** When the drawing is done, everything in place. */
export function drawEnd(drawing: PlanDrawing): number {
  const lastLabel =
    DRAW.label.start + (drawing.rooms.length - 1) * DRAW.label.each
  return lastLabel + DRAW.label.duration
}

/** The plan `ms` into the drawing, without furniture. */
export function drawnAt(drawing: PlanDrawing, ms: number): PlanState {
  const walls = drawing.rooms.map((_, index) =>
    progress(
      ms,
      DRAW.room.start + index * DRAW.room.each,
      DRAW.room.duration,
      EASE.move,
    ),
  )
  return {
    walls,
    floors: walls.map((share) => Math.min(1, share * 1.6)),
    openings: drawing.openings.map((opening, index) =>
      progress(
        ms,
        DRAW.opening.start + index * DRAW.opening.each,
        DRAW.opening.duration,
        opening.type === 'window' ? EASE.enter : EASE.move,
      ),
    ),
    labels: drawing.rooms.map((_, index) =>
      progress(
        ms,
        DRAW.label.start + index * DRAW.label.each,
        DRAW.label.duration,
        EASE.enter,
      ),
    ),
    dimensions: progress(
      ms,
      DRAW.dimensions.start,
      DRAW.dimensions.duration,
      EASE.enter,
    ),
    items: {},
    marks: {},
  }
}
