import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { isOnHandle, isOnToggle } from '../autoplay/demoTargets'
import { pressTakesOver } from '../autoplay/takeOver'
import { useDemoHold } from './demoHold'
import { DEMO_MAX_MS, homeDemos } from './stepDemo'

const prefersReducedMotion = () =>
  typeof window === 'undefined' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Plays a step's demo (`stepDemo.ts`) once, from when its picture is shown: `elapsed` runs from 0 to
 * `totalMs`, and stands while the steps are held (`DemoHold`: Pause, off the screen). A click, a tap
 * or a key anywhere ends it at once, but not a finger that scrolls the page, nor the Pause button;
 * `onStop` gets the time it stopped at (`totalMs` when it played to its end), so the picture can hand
 * over what it was showing.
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

  const at = useRef(0)
  const isHeld = useDemoHold()

  useEffect(() => {
    if (!isPlaying) return
    homeDemos.notePlayed(id)
    let frame = 0
    const end = () => {
      setPlaying(false)
      stopped(at.current)
    }
    const endUnlessToggle = (event: Event) => {
      if (!isOnToggle(event.target)) end()
    }
    const onPress = (event: PointerEvent) => {
      const { pointerType, target } = event
      if (pressTakesOver({ pointerType, onHandle: isOnHandle(target) }))
        endUnlessToggle(event)
    }
    if (!isHeld) {
      const started = performance.now() - at.current
      const tick = (now: number) => {
        at.current = Math.min(Math.max(now - started, 0), length)
        setElapsed(at.current)
        if (at.current >= length) end()
        else frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    addEventListener('pointerdown', onPress, true)
    addEventListener('click', endUnlessToggle, true)
    addEventListener('keydown', endUnlessToggle, true)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointerdown', onPress, true)
      removeEventListener('click', endUnlessToggle, true)
      removeEventListener('keydown', endUnlessToggle, true)
    }
  }, [id, isPlaying, isHeld, length])

  return {
    isPlaying,
    elapsed,
    /** Under reduced motion there is nothing to replay. */
    canReplay: !prefersReducedMotion(),
    replay() {
      at.current = 0
      setElapsed(0)
      setPlaying(true)
    },
  }
}
