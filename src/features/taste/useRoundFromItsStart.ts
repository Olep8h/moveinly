import { useEffect, useRef } from 'react'

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Shows each step of the quiz from its start (owner, 2026-12-17): the buttons stand under the
 * photos, so on a phone "Next" and "Back" left the new step with its question above the screen.
 * Only when its start is out of sight; smoothly, at once under reduced motion. The focus stays on
 * the button pressed.
 */
export function useRoundFromItsStart(step: number) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    const round = ref.current
    if (!round || round.getBoundingClientRect().top >= 0) return
    round.scrollIntoView({
      block: 'start',
      behavior: reducedMotion() ? 'instant' : 'smooth',
    })
  }, [step])
  return ref
}
