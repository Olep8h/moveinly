import { mmToPx } from '#/domain'
import { formatMetres } from '../text/format'
import { COLORS } from '../theme'
import type { Viewport } from '#/domain'
import type { PlanDrawing } from '../plan/drawing'
import type { Locale } from '../text/messages'

const GAP = 34
const TICK = 10

/**
 * The flat's overall sizes in the brand's blue, like the home page's plan: the line along the top
 * extends from the left, the one down the side from the top, and the numbers count up with them.
 */
export function PlanDimensions(props: {
  drawing: PlanDrawing
  viewport: Viewport
  shown: number
  locale: Locale
}) {
  const { bounds } = props.drawing
  const shown = Math.min(1, Math.max(0, props.shown))
  if (shown <= 0) return null
  const topLeft = mmToPx({ x: bounds.minX, y: bounds.minY }, props.viewport)
  const bottomRight = mmToPx({ x: bounds.maxX, y: bounds.maxY }, props.viewport)
  const top = topLeft.y - GAP
  const left = topLeft.x - GAP
  const right = topLeft.x + (bottomRight.x - topLeft.x) * shown
  const bottom = topLeft.y + (bottomRight.y - topLeft.y) * shown
  const width = formatMetres((bounds.maxX - bounds.minX) * shown, props.locale)
  const depth = formatMetres((bounds.maxY - bounds.minY) * shown, props.locale)
  const text = { fill: COLORS.accent, fontSize: 24, fontWeight: 600 }
  return (
    <g stroke={COLORS.accent} strokeWidth={2.5}>
      <line x1={topLeft.x} y1={top} x2={right} y2={top} />
      <line x1={topLeft.x} y1={top - TICK} x2={topLeft.x} y2={top + TICK} />
      <line x1={right} y1={top - TICK} x2={right} y2={top + TICK} />
      <line x1={left} y1={topLeft.y} x2={left} y2={bottom} />
      <line x1={left - TICK} y1={topLeft.y} x2={left + TICK} y2={topLeft.y} />
      <line x1={left - TICK} y1={bottom} x2={left + TICK} y2={bottom} />
      <text
        x={(topLeft.x + right) / 2}
        y={top - 14}
        textAnchor="middle"
        stroke="none"
        {...text}
      >
        {width}
      </text>
      <text
        transform={`translate(${left - 14} ${(topLeft.y + bottom) / 2}) rotate(-90)`}
        textAnchor="middle"
        stroke="none"
        {...text}
      >
        {depth}
      </text>
    </g>
  )
}
