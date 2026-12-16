import { useEffect, useRef, useState } from 'react'
import { stageNeedsScroll } from './stageInView'

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * After a step is picked from the list with a click or a tap (not a key: the focus stays on it),
 * brings the stage into sight when it stands over the steps (a narrow screen) and is not all on the
 * screen (mobile audit, finding 4; owner's answer 7): smoothly, at once under reduced motion.
 */
export function useStageReveal() {
  const stageRef = useRef<HTMLElement>(null)
  /** The list of steps itself: on one column the section around it has no box of its own. */
  const stepsRef = useRef<HTMLOListElement>(null)
  // Grows with every tap on a step, also on the one already shown. The tap sets the step in the
  // same render, so the effect runs once the picked step is drawn (its picture may change the
  // stage's height); nothing else (the keys, "Next step") scrolls.
  const [asked, setAsked] = useState(0)
  useEffect(() => {
    if (asked === 0) return
    const stage = stageRef.current
    const steps = stepsRef.current
    if (!stage || !steps) return
    const box = stage.getBoundingClientRect()
    if (
      !stageNeedsScroll(box, steps.getBoundingClientRect(), window.innerHeight)
    )
      return
    stage.scrollIntoView({
      block: 'nearest',
      behavior: reducedMotion() ? 'instant' : 'smooth',
    })
  }, [asked])
  return {
    stageRef,
    stepsRef,
    /** Asks for the stage to be brought into sight once the picked step is shown. */
    askReveal: () => setAsked((n) => n + 1),
  }
}
