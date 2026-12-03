import { Link } from '@tanstack/react-router'
import { RoomGroup } from '#/components/groups/RoomGroup'
import { cn } from '#/lib/utils'
import { kindLabel } from '../kindGroups'
import type { KindGroupId } from '../kindGroups'
import type { CatalogSearch, CatalogueKind } from '../catalogSearch'

/** One room of the kinds list (`RoomGroup`, shared with the editor's furniture list): its kinds as links. */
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
  return (
    <RoomGroup
      id={props.id}
      room={props.group}
      count={props.kinds.length}
      isFirst={props.isFirst}
      isOpen={props.isOpen}
      onToggle={props.onToggle}
      heading="h3"
    >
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
    </RoomGroup>
  )
}
