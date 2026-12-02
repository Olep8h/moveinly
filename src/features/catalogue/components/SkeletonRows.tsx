import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { skeletonRowCount } from '../skeletonRows'
import { useViewportHeight } from '../useViewportHeight'

/**
 * The shape of each list's real row (measured 2026-12-02 with a one-line name): `/catalog`'s
 * `CatalogRow` (`p-3`, a 80 / 112 px photo, 142 px on a phone, 138 px from `sm`) and the finder's
 * `ProductRow` (`p-2`, a 96 px photo, 132 px). The count uses the larger height of each.
 */
const VARIANTS = {
  page: {
    rowPx: 138,
    row: 'h-[142px] gap-4 rounded-xl border border-transparent p-3 sm:h-[138px]',
    photo: 'w-20 sm:w-28',
  },
  panel: {
    rowPx: 132,
    row: 'h-[132px] gap-3 rounded-xl p-2',
    photo: 'w-24',
  },
} as const

/**
 * Rows of the final shape while the first page loads, so the list does not jump when it comes:
 * as many as fill the window, at least eight. In the finder's panel they are cut at its bottom
 * (no scroll bar that would go when the results come).
 */
export function SkeletonRows({ variant }: { variant: 'page' | 'panel' }) {
  const shape = VARIANTS[variant]
  const count = skeletonRowCount(useViewportHeight(), shape.rowPx)
  return (
    <div
      aria-busy="true"
      aria-label={m.catalogue_loading()}
      className={cn(
        'flex flex-col',
        variant === 'panel' && 'h-full overflow-hidden',
      )}
    >
      {Array.from({ length: count }, (_, row) => (
        <div
          key={row}
          aria-hidden="true"
          data-testid="skeleton-row"
          className={cn(
            'flex shrink-0 overflow-hidden motion-safe:animate-pulse',
            shape.row,
          )}
        >
          <div
            className={cn(
              'bg-accent aspect-square shrink-0 self-start rounded-lg',
              shape.photo,
            )}
          />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <div className="bg-accent h-3.5 w-3/4 rounded" />
            <div className="bg-accent h-3 w-1/2 rounded" />
            <div className="bg-accent mt-2 h-1.5 w-full rounded-full" />
            <div className="bg-accent h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  )
}
