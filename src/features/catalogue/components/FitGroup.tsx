import { useId } from 'react'
import { GroupHeading } from './GroupHeading'
import type { ReactNode } from 'react'
import type { FitStatus } from '#/domain'
import type { CatalogueCardView } from '../remote'

/** One status's products under its heading ("Snug · 1"). */
export function FitGroup(props: {
  status: FitStatus
  cards: CatalogueCardView[]
  /** The place of the group's first row in the whole list. */
  startIndex: number
  renderRow: (card: CatalogueCardView, index: number) => ReactNode
}) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <GroupHeading
        id={headingId}
        status={props.status}
        count={props.cards.length}
      />
      <div role="list" className="flex flex-col">
        {props.cards.map((card, at) =>
          props.renderRow(card, props.startIndex + at),
        )}
      </div>
    </section>
  )
}
