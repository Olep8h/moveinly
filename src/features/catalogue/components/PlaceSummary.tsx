import { m } from '#/paraglide/messages'
import type { PlaceLimits } from '#/domain'

/** How much room the place has, side by side: what every status below is measured against. */
export function PlaceSummary({ limits }: { limits: PlaceLimits | null }) {
  const tiles = [
    { label: m.catalogue_place_width(), mm: limits?.maxWidth },
    { label: m.catalogue_place_depth(), mm: limits?.maxDepth },
    { label: m.catalogue_place_height(), mm: limits?.maxHeight },
  ]
  return (
    <dl
      aria-label={m.catalogue_place_label()}
      className="grid grid-cols-3 gap-2"
    >
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="bg-accent flex flex-col gap-0.5 rounded-lg px-2.5 py-2"
        >
          <dt className="text-muted-foreground text-[11px]">{tile.label}</dt>
          <dd className="text-sm font-medium tabular-nums">
            {tile.mm === undefined
              ? m.catalogue_place_any()
              : m.catalogue_place_up_to({ cm: Math.floor(tile.mm / 10) })}
          </dd>
        </div>
      ))}
    </dl>
  )
}
