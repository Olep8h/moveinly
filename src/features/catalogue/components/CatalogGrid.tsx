import { useEffect, useRef } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { GAP_PX, cardsOfRow, needsMore } from '../catalogGrid'
import { useGridLayout } from '../useGridLayout'
import type { ReactNode } from 'react'
import type { CatalogueCardView } from '../remote'

/** The card's text under its square photo, in CSS pixels (see `ProductCard`). */
const CARD_TEXT_PX = 148

/**
 * The page's cards in rows, only the rows near the screen in the page (the window scrolls).
 * The next page is asked for when the sixth card from the end is on screen.
 */
export function CatalogGrid(props: {
  cards: CatalogueCardView[]
  hasMore: boolean
  onMore: () => void
  renderCard: (card: CatalogueCardView, index: number) => ReactNode
}) {
  const { cards, hasMore, onMore } = props
  const ref = useRef<HTMLDivElement>(null)
  const { columns, width, top } = useGridLayout(ref)
  const cardWidth = (width - GAP_PX * (columns - 1)) / columns
  const rowCount = Math.ceil(cards.length / columns)
  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => Math.max(cardWidth, 0) + CARD_TEXT_PX + GAP_PX,
    overscan: 2,
    scrollMargin: top,
  })
  const rows = virtualizer.getVirtualItems()
  const lastRow = rows.at(-1)?.index ?? -1

  useEffect(() => {
    if (needsMore({ lastRow, columns, count: cards.length, hasMore })) onMore()
  }, [lastRow, columns, cards.length, hasMore, onMore])

  return (
    <div
      ref={ref}
      role="list"
      className="relative w-full"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {rows.map((row) => (
        <div
          key={row.key}
          role="presentation"
          data-index={row.index}
          ref={virtualizer.measureElement}
          className="absolute top-0 left-0 grid w-full"
          style={{
            transform: `translateY(${row.start - top}px)`,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            columnGap: GAP_PX,
            paddingBottom: GAP_PX,
          }}
        >
          {cardsOfRow(cards, row.index, columns).map((card, at) => (
            <div key={card.id} role="listitem">
              {props.renderCard(card, row.index * columns + at)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
