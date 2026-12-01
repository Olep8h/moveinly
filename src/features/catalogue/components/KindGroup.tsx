import { ChevronRight } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { KIND_GROUP_ICONS } from '../kindGroupIcons'
import { groupName, kindLabel } from '../kindGroups'
import type { KindGroupId } from '../kindGroups'
import type { CatalogSearch, CatalogueKind } from '../catalogSearch'

/**
 * One room of the kinds list: a heading whose button opens and closes the room's links (the
 * disclosure pattern: `aria-expanded`, `aria-controls`); a closed room's links are `hidden`, so
 * Tab goes over the headings and the links of open rooms only.
 */
export function KindGroup(props: {
  id: string
  group: KindGroupId
  kinds: readonly CatalogueKind[]
  kind: CatalogueKind
  /** The list's first room: no divider above it. */
  isFirst: boolean
  isOpen: boolean
  onToggle: () => void
  searchFor: (kind: CatalogueKind) => CatalogSearch
  onChoose?: () => void
}) {
  const Icon = KIND_GROUP_ICONS[props.group]
  const listId = `${props.id}-list`
  const countId = `${props.id}-count`
  return (
    <div
      className={cn(
        'flex flex-col gap-0.5',
        !props.isFirst && 'border-border border-t pt-2',
      )}
    >
      <h3>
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
          <span className="min-w-0 flex-1 truncate">
            {groupName(props.group)}
          </span>
          <span
            aria-hidden="true"
            className="text-muted-foreground text-xs font-normal tabular-nums"
          >
            {props.kinds.length}
          </span>
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
              props.isOpen && 'rotate-90',
            )}
          />
        </button>
      </h3>
      <span id={countId} hidden>
        {m.catalog_group_kinds({ count: props.kinds.length })}
      </span>
      <ul id={listId} hidden={!props.isOpen} aria-labelledby={props.id}>
        {props.kinds.map((kind) => {
          const isCurrent = kind === props.kind
          return (
            <li key={kind}>
              <Link
                to="/catalog"
                search={props.searchFor(kind)}
                // The router marks a link whose search is part of the address as current: the
                // default kind's (no `kind` in it) would be current on every kind. Only ours counts.
                activeOptions={{ exact: true }}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={props.onChoose}
                className={cn(
                  'focus-visible:ring-ring block rounded-md py-1 pr-2 pl-8 text-sm outline-none focus-visible:ring-2',
                  isCurrent
                    ? 'bg-secondary text-primary font-medium'
                    : 'text-foreground/80 hover:bg-accent hover:text-foreground',
                )}
              >
                {kindLabel(kind)}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
