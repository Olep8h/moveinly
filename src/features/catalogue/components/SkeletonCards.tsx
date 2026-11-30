import { m } from '#/paraglide/messages'

const COUNT = 8

/** Cards of the final size while the first page loads, so nothing jumps when it comes. */
export function SkeletonCards() {
  return (
    <div
      role="status"
      aria-label={m.catalogue_loading()}
      className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5"
    >
      {Array.from({ length: COUNT }, (_, at) => (
        <div
          key={at}
          aria-hidden="true"
          className="bg-card flex flex-col overflow-hidden rounded-xl border"
        >
          <div className="bg-accent aspect-square" />
          <div className="flex flex-col gap-2 px-3.5 pt-3 pb-3.5">
            <div className="bg-accent h-4 w-3/4 rounded" />
            <div className="bg-accent h-3 w-1/3 rounded" />
            <div className="bg-accent mt-6 h-8 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}
