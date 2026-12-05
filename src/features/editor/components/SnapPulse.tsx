import { useEffect } from 'react'
import { mmToPx } from '#/domain'
import { PULSE_REACH_MM, SNAP_PULSE_MS, alongWall } from '../canvas/snapPulse'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'

/** The line's thickness, in px: thicker than the selection's frame, so it reads over it. */
const THICKNESS = 4

/**
 * A3 (owner, 2026-12-05): when the piece being dragged catches a wall, a corner or a neighbour, the
 * wall's face it caught lights up: a 4 px line with a soft glow along the touching side and 15 cm
 * past it at each end (`alongWall`), over the selection's frame and handles; held 150 ms, faded in
 * 400 ms (`animate-snap-pulse`), then gone, also when the piece is let go meanwhile. Only a cue:
 * hidden from screen readers, and not shown under reduced motion (the alignment lines still are).
 */
export function SnapPulse() {
  const pulse = useEditor((state) => state.snapPulse)
  const viewport = useEditor((state) => state.viewport)
  const store = useEditorStore()
  useEffect(() => {
    if (!pulse) return
    const timer = setTimeout(() => {
      if (store.getState().snapPulse?.key === pulse.key)
        store.getState().setSnapPulse(null)
    }, SNAP_PULSE_MS)
    return () => clearTimeout(timer)
  }, [pulse, store])
  if (!pulse) return null
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
    >
      {pulse.sides.map((side) => {
        const [from, to] = alongWall(side, PULSE_REACH_MM)
        const a = mmToPx(from, viewport)
        const b = mmToPx(to, viewport)
        const isAcross = a.x === b.x
        return (
          <span
            key={`${pulse.key}:${a.x},${a.y}`}
            data-testid="snap-pulse"
            className="bg-primary animate-snap-pulse absolute rounded-full shadow-[0_0_8px_2px_var(--color-primary)]"
            style={
              isAcross
                ? {
                    left: a.x - THICKNESS / 2,
                    top: Math.min(a.y, b.y),
                    width: THICKNESS,
                    height: Math.abs(b.y - a.y),
                  }
                : {
                    left: Math.min(a.x, b.x),
                    top: a.y - THICKNESS / 2,
                    width: Math.abs(b.x - a.x),
                    height: THICKNESS,
                  }
            }
          />
        )
      })}
    </div>
  )
}
