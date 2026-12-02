import { useEffect, useMemo, useRef } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { needsMore } from '../catalogRows'
import { useListTop } from '../useListTop'
import { useRovingFocus } from '../useRovingFocus'
import type { ReactNode } from 'react'
import type { CatalogueCardView } from '../remote'

/** A row's height before it is measured, in CSS pixels. */
/** The height of a row of `/catalog`, also its skeleton's. */
export const CATALOG_ROW_PX = 120

/**
 * The page's products as rows, only those near the screen (the window scrolls), with one tab
 * stop and the arrows between rows. The next page is asked for when the sixth row from the end
 * is on screen.
 */
export function CatalogRows(props: {
  cards: CatalogueCardView[]
  hasMore: boolean
  onMore: () => void
  renderRow: (
    card: CatalogueCardView,
    index: number,
    tabIndex: number,
  ) => ReactNode
}) {
  const { cards, hasMore, onMore } = props
  const ref = useRef<HTMLDivElement>(null)
  const top = useListTop(ref)
  const ids = useMemo(() => cards.map((card) => card.id), [cards])
  const roving = useRovingFocus(ids)
  const virtualizer = useWindowVirtualizer({
    count: cards.length,
    estimateSize: () => CATALOG_ROW_PX,
    getItemKey: (at) => cards[at].id,
    overscan: 4,
    scrollMargin: top,
  })
  const rows = virtualizer.getVirtualItems()
  const lastRow = rows.at(-1)?.index ?? -1

  useEffect(() => {
    if (needsMore({ lastRow, count: cards.length, hasMore })) onMore()
  }, [lastRow, cards.length, hasMore, onMore])

  return (
    <div
      ref={ref}
      role="list"
      className="relative w-full"
      style={{ height: virtualizer.getTotalSize() }}
      {...roving.listProps}
    >
      {rows.map((row) => {
        const card = cards[row.index]
        return (
          <div
            key={row.key}
            data-index={row.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{ transform: `translateY(${row.start - top}px)` }}
          >
            {props.renderRow(card, row.index, roving.tabIndexOf(card.id))}
          </div>
        )
      })}
    </div>
  )
}
