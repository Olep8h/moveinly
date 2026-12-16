import { mmToPx } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'
import { CATCH_NAMES } from './catchNames'
import { useDrawnPoint } from './useDrawnPoint'

/**
 * While drawing: what the point at the pointer has caught, in a word beside it, with a ring
 * around the point, and a dashed line to the corner it is in line with. Never by colour alone.
 */
export function CatchLabel() {
  const drawn = useDrawnPoint()
  const viewport = useEditor((state) => state.viewport)
  if (!drawn?.caught) return null
  const { kind, from } = drawn.caught
  const at = mmToPx(drawn.point, viewport)
  const corner = from && mmToPx(from, viewport)
  return (
    <div
      aria-hidden="true"
      className="text-primary pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg className="absolute inset-0 size-full" stroke="currentColor">
        {corner && (
          <line
            x1={corner.x}
            y1={corner.y}
            x2={at.x}
            y2={at.y}
            strokeDasharray="5 4"
          />
        )}
        {kind !== 'straight' && kind !== 'square' && (
          <circle
            cx={at.x}
            cy={at.y}
            r={5}
            fill="var(--card)"
            strokeWidth={2}
          />
        )}
      </svg>
      <span
        data-testid="catch-label"
        className="bg-card text-foreground absolute rounded-sm border px-1.5 py-0.5 text-xs whitespace-nowrap shadow-sm"
        style={{ left: at.x + 14, top: at.y + 12 }}
      >
        {CATCH_NAMES[kind]()}
      </span>
    </div>
  )
}
