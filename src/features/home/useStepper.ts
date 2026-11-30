import { useEffect, useState, useSyncExternalStore } from 'react'
import { pickStep, startStepper, stopStepper, tickStepper } from './stepper'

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
 * a step or reaches the list, and never under reduced motion.
 */
export function useStepper(count: number, intervalMs = 4000) {
  const [state, setState] = useState(() => startStepper(false))
  const prefersLessMotion = usePrefersLessMotion()
  const isRunning = state.isRunning && !prefersLessMotion

  useEffect(() => {
    if (!isRunning) return
    const timer = window.setInterval(
      () => setState((before) => tickStepper(before, count)),
      intervalMs,
    )
    return () => window.clearInterval(timer)
  }, [isRunning, count, intervalMs])

  return {
    step: state.step,
    isRunning,
    pick: (step: number) => setState((before) => pickStep(before, step, count)),
    /** The focus reached the steps: it stays where it is. */
    stop: () => setState(stopStepper),
  }
}
