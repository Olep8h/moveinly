import { useState } from 'react'
import { nextRound, previousRound, startRun, togglePick } from './quizRun'

/** One attempt at the quiz, held in the page only. `refusedPick` is set by a third pick until the next one. */
export function useQuizRun() {
  const [run, setRun] = useState(() => startRun(Math.random))
  const [refusedPick, setRefusedPick] = useState(false)

  const toggle = (photoId: string) => {
    const next = togglePick(run, photoId)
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
      setRun(nextRound)
    },
    back: () => {
      setRefusedPick(false)
      setRun(previousRound)
    },
    restart: () => {
      setRefusedPick(false)
      setRun(startRun(Math.random))
    },
  }
}
