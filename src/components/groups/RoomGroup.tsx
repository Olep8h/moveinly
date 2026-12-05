import { ChevronRight } from 'lucide-react'
import { CATEGORY_ICONS } from '#/features/editor/items/categoryIcons'
import { ITEM_CATEGORIES } from '#/features/editor/items/catalogue'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ItemCategory } from '#/features/editor/items/catalogue'
import type { ReactNode } from 'react'

/**
 * One room of a furniture list (the editor's "Furniture" tab, the kinds on `/catalog`): a heading
 * whose button opens and closes the room's list (the disclosure pattern: `aria-expanded`,
 * `aria-controls`, the count as its description); a closed room's list is `hidden`, so Tab goes
 * over the headings and the entries of open rooms only. A line divides it from the room above.
 */
export function RoomGroup(props: {
  id: string
  room: ItemCategory
  count: number
  /** The list's first room: no divider above it. */
  isFirst: boolean
  isOpen: boolean
  onToggle: () => void
  heading: 'h2' | 'h3'
  headingClassName?: string
  listClassName?: string
  /** The room's entries, as `li` elements. */
  children: ReactNode
}) {
  const Icon = CATEGORY_ICONS[props.room]
  const Heading = props.heading
  const listId = `${props.id}-list`
  const countId = `${props.id}-count`
  const name =
    ITEM_CATEGORIES.find((category) => category.id === props.room)?.label() ??
    props.room
  return (
    <div
      className={cn(
        'flex flex-col gap-0.5',
        !props.isFirst && 'border-border border-t pt-2',
      )}
    >
      <Heading className={props.headingClassName}>
        <button
          type="button"
          id={props.id}
          aria-expanded={props.isOpen}
          aria-controls={listId}
          aria-describedby={countId}
          onClick={props.onToggle}
          className="hover:bg-accent focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm font-semibold outline-none focus-visible:ring-2"
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span
            aria-hidden="true"
            className="text-muted-foreground text-xs font-normal tabular-nums"
          >
            {props.count}
          </span>
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform duration-(--duration-base) motion-reduce:transition-none',
              props.isOpen && 'rotate-90',
            )}
          />
        </button>
      </Heading>
      <span id={countId} hidden>
        {m.catalog_group_kinds({ count: props.count })}
      </span>
      <ul
        id={listId}
        hidden={!props.isOpen}
        aria-labelledby={props.id}
        className={props.listClassName}
      >
        {props.children}
      </ul>
    </div>
  )
}
