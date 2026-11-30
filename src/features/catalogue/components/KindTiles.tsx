import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { PRIMARY_KINDS, kindGlyph, kindLabel, tileKinds } from '../kindTiles'
import type { CatalogueKind } from '../catalogSearch'

/** One kind's footprint, in proportion: what the tile is about at a glance. */
function KindGlyph(props: { kind: CatalogueKind }) {
  const glyph = kindGlyph(props.kind)
  return (
    <svg width="40" height="24" viewBox="0 0 40 24" aria-hidden="true">
      <rect
        x={2}
        y={(24 - glyph.height) / 2}
        width={glyph.width}
        height={glyph.height}
        rx={glyph.isRound ? Math.min(glyph.width, glyph.height) / 2 : 3}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
      />
    </svg>
  )
}

/** "What are you furnishing?": the kinds as tiles, the usual ones first; one is always chosen. */
export function KindTiles(props: {
  headingId: string
  kind: CatalogueKind
  onChoose: (kind: CatalogueKind) => void
  showAll: boolean
  onToggleAll: () => void
}) {
  const kinds = tileKinds(props.kind, props.showAll)
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-labelledby={props.headingId}
        className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3"
      >
        {kinds.map((kind) => {
          const isOn = kind === props.kind
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={isOn}
              onClick={() => {
                if (!isOn) props.onChoose(kind)
              }}
              className={cn(
                'focus-visible:ring-ring flex flex-col items-start gap-4 rounded-xl border p-3.5 text-left outline-none focus-visible:ring-2 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5',
                isOn
                  ? 'border-primary bg-secondary text-primary'
                  : 'bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <KindGlyph kind={kind} />
              <span className="text-foreground text-sm font-medium">
                {kindLabel(kind)}
              </span>
            </button>
          )
        })}
      </div>
      {PRIMARY_KINDS.includes(props.kind) && (
        <button
          type="button"
          aria-expanded={props.showAll}
          onClick={props.onToggleAll}
          className="text-primary focus-visible:ring-ring self-start rounded-sm text-sm font-medium outline-none hover:underline focus-visible:ring-2"
        >
          {props.showAll ? m.catalog_fewer_kinds() : m.catalog_more_kinds()}
        </button>
      )}
    </div>
  )
}
