// The home page's stepper: which of the six steps is shown. It never moves on by itself (owner,
// 2026-12-04: people did not see why it stopped under the focus, and Pause confused them): a step
// is picked with a click or a tap, the arrow keys on the list, or "Next step" on the stage. Pure,
// so the first render (prerendered) and the client's agree.

/**
 * Before any step is picked the stage shows the overview (H1, owner 2026-12-05: the plan that draws
 * itself), and no step is marked as the one shown.
 */
export const OVERVIEW = null

/** What the stage shows: a step's index, or the overview. */
export type Shown = number | typeof OVERVIEW

/** The step after `step`, from the last back to the first; the first after the overview. */
export function nextStep(step: Shown, count: number): number {
  if (count <= 0 || step === OVERVIEW) return 0
  return (step + 1) % count
}

/** The step before `step`, from the first round to the last; the last before the overview. */
export function previousStep(step: Shown, count: number): number {
  if (count <= 0) return 0
  if (step === OVERVIEW) return count - 1
  return (step - 1 + count) % count
}

/** Whether `step` is one of the list's. */
export function validStep(step: number, count: number): boolean {
  return Number.isInteger(step) && step >= 0 && step < count
}

/**
 * The step a key on the list of steps picks: the arrows the one after or before (round from the
 * ends), Home the first and End the last. Null for any other key, which is left to the page.
 */
export function stepForKey(
  key: string,
  step: Shown,
  count: number,
): number | null {
  switch (key) {
    case 'ArrowDown':
    case 'ArrowRight':
      return nextStep(step, count)
    case 'ArrowUp':
    case 'ArrowLeft':
      return previousStep(step, count)
    case 'Home':
      return 0
    case 'End':
      return Math.max(0, count - 1)
    default:
      return null
  }
}
