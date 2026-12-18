import { useState } from 'react'
import {
  clearStep,
  nextStep,
  previousStep,
  startRun,
  startRunAfterFirstRound,
  togglePick,
} from './quizRun'

/** One attempt at the quiz, held in the page only. `refusedPick` is set by one pick too many until the next one. */
export function useQuizRun(firstRound: readonly string[] | null = null) {
  const [run, setRun] = useState(() =>
    firstRound === null
      ? startRun(Math.random)
      : startRunAfterFirstRound(Math.random, firstRound),
  )
  const [refusedPick, setRefusedPick] = useState(false)

  const toggle = (id: string) => {
    const next = togglePick(run, id)
    if (next === 'too-many') {
      setRefusedPick(true)
      return
    }
    setRefusedPick(false)
    setRun(next)
  }

  return {
    run,
    refusedPick,
    toggle,
    next: () => {
      setRefusedPick(false)
      setRun(nextStep)
    },
    /** "None of these": the step is left without a pick; gives the attempt as it is then. */
    none: () => {
      const cleared = clearStep(run)
      setRefusedPick(false)
      setRun(nextStep(cleared, true))
      return cleared
    },
    back: () => {
      setRefusedPick(false)
      setRun(previousStep)
    },
    restart: () => {
      setRefusedPick(false)
      setRun(startRun(Math.random))
    },
  }
}
