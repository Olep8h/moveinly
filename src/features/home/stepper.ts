// The home page's stepper: which of the steps is shown, and whether it still moves on by itself.
// It stops once the person picks a step or reaches the list (until they press Play), waits while
// the pointer is over the stage or the list or the focus is inside them (WCAG 2.2.2), and never
// moves under reduced motion. Pure, so the first render (prerendered) and the client's agree.

export interface StepperState {
  /** The step shown, from 0. */
  step: number
  /** Whether it moves on by itself: false once paused, picked or reached. */
  isRunning: boolean
  /** The pointer is over the stage or the list: it waits. */
  isPointerOver: boolean
  /** The focus is inside the stage: it waits. */
  isFocusInside: boolean
}

/** What makes it wait for a while: the pointer over it, or the focus inside it. */
export type StepperHold = 'pointer' | 'focus'

/** The step after `step`, from the last back to the first. */
export function nextStep(step: number, count: number): number {
  return count <= 0 ? 0 : (step + 1) % count
}

/** The first step; running unless the person asked for less motion. */
export function startStepper(prefersLessMotion: boolean): StepperState {
  return {
    step: 0,
    isRunning: !prefersLessMotion,
    isPointerOver: false,
    isFocusInside: false,
  }
}

/** Whether it moves on now: running, and nothing holds it. */
export function isMoving(state: StepperState): boolean {
  return state.isRunning && !state.isPointerOver && !state.isFocusInside
}

/** One beat of the timer: the next step while it moves. */
export function tickStepper(state: StepperState, count: number): StepperState {
  return isMoving(state)
    ? { ...state, step: nextStep(state.step, count) }
    : state
}

/** The person picked a step: it is shown, and nothing moves on by itself any more. */
export function pickStep(
  state: StepperState,
  step: number,
  count: number,
): StepperState {
  const isStep = Number.isInteger(step) && step >= 0 && step < count
  return { ...state, step: isStep ? step : state.step, isRunning: false }
}

/** The person reached the steps (the focus is on one): it stays where it is. */
export function stopStepper(state: StepperState): StepperState {
  return state.isRunning ? { ...state, isRunning: false } : state
}

/** The pointer came over (or left), the focus came in (or went out): it waits while either is there. */
export function holdStepper(
  state: StepperState,
  hold: StepperHold,
  isOn: boolean,
): StepperState {
  const key = hold === 'pointer' ? 'isPointerOver' : 'isFocusInside'
  return state[key] === isOn ? state : { ...state, [key]: isOn }
}

/** The Pause / Play button: pauses a running stepper, plays a stopped one on from the step shown. */
export function toggleStepper(state: StepperState): StepperState {
  return { ...state, isRunning: !state.isRunning }
}
