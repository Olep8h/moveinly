import type { ReactNode } from 'react'

/** A cell of the owner's tables: a block of a card under 768 px, a table cell above. */
export const CELL =
  'block px-4 py-1.5 align-top md:table-cell md:py-3.5 md:border-b md:border-border'

/** The column's name over a cell on a narrow screen, where the header row is hidden (and read anyway). */
export function CellLabel(props: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="text-muted-foreground block text-xs font-medium md:hidden"
    >
      {props.children}
    </span>
  )
}
