import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { KIND_GROUPS } from '../kindGroups'
import { useCurrentKindInView } from '../useCurrentKindInView'
import { KindGroup } from './KindGroup'
import type { KindGroupId } from '../kindGroups'
import type { CatalogSearch, CatalogueKind } from '../catalogSearch'

/**
 * The page's kinds as a text list grouped by room (mockup B), each room open or closed (only the
 * current kind's on a first visit, `useKindGroups`): each kind a link that keeps the sort and the
 * filters; the kind shown is the current page and is scrolled into the sidebar's view.
 */
export function KindList(props: {
  kind: CatalogueKind
  searchFor: (kind: CatalogueKind) => CatalogSearch
  openGroups: readonly KindGroupId[]
  onToggleGroup: (group: KindGroupId) => void
  /** The filters are shown under the list (signed in). */
  hasFilters: boolean
  /** A kind was chosen (the narrow screen's sheet closes). */
  onChoose?: () => void
}) {
  const headingId = useId()
  const ref = useCurrentKindInView<HTMLElement>(props.kind, props.hasFilters)
  return (
    <nav ref={ref} aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-sm font-semibold">
        {m.catalog_kind_nav()}
      </h2>
      {KIND_GROUPS.map((group, index) => (
        <KindGroup
          key={group.id}
          id={`${headingId}-${group.id}`}
          group={group.id}
          kinds={group.kinds}
          kind={props.kind}
          isFirst={index === 0}
          isOpen={props.openGroups.includes(group.id)}
          onToggle={() => props.onToggleGroup(group.id)}
          searchFor={props.searchFor}
          onChoose={props.onChoose}
        />
      ))}
    </nav>
  )
}
