import type { ReactNode } from 'react'

/**
 * Words for the way the screen is used (mobile audit, finding 18): `touch` on a touch screen
 * (`pointer: coarse`: fingers, no mouse), `other` with a mouse or a trackpad. CSS picks one, so a
 * server-rendered page is right from its first paint; the other is `display: none`, so it is not
 * read out either, also as part of a description (`aria-describedby`).
 */
export function ByPointer(props: { touch: ReactNode; other: ReactNode }) {
  return (
    <>
      <span className="pointer-coarse:hidden">{props.other}</span>
      <span className="pointer-coarse:inline hidden">{props.touch}</span>
    </>
  )
}
