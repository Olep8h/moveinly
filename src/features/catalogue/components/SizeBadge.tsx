import { m } from '#/paraglide/messages'
import { cardSides } from '../cardSides'
import { sizeText } from '../cardText'
import type { CatalogueCardView } from '../remote'

/** The footprint's box in the 28 × 16 glyph, in proportion (a side not stated draws as square). */
function glyphBox(width: number | null, depth: number | null) {
  const w = width ?? depth ?? 1000
  const d = depth ?? width ?? 1000
  const scale = Math.min(26 / w, 14 / d)
  return {
    width: Math.max(6, Math.round(w * scale)),
    height: Math.max(4, Math.round(d * scale)),
  }
}

/** The product's size on its photo, with a small footprint: the first thing a planner looks for. */
export function SizeBadge(props: {
  card: Pick<CatalogueCardView, 'width' | 'depth' | 'height'>
}) {
  const sides = cardSides(props.card)
  const box = glyphBox(sides.width, sides.depth)
  // No footprint to draw when the shop states neither side: the text says so.
  const hasFootprint = sides.width !== null || sides.depth !== null
  return (
    <p className="bg-card absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs tabular-nums">
      {hasFootprint ? (
        <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true">
          <rect
            x={1}
            y={(16 - box.height) / 2}
            width={box.width}
            height={box.height}
            rx={2}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={1.4}
          />
        </svg>
      ) : null}
      <span className="sr-only">{m.catalog_size()} </span>
      {sizeText(props.card)}
    </p>
  )
}
