import { mmToPx } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import { tapeLength } from './tapeText'
import { useTapeReading } from './useTapeReading'

/** Half the length of the tick at each end of the tape, px. */
const TICK = 6

/** The tape over the plan: a line with a tick at each end and its length in the middle. */
export function TapeOverlay() {
  const reading = useTapeReading()
  const start = useEditor((state) => state.tape?.a ?? null)
  const viewport = useEditor((state) => state.viewport)
  if (!reading && start === null) return null
  // The first end is put and the pointer has not moved yet: a tape of no length, so a tick.
  const a = mmToPx(reading?.a ?? start ?? { x: 0, y: 0 }, viewport)
  const b = reading ? mmToPx(reading.b, viewport) : a
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  // Square to the tape, for its ticks.
  const across =
    length === 0
      ? { x: 0, y: TICK }
      : { x: (-(b.y - a.y) / length) * TICK, y: ((b.x - a.x) / length) * TICK }
  return (
    <div
      aria-hidden="true"
      className="text-primary pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg className="absolute inset-0 size-full">
        <g stroke="var(--card)" strokeWidth={5} strokeLinecap="round">
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        </g>
        <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          {[a, b].map((end, index) => (
            <line
              key={index}
              x1={end.x - across.x}
              y1={end.y - across.y}
              x2={end.x + across.x}
              y2={end.y + across.y}
            />
          ))}
        </g>
      </svg>
      {reading && (
        <span
          data-testid="tape-length"
          className="bg-primary text-primary-foreground absolute -translate-x-1/2 -translate-y-[calc(100%+0.5rem)] rounded-sm px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums shadow-sm"
          style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}
        >
          {tapeLength(reading.distance, getLocale())}
        </span>
      )}
    </div>
  )
}
