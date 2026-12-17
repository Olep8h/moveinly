import { useId } from 'react'
import type { ReactNode } from 'react'

/** A section of the page under its own heading. */
export function PageSection(props: { heading: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2
        id={id}
        className="text-2xl font-semibold tracking-tight text-balance"
      >
        {props.heading}
      </h2>
      {props.children}
    </section>
  )
}
