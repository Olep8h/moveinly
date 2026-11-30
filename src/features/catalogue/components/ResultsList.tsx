import { FitGroup } from './FitGroup'
import type { ReactNode } from 'react'
import type { PlaceList } from '../placeList'
import type { CatalogueCardView } from '../remote'

/** The list as groups, for up to `VIRTUAL_FROM` rows: fits, snug, unknown, the switch, then what does not fit. */
export function ResultsList(props: {
  list: PlaceList
  notFitting: CatalogueCardView[]
  showNotFitting: boolean
  toggle: ReactNode
  renderRow: (card: CatalogueCardView, index: number) => ReactNode
}) {
  let start = 0
  const groups = props.list.groups.map((group) => {
    const startIndex = start
    start += group.cards.length
    return (
      <FitGroup
        key={group.status}
        status={group.status}
        cards={group.cards}
        startIndex={startIndex}
        renderRow={props.renderRow}
      />
    )
  })
  return (
    <>
      {groups}
      {props.toggle}
      {props.showNotFitting && props.notFitting.length > 0 && (
        <FitGroup
          status="no"
          cards={props.notFitting}
          startIndex={start}
          renderRow={props.renderRow}
        />
      )}
    </>
  )
}
