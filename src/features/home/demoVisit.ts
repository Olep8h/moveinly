import type { StepPlayerState } from './autoplay/stepPlayer'

/** What the visitor has got out of the demo so far: the funnel counts each once a visit. */
export interface DemoVisit {
  hasInteracted: boolean
  /** How the demo came to its end the first time; null before that. */
  completed: 'played' | 'by-hand' | null
}

export const FRESH_DEMO: DemoVisit = { hasInteracted: false, completed: null }

/**
 * The demo has ended by itself when its last step's time is over, by hand as soon as the last step
 * is picked; what came first stays.
 */
export function demoVisitAfter(
  before: DemoVisit,
  { step, canToggle, isByHand }: StepPlayerState,
  lastStep: number,
): DemoVisit {
  const isAtEnd = step === lastStep && !canToggle
  return {
    hasInteracted: before.hasInteracted || isByHand,
    completed:
      before.completed ?? (isAtEnd ? (isByHand ? 'by-hand' : 'played') : null),
  }
}
