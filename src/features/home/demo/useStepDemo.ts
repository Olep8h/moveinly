import { useEffect, useEffectEvent, useState } from 'react'
import { DEMO_MAX_MS, homeDemos } from './stepDemo'

const prefersReducedMotion = () =>
  typeof window === 'undefined' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Plays a step's demo (`stepDemo.ts`) once, from when its picture is shown: `elapsed` runs from 0 to
 * `totalMs`. A click, a tap or a key anywhere ends it at once; `onStop` gets the time it stopped at
 * (`totalMs` when it played to its end), so the picture can hand over what it was showing.
 */
export function useStepDemo(
  id: string,
  totalMs: number,
  onStop: (atMs: number) => void,
) {
  const [isPlaying, setPlaying] = useState(
    () =>
      typeof window !== 'undefined' &&
      homeDemos.shouldPlay(id, prefersReducedMotion()),
  )
  const [elapsed, setElapsed] = useState(0)
  const stopped = useEffectEvent(onStop)
  const length = Math.min(totalMs, DEMO_MAX_MS)

  useEffect(() => {
    if (!isPlaying) return
    homeDemos.notePlayed(id)
    const started = performance.now()
    let at = 0
    let frame = 0
    const end = () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointerdown', end, true)
      removeEventListener('keydown', end, true)
      setPlaying(false)
      stopped(at)
    }
    const tick = (now: number) => {
      at = Math.min(now - started, length)
      setElapsed(at)
      if (at >= length) end()
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    addEventListener('pointerdown', end, true)
    addEventListener('keydown', end, true)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointerdown', end, true)
      removeEventListener('keydown', end, true)
    }
  }, [id, isPlaying, length])

  return {
    isPlaying,
    elapsed,
    /** Under reduced motion there is nothing to replay. */
    canReplay: !prefersReducedMotion(),
    replay() {
      setElapsed(0)
      setPlaying(true)
    },
  }
}
