// The home page's stepper: which of the steps is shown, and whether it still moves on by itself.
// It stops for good once the person picks a step or reaches the list, and never moves under
// reduced motion. Pure, so the first render (prerendered) and the client's agree.

export interface StepperState {
  /** The step shown, from 0. */
  step: number
  /** Whether it moves on by itself. */
  isRunning: boolean
}

/** The step after `step`, from the last back to the first. */
export function nextStep(step: number, count: number): number {
  return count <= 0 ? 0 : (step + 1) % count
}

/** The first step; running unless the person asked for less motion. */
export function startStepper(prefersLessMotion: boolean): StepperState {
  return { step: 0, isRunning: !prefersLessMotion }
}

/** One beat of the timer: the next step while it runs. */
export function tickStepper(state: StepperState, count: number): StepperState {
  return state.isRunning
    ? { step: nextStep(state.step, count), isRunning: true }
    : state
}

/** The person picked a step: it is shown, and nothing moves on by itself any more. */
export function pickStep(
  state: StepperState,
  step: number,
  count: number,
): StepperState {
  const isStep = Number.isInteger(step) && step >= 0 && step < count
  return { step: isStep ? step : state.step, isRunning: false }
}

/** The person reached the steps (the focus is on one): it stays where it is. */
export function stopStepper(state: StepperState): StepperState {
  return state.isRunning ? { ...state, isRunning: false } : state
}
