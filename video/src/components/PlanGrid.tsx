import { FRAME } from '../layout/frame'
import { COLORS } from '../theme'
import type { Viewport } from '#/domain'

/** Metres of the plan: the editor's faint grid, moving with the view. */
const STEP = 1000

/** The editor's grid behind the plan, one line a metre, in frame pixels. */
export function PlanGrid(props: { viewport: Viewport; opacity?: number }) {
  const { scale, offsetX, offsetY } = props.viewport
  const step = STEP * scale
  const firstX = offsetX % step
  const firstY = offsetY % step
  const xs = Array.from(
    { length: Math.ceil(FRAME.width / step) + 1 },
    (_, i) => firstX + i * step,
  )
  const ys = Array.from(
    { length: Math.ceil(FRAME.height / step) + 1 },
    (_, i) => firstY + i * step,
  )
  return (
    <g stroke={COLORS.grid} strokeWidth={1} opacity={props.opacity ?? 1}>
      {xs.map((x) => (
        <line key={`x${x.toFixed(2)}`} x1={x} y1={0} x2={x} y2={FRAME.height} />
      ))}
      {ys.map((y) => (
        <line key={`y${y.toFixed(2)}`} x1={0} y1={y} x2={FRAME.width} y2={y} />
      ))}
    </g>
  )
}
