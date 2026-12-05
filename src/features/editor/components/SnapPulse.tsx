import { mmToPx } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * A3: the side of the piece being dragged that has just caught a wall, a corner or a neighbour
 * shows a brief pulse (`animate-snap-pulse`, `--duration-slow`), then goes. Only a cue: hidden from screen
 * readers, and not shown at all under reduced motion (the alignment lines still are).
 */
export function SnapPulse() {
  const pulse = useEditor((state) => state.snapPulse)
  const viewport = useEditor((state) => state.viewport)
  if (!pulse) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
    >
      {pulse.sides.map(([from, to]) => {
        const a = mmToPx(from, viewport)
        const b = mmToPx(to, viewport)
        const isAcross = a.x === b.x
        return (
          <span
            key={`${pulse.key}:${a.x},${a.y}`}
            data-testid="snap-pulse"
            className="bg-primary animate-snap-pulse absolute rounded-full"
            style={
              isAcross
                ? {
                    left: a.x - 1.5,
                    top: Math.min(a.y, b.y),
                    width: 3,
                    height: Math.abs(b.y - a.y),
                  }
                : {
                    left: Math.min(a.x, b.x),
                    top: a.y - 1.5,
                    width: Math.abs(b.x - a.x),
                    height: 3,
                  }
            }
          />
        )
      })}
    </div>
  )
}
