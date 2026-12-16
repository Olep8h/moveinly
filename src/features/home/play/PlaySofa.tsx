import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { HANDLE_MARK } from '../autoplay/demoTargets'
import { SOFA, toPx } from './sofaPlay'
import type { Point } from '#/domain'
import type { KeyboardEvent, PointerEvent } from 'react'

const SOFA_PX = { width: SOFA.width / 12.5, depth: SOFA.depth / 12.5 }

/**
 * H2's sofa: neutral like the editor's furniture where it fits, red only where it does not fit or
 * is in the door's way. Moved by a drag or the arrow keys (`useSofaPlay`).
 */
export function PlaySofa(props: {
  sofa: Point
  isFlagged: boolean
  describedBy: string
  onPointerDown: (event: PointerEvent<SVGGElement>) => void
  onPointerMove: (event: PointerEvent<SVGGElement>) => void
  onPointerUp: () => void
  onKeyDown: (event: KeyboardEvent<SVGGElement>) => void
}) {
  const at = toPx(props.sofa)
  return (
    <g
      role="button"
      tabIndex={0}
      {...HANDLE_MARK}
      aria-label={m.home_play_sofa()}
      aria-describedby={props.describedBy}
      data-flagged={props.isFlagged ? '' : undefined}
      onPointerDown={props.onPointerDown}
      onPointerMove={props.onPointerMove}
      onPointerUp={props.onPointerUp}
      onPointerCancel={props.onPointerUp}
      onKeyDown={props.onKeyDown}
      className="cursor-grab touch-none outline-none active:cursor-grabbing [&:focus-visible>rect:first-child]:stroke-ring [&:focus-visible>rect:first-child]:stroke-[3]"
    >
      <rect
        x={at.x - SOFA_PX.width / 2}
        y={at.y - SOFA_PX.depth / 2}
        width={SOFA_PX.width}
        height={SOFA_PX.depth}
        rx="6"
        strokeWidth={props.isFlagged ? 2.5 : 1}
        className={cn(
          'home-thin transition-[fill,stroke] duration-(--duration-fast) motion-reduce:transition-none',
          props.isFlagged
            ? 'fill-[#fbd5cf] stroke-destructive'
            : 'fill-[#e5e3e0] stroke-foreground/35',
        )}
      />
      <g className="home-label">
        <rect
          x={at.x - 27}
          y={at.y - 10}
          width="54"
          height="20"
          rx="4"
          className="fill-primary"
        />
        <text
          x={at.x}
          y={at.y + 4}
          fontSize="11"
          fontWeight="600"
          textAnchor="middle"
          fill="#fff"
          className="pointer-events-none select-none"
        >
          200 cm
        </text>
      </g>
    </g>
  )
}
