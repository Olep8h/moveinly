import { useVirtualizer } from '@tanstack/react-virtual'
import { GroupHeading } from './GroupHeading'
import type { ReactNode, RefObject } from 'react'
import type { FinderEntry } from '../finderEntries'
import type { CatalogueCardView } from '../remote'

/** The height of a row of the finder's list, also its skeleton's. */
export const FINDER_ROW_PX = 124
const HEADING_PX = 36

const keyOf = (entry: FinderEntry): string =>
  entry.type === 'row'
    ? entry.card.id
    : entry.type === 'heading'
      ? `heading:${entry.status}`
      : 'toggle'

/** The list as lines, only those near the screen in the page: for long lists (more than `VIRTUAL_FROM` rows). */
export function VirtualResults(props: {
  entries: FinderEntry[]
  scrollRef: RefObject<HTMLElement | null>
  toggle: ReactNode
  renderRow: (
    card: CatalogueCardView,
    index: number,
    isListItem: boolean,
  ) => ReactNode
}) {
  const { entries } = props
  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => props.scrollRef.current,
    estimateSize: (at) =>
      entries[at].type === 'row' ? FINDER_ROW_PX : HEADING_PX,
    getItemKey: (at) => keyOf(entries[at]),
    overscan: 6,
  })
  return (
    <div
      role="list"
      className="relative"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((line) => {
        const entry = entries[line.index]
        return (
          <div
            key={line.key}
            role="listitem"
            data-index={line.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 flex w-full flex-col"
            style={{ transform: `translateY(${line.start}px)` }}
          >
            {entry.type === 'row' ? (
              props.renderRow(entry.card, entry.index, false)
            ) : entry.type === 'heading' ? (
              <GroupHeading status={entry.status} count={entry.count} />
            ) : (
              props.toggle
            )}
          </div>
        )
      })}
    </div>
  )
}
