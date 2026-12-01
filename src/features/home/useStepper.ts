import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  holdStepper,
  isMoving,
  pickStep,
  startStepper,
  stopStepper,
  tickStepper,
  toggleStepper,
} from './stepper'
import type { FocusEvent } from 'react'
import type { StepperHold } from './stepper'

const LESS_MOTION = '(prefers-reduced-motion: reduce)'

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(LESS_MOTION)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * Whether the person asked for less motion. The prerendered page cannot know: it is false there
 * and in the first render in the browser, so the two agree.
 */
function usePrefersLessMotion(): boolean {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(LESS_MOTION).matches,
    () => false,
  )
}

/**
 * The step shown on the home page's stage. It moves on every `intervalMs` until the person picks
 * a step, reaches the list or presses Pause; it waits while the pointer is over the stage or the
 * list, or the focus is inside them; and never moves under reduced motion.
 */
export function useStepper(count: number, intervalMs = 4000) {
  const [state, setState] = useState(() => startStepper(false))
  const prefersLessMotion = usePrefersLessMotion()
  const isAdvancing = isMoving(state) && !prefersLessMotion

  useEffect(() => {
    if (!isAdvancing) return
    const timer = window.setInterval(
      () => setState((before) => tickStepper(before, count)),
      intervalMs,
    )
    return () => window.clearInterval(timer)
  }, [isAdvancing, count, intervalMs])

  const hold = (by: StepperHold, isOn: boolean) =>
    setState((before) => holdStepper(before, by, isOn))

  return {
    step: state.step,
    /** It moves on now (the bar fills). */
    isAdvancing,
    /** Whether it would move on by itself: Pause when true, Play when false. */
    isRunning: state.isRunning,
    /** Under reduced motion nothing moves, and there is nothing to pause. */
    canPause: !prefersLessMotion,
    pick: (step: number) => setState((before) => pickStep(before, step, count)),
    /** The focus reached the steps: it stays where it is. */
    stop: () => setState(stopStepper),
    /** The Pause / Play button. */
    toggle: () => setState(toggleStepper),
    /** Spread on the stage and the list: it waits while the pointer or the focus is there. */
    holdProps: {
      onPointerEnter: () => hold('pointer', true),
      onPointerLeave: () => hold('pointer', false),
      onFocus: () => hold('focus', true),
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          hold('focus', false)
      },
    },
  }
}
