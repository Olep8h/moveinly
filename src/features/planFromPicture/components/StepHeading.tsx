import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * The heading of a step. When the page moves on to a step, the focus goes to its heading, so a
 * screen reader reads where the person is now and the keyboard starts there.
 */
export function StepHeading(props: { focus: boolean; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (props.focus) ref.current?.focus({ preventScroll: false })
    // Only when the step appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className="text-2xl font-semibold tracking-tight outline-none"
    >
      {props.children}
    </h1>
  )
}
