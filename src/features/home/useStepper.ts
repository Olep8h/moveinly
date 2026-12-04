import { useState } from 'react'
import { nextStep, stepForKey, validStep } from './stepper'
import type { KeyboardEvent } from 'react'

/**
 * The step shown on the home page's stage: the first until the person picks another (a click or
 * tap, "Next step", or the arrow keys, Home and End on the list, which also move the focus to the
 * step they pick). Nothing moves on by itself.
 */
export function useStepper(count: number) {
  const [step, setStep] = useState(0)
  const pick = (next: number) => {
    if (validStep(next, count)) setStep(next)
  }

  return {
    step,
    pick,
    /** "Next step": the one after, from the last back to the first. */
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
