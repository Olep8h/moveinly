import { REVEAL_TOTAL_MS } from '../reveal/timeline'

// How long each thing on the home page's stage stands while the steps play by themselves.

/** A step whose picture is still: time to read its title and its line. */
const STILL_MS = 4000
/** After a step's own demo ends: time to see how it ended. */
export const AFTER_DEMO_MS = 1200
/** The overview once its plan is drawn (or at once, when it was drawn before). */
export const OVERVIEW_REST_MS = 1500

/** `demoMs`: the length of the step's own demo, 0 for none. */
export const stepDwell = (demoMs: number) =>
  demoMs === 0 ? STILL_MS : Math.max(STILL_MS, demoMs + AFTER_DEMO_MS)

/** `isDrawing`: the plan is drawing itself (the first visit, on a screen that shows it). */
export const overviewDwell = (isDrawing: boolean) =>
  (isDrawing ? REVEAL_TOTAL_MS : 0) + OVERVIEW_REST_MS
