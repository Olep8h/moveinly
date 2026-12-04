import { useId } from 'react'
import { ChevronRight } from 'lucide-react'
import { m } from '#/paraglide/messages'
import { ItemMoreFields } from './ItemMoreFields'
import { useItemMore } from './useItemMore'
import type { Item } from '#/domain'

/**
 * The fields most items never need, folded under "More": shape, height above the floor, room
 * under it, lining up with another piece, warnings. Folded, the title line says what is unusual.
 */
export function ItemMore({ item }: { item: Item }) {
  const more = useItemMore(item)
  const contentId = useId()
  const summaryId = useId()
  const hasSummary = !more.isOpen && more.summary !== ''
  return (
    <section className="-mx-2 flex flex-col border-t pt-1">
      <button
        type="button"
        data-testid="item-more"
        aria-expanded={more.isOpen}
        aria-controls={contentId}
        // Named "More" alone; what is unusual under it is read as its description.
        aria-label={m.editor_more()}
        aria-describedby={hasSummary ? summaryId : undefined}
        className="hover:bg-accent focus-visible:ring-ring flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs font-medium outline-none focus-visible:ring-2"
        onClick={more.toggle}
      >
        <ChevronRight
          aria-hidden="true"
          className={`text-muted-foreground size-3.5 shrink-0 transition-transform duration-(--duration-base) motion-reduce:transition-none ${more.isOpen ? 'rotate-90' : ''}`}
        />
        <span className="shrink-0">{m.editor_more()}</span>
        {hasSummary && (
          <span
            id={summaryId}
            data-testid="item-more-summary"
            className="text-muted-foreground min-w-0 truncate font-normal"
          >
            {more.summary}
          </span>
        )}
      </button>
      <div
        id={contentId}
        hidden={!more.isOpen}
        className="flex flex-col gap-2 px-2 pt-1"
      >
        <ItemMoreFields item={item} />
      </div>
    </section>
  )
}
