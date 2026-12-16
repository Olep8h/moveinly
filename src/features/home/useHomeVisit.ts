import { useEffect, useRef } from 'react'
import { noteStep } from '#/features/events/track'
import { FRESH_DEMO, demoVisitAfter } from './demoVisit'
import { HOME_STEPS } from './steps'
import type { StepPlayerState } from './autoplay/stepPlayer'

/** Counts a visit of the home page, and what the visitor got out of its demo (`demoVisit.ts`). */
export function useHomeVisit(player: StepPlayerState) {
  const demo = useRef(FRESH_DEMO)
  useEffect(() => noteStep('home_viewed'), [])
  useEffect(() => {
    demo.current = demoVisitAfter(demo.current, player, HOME_STEPS.length - 1)
    const { hasInteracted, completed } = demo.current
    // A page notes each once, so saying it again changes nothing.
    if (hasInteracted) noteStep('home_demo_interacted')
    if (completed) noteStep('home_demo_completed', completed)
  }, [player])
}
