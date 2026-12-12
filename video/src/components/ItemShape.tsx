import { COLORS } from '../theme'
import { ItemMarks } from './ItemMarks'
import { closedPath } from './svg'
import type { ItemDrawing } from '../plan/drawing'

/** How far above its place a piece starts its landing, and how small (the home page's `reveal-land`). */
const LIFT_PX = 28
const FROM_SCALE = 0.96

/**
 * One piece of furniture on the plan (plan millimetres): its outline in its colour, a few marks
 * inside, and a mark when it is in the way or fits. `landed` goes from 0 to 1 (a spring: a hair
 * past 1 and back), and the piece drops into its place.
 */
export function ItemShape(props: {
  drawing: ItemDrawing
  landed: number
  mark?: 'clash' | 'ok'
  /** Pixels per millimetre. */
  scale: number
}) {
  const { item, outline, kind } = props.drawing
  const px = (pixels: number) => pixels / props.scale
  const landed = props.landed
  const lift = px(LIFT_PX) * (1 - landed)
  const size = FROM_SCALE + (1 - FROM_SCALE) * landed
  const opacity = Math.min(1, Math.max(0, landed * 2.5))
  const markColor = props.mark === 'clash' ? COLORS.clash : COLORS.verdictOk
  return (
    <g
      opacity={opacity}
      transform={`translate(${item.x} ${item.y - lift}) scale(${size}) translate(${-item.x} ${-item.y})`}
    >
      <path
        d={closedPath(outline)}
        fill={props.mark === 'clash' ? '#fde4df' : item.color}
        stroke={COLORS.itemOutline}
        strokeWidth={px(1.5)}
      />
      <g transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`}>
        <ItemMarks
          kind={kind}
          width={item.width}
          depth={item.depth}
          stroke={px(1.2)}
        />
      </g>
      {props.mark && (
        <path
          d={closedPath(outline)}
          fill="none"
          stroke={markColor}
          strokeWidth={px(3)}
          strokeDasharray={
            props.mark === 'clash' ? `${px(10)} ${px(7)}` : undefined
          }
        />
      )}
    </g>
  )
}
