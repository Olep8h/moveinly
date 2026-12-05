// A2, the way back: before the plan replaces the 3D view, the model's camera swings to the view
// from above that matches the canvas. The model registers how it leaves; the editor's switch asks.

/** Leaves the model: calls `done` once the camera is where the plan begins (at once when it cannot move). */
export type ModelExit = (done: () => void) => void

let current: ModelExit | null = null

/** The model shown now registers its exit; the returned function takes it away again. */
export function registerModelExit(exit: ModelExit): () => void {
  current = exit
  return () => {
    if (current === exit) current = null
  }
}

/**
 * Leaves the model through its exit, or at once when no model is shown. `done` runs once, even when
 * the exit is asked again while it runs, and at the latest after `limitMs`, so the switch is never held.
 */
export function leaveModel(done: () => void, limitMs = 1000): void {
  let isDone = false
  const finish = () => {
    if (isDone) return
    isDone = true
    clearTimeout(timer)
    done()
  }
  const timer = setTimeout(finish, limitMs)
  if (current) current(finish)
  else finish()
}
