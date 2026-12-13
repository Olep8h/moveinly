import { useEffect, useState } from 'react'
import { rollAt, rolledMs } from './rolling'

interface Rolled {
  /** The numbers and `key` this state was made for. */
  target: string
  key: string
  shown: ReadonlyArray<number>
  from: ReadonlyArray<number>
  to: ReadonlyArray<number>
  rolling: boolean
}

function prefersLessMotion(): boolean {
  return (
    typeof window === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Numbers that roll to their new values when they change (A4: a sum, a budget), from wherever they
 * are shown at that moment. `key` names what the numbers are (for example their currencies): when it
 * changes, or the count of numbers does, the new numbers show at once; so does every change under
 * reduced motion. What a screen reader reads is the element's own text, so give it the final values
 * where it matters.
 */
export function useRolledValues(
  values: ReadonlyArray<number>,
  key: string,
): ReadonlyArray<number> {
  const target = `${key}|${values.join(',')}`
  const [state, setState] = useState<Rolled>(() => ({
    target,
    key,
    shown: values,
    from: values,
    to: values,
    rolling: false,
  }))

  if (state.target !== target) {
    // Adjusted while rendering (React's way for state that follows a prop), so the frame that
    // brings the new numbers still shows the old ones, and the roll starts from them.
    const rolls =
      state.key === key &&
      state.shown.length === values.length &&
      !prefersLessMotion()
    setState({
      target,
      key,
      shown: rolls ? state.shown : values,
      from: state.shown,
      to: values,
      rolling: rolls,
    })
  }

  const { rolling, from, to } = state
  useEffect(() => {
    if (!rolling) return
    let frame = 0
    let last: number | null = null
    let elapsed = 0
    const tick = (now: number) => {
      elapsed = rolledMs(elapsed, now - (last ?? now))
      last = now
      const { values: next, done } = rollAt(from, to, elapsed)
      setState((current) =>
        current.to === to
          ? { ...current, shown: next, rolling: !done }
          : current,
      )
      if (!done) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rolling, from, to])

  return state.target === target ? state.shown : values
}
