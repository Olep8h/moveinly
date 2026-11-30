// Where the plan is on the page, for things drawn over it outside the canvas (the flight of a
// chosen product's photo): the Konva stage's own transform and the canvas element's place.
import { EDITOR_CANVAS_ID } from './focus'

/** What is needed of the Konva stage (kept free of Konva, so this module can be read anywhere). */
interface TransformSource {
  getAbsoluteTransform: () => { m: number[] }
}

let planStage: TransformSource | null = null

/** Called by `PlanStage` with its stage, and with null when it goes away. */
export function registerPlanStage(stage: TransformSource | null): void {
  planStage = stage
}

/** The stage's transform and the canvas's corner on the page; null while there is no plan canvas. */
export function planScreenPlace(): {
  stageTransform: { m: number[] }
  canvasRect: { left: number; top: number }
} | null {
  const element = document.getElementById(EDITOR_CANVAS_ID)
  if (!planStage || !element) return null
  const rect = element.getBoundingClientRect()
  return {
    stageTransform: { m: [...planStage.getAbsoluteTransform().m] },
    canvasRect: { left: rect.left, top: rect.top },
  }
}
