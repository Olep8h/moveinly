import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { KIND_GROUPS, groupName, kindLabel } from '../kindGroups'
import type { CatalogSearch, CatalogueKind } from '../catalogSearch'

/**
 * The page's kinds as a text list grouped by room (mockup B): each a link that keeps the sort
 * and the filters; the kind shown is the current page.
 */
export function KindList(props: {
  kind: CatalogueKind
  searchFor: (kind: CatalogueKind) => CatalogSearch
  /** A kind was chosen (the narrow screen's sheet closes). */
  onChoose?: () => void
}) {
  const headingId = useId()
  return (
    <nav aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-sm font-semibold">
        {m.catalog_kind_nav()}
      </h2>
      {KIND_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          <h3
            id={`${headingId}-${group.id}`}
            className="text-muted-foreground px-2 text-xs font-medium"
          >
            {groupName(group.id)}
          </h3>
          <ul aria-labelledby={`${headingId}-${group.id}`}>
            {group.kinds.map((kind) => {
              const isCurrent = kind === props.kind
              return (
                <li key={kind}>
                  <Link
                    to="/catalog"
                    search={props.searchFor(kind)}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={props.onChoose}
                    className={cn(
                      'focus-visible:ring-ring block rounded-md px-2 py-1 text-sm outline-none focus-visible:ring-2',
                      isCurrent
                        ? 'bg-secondary text-primary font-medium'
                        : 'hover:bg-accent',
                    )}
                  >
                    {kindLabel(kind)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
