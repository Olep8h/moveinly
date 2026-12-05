import { useState } from 'react'
import { OVERVIEW, nextStep, stepForKey, validStep } from './stepper'
import type { Shown } from './stepper'
import type { KeyboardEvent } from 'react'

/**
 * What the home page's stage shows: the overview (H1) until the person picks a step (a click or
 * tap, "Start with step 1" or "Next step", or the arrow keys, Home and End on the list, which also
 * move the focus to the step they pick). Nothing moves on by itself.
 */
export function useStepper(count: number) {
  const [step, setStep] = useState<Shown>(OVERVIEW)
  const pick = (next: number) => {
    if (validStep(next, count)) setStep(next)
  }

  return {
    step,
    pick,
    /** "Next step": the one after, from the last back to the first; the first after the overview. */
    next: () => setStep((before) => nextStep(before, count)),
    /** On the list of steps: the arrows, Home and End pick a step and take the focus to it. */
    onListKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const target = stepForKey(event.key, step, count)
      if (target === null) return
      event.preventDefault()
      pick(target)
      Array.from(event.currentTarget.querySelectorAll('button'))
        .at(target)
        ?.focus()
    },
  }
}
