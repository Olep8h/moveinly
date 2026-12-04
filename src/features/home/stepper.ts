// The home page's stepper: which of the six steps is shown. It never moves on by itself (owner,
// 2026-12-04: people did not see why it stopped under the focus, and Pause confused them): a step
// is picked with a click or a tap, the arrow keys on the list, or "Next step" on the stage. Pure,
// so the first render (prerendered) and the client's agree.

/** The step after `step`, from the last back to the first. */
export function nextStep(step: number, count: number): number {
  return count <= 0 ? 0 : (step + 1) % count
}

/** The step before `step`, from the first round to the last. */
export function previousStep(step: number, count: number): number {
  return count <= 0 ? 0 : (step - 1 + count) % count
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
  step: number,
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
