import { m } from '#/paraglide/messages'
import { skeletonRowCount } from '../skeletonRows'
import { useViewportHeight } from '../useViewportHeight'

/**
 * Rows of the final size while the first page loads, so the list does not jump when it comes:
 * as many as fill the window, at least eight. `rowPx` is the height of the list's real row.
 */
export function SkeletonRows({ rowPx }: { rowPx: number }) {
  const count = skeletonRowCount(useViewportHeight(), rowPx)
  return (
    <div
      aria-busy="true"
      aria-label={m.catalogue_loading()}
      className="flex flex-col"
    >
      {Array.from({ length: count }, (_, row) => (
        <div
          key={row}
          aria-hidden="true"
          data-testid="skeleton-row"
          style={{ height: rowPx }}
          className="flex shrink-0 gap-3 overflow-hidden p-2 motion-safe:animate-pulse"
        >
          <div className="bg-accent aspect-square w-24 shrink-0 rounded-lg" />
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
