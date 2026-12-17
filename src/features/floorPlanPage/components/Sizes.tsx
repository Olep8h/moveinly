import { Disclosure } from '#/components/disclosure/Disclosure'
import type { ReactNode } from 'react'

/** An example flat's sizes and what they say, folded under its drawing. */
export function Sizes(props: { of: string; children: ReactNode }) {
  return (
    <Disclosure
      look="inline"
      label={
        <>
          <span className="group-open/fold:hidden">Zobrazit rozměry</span>
          <span className="hidden group-open/fold:inline">Skrýt rozměry</span>
          <span className="sr-only"> {props.of}</span>
        </>
      }
    >
      {props.children}
    </Disclosure>
  )
}
