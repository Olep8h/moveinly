import { formatArea, formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { widthSlider } from '../templateForm'

const VIEW = { width: 360, height: 260, margin: 34 }

/**
 * The box as it will be, with its sides, and a slider that makes it wider or narrower while the
 * area stays. Without an area, only the frame: nothing jumps once it is typed.
 */
export function FlatPreview(props: {
  areaM2: number | null
  sides: { width: number; depth: number } | null
  /** Without it there is no slider: the box is only shown. */
  onWidth?: (mm: number) => void
}) {
  const { areaM2, sides, onWidth } = props
  const locale = getLocale()
  const metres = (mm: number) =>
    formatLength(mm, { unit: 'm', locale, withUnit: true })
  const scale =
    sides === null
      ? 0
      : Math.min(
          (VIEW.width - 2 * VIEW.margin) / sides.width,
          (VIEW.height - 2 * VIEW.margin) / sides.depth,
        )
  const width = (sides?.width ?? 0) * scale
  const depth = (sides?.depth ?? 0) * scale
  const x = (VIEW.width - width) / 2
  const y = (VIEW.height - depth) / 2
  const slider =
    areaM2 === null || sides === null ? null : widthSlider(areaM2, sides.width)
  return (
    <div className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <svg
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        aria-hidden="true"
        data-testid="flat-preview"
        className="bg-background w-full rounded-lg bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1px)] bg-size-[12px_12px]"
      >
        {sides === null ? (
          <text
            x={VIEW.width / 2}
            y={VIEW.height / 2}
            textAnchor="middle"
            className="fill-muted-foreground text-[13px]"
          >
            {m.template_preview_empty()}
          </text>
        ) : (
          <>
            <rect
              x={x}
              y={y}
              width={width}
              height={depth}
              strokeWidth={5}
              className="fill-card stroke-foreground/85"
            />
            <text
              x={VIEW.width / 2}
              y={y - 12}
              textAnchor="middle"
              className="fill-muted-foreground text-[13px] tabular-nums"
            >
              {metres(sides.width)}
            </text>
            <text
              x={x - 12}
              y={VIEW.height / 2}
              textAnchor="middle"
              transform={`rotate(-90 ${x - 12} ${VIEW.height / 2})`}
              className="fill-muted-foreground text-[13px] tabular-nums"
            >
              {metres(sides.depth)}
            </text>
            <text
              x={VIEW.width / 2}
              y={VIEW.height / 2 + 5}
              textAnchor="middle"
              className="fill-foreground text-[15px] font-semibold tabular-nums"
            >
              {formatArea(sides.width * sides.depth, locale)}
            </text>
          </>
        )}
      </svg>
      {onWidth && (
        <label className="flex flex-col gap-1 text-sm">
          {m.template_shape()}
          <input
            type="range"
            min={slider?.min ?? 0}
            max={slider?.max ?? 1}
            step={slider?.step ?? 1}
            value={slider?.value ?? 0}
            disabled={slider === null}
            aria-valuetext={
              sides === null
                ? undefined
                : m.template_shape_value({
                    width: metres(sides.width),
                    depth: metres(sides.depth),
                  })
            }
            onChange={(event) => onWidth(Number(event.currentTarget.value))}
            className="accent-primary w-full"
          />
        </label>
      )}
    </div>
  )
}
