import { cn } from '#/lib/utils'
import { SOFA, toPx } from './sofaPlay'
import type { Point } from '#/domain'

const WIDTH = 100
const HEIGHT = 20
const GAP = 5
const HALF_DEPTH_PX = SOFA.depth / 12.5 / 2

/**
 * H2's verdict, as a label that goes with the sofa: above it, or below it when the sofa stands
 * against the top wall; never over the sofa. Only seen: the words are read out from the page.
 */
export function VerdictPill(props: {
  sofa: Point
  text: string
  fits: boolean
}) {
  const at = toPx(props.sofa)
  const above = at.y - HALF_DEPTH_PX - GAP - HEIGHT
  const y = above >= 22 ? above : at.y + HALF_DEPTH_PX + GAP
  const x = Math.min(340 - WIDTH, Math.max(20, at.x - WIDTH / 2))
  return (
    <g aria-hidden="true" className="home-label home-thin pointer-events-none">
      <rect
        x={x}
        y={y}
        width={WIDTH}
        height={HEIGHT}
        rx="10"
        className={cn(
          'fill-card',
          props.fits ? 'stroke-primary' : 'stroke-destructive',
        )}
      />
      <text
        x={x + WIDTH / 2}
        y={y + 14}
        fontSize="10.5"
        fontWeight="600"
        textAnchor="middle"
        className={props.fits ? 'fill-primary' : 'fill-destructive'}
      >
        {props.text}
      </text>
    </g>
  )
}
