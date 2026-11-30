import { m } from '#/paraglide/messages'

/** Rows of the final size while the first page loads, so the list does not jump when it comes. */
export function SkeletonRows() {
  return (
    <div
      aria-busy="true"
      aria-label={m.catalogue_loading()}
      className="flex flex-col"
    >
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="flex gap-3 p-2 motion-safe:animate-pulse"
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
