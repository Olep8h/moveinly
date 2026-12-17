import { useEffect, useRef } from 'react'
import { takeEarlyStep } from './earlyStep'

/** Once the page is alive: shows the step tapped before it was (`earlyStep.ts`), as that tap would. */
export function useEarlyStep(pick: (step: number) => void, reveal: () => void) {
  const answer = useRef(() => {})
  answer.current = () => {
    const step = takeEarlyStep()
    if (step === null) return
    pick(step)
    reveal()
  }
  useEffect(() => answer.current(), [])
}
