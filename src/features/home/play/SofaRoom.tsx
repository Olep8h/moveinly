import { useId, useMemo } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { PlaySofa } from './PlaySofa'
import { SofaDemoCursor } from './SofaDemoCursor'
import { VerdictPill } from './VerdictPill'
import { TABLE, doorPicture, sofaVerdict, toPx } from './sofaPlay'
import type { Point } from '#/domain'
import type { SofaVerdict } from './sofaPlay'
import type { useSofaPlay } from './useSofaPlay'
import type { sofaDemoAt } from './sofaDemo'

const DOOR = doorPicture()
const TABLE_PX = toPx(TABLE)

const VERDICT: Record<SofaVerdict, () => string> = {
  fits: m.home_play_fits,
  overlaps: m.home_play_overlaps,
  'blocks-door': m.home_play_blocks_door,
}

const points = (list: ReadonlyArray<Point>) =>
  list.map(({ x, y }) => `${x},${y}`).join(' ')

/**
 * The small plan with a sofa one can move (`play`) and the verdict on it, by the editor's own rules
 * (`sofaPlay.ts`): in step 4 of the home page, and on the guide `/cs/vejde-se-nabytek`. `frame` is
 * the home page's demo while it plays.
 */
export function SofaRoom(props: {
  play: ReturnType<typeof useSofaPlay>
  frame?: ReturnType<typeof sofaDemoAt> | null
}) {
  const { play, frame } = props
  const verdictId = useId()
  const sofa = frame?.sofa ?? play.sofa
  const shown = useMemo(() => sofaVerdict(sofa), [sofa])
  // Only the person's own moves are read out, not the demo's.
  const owned = useMemo(() => sofaVerdict(play.sofa), [play.sofa])
  const fits = shown === 'fits'
  return (
    <>
      <svg
        viewBox="0 0 360 240"
        role="group"
        aria-label={m.home_picture_furniture()}
        className="block min-h-0 w-full flex-1"
      >
        {/* The walls stand outside the room's inner contour, as on the plan. */}
        <rect
          x="16"
          y="16"
          width="328"
          height="208"
          strokeWidth="8"
          className="fill-card stroke-foreground/85"
        />
        <polygon points={points(DOOR.gap)} className="fill-card" />
        {DOOR.leaf && (
          <line
            x1={DOOR.leaf[0].x}
            y1={DOOR.leaf[0].y}
            x2={DOOR.leaf[1].x}
            y2={DOOR.leaf[1].y}
            strokeWidth="2"
            strokeLinecap="round"
            className="stroke-foreground/85"
          />
        )}
        <circle
          cx={TABLE_PX.x}
          cy={TABLE_PX.y}
          r={TABLE.size / 2 / 12.5}
          fill="#f0e4c8"
          className="stroke-foreground/25 home-thin"
        />
        <PlaySofa
          sofa={sofa}
          isFlagged={!fits}
          describedBy={verdictId}
          onPointerDown={play.onPointerDown}
          onPointerMove={play.onPointerMove}
          onPointerUp={play.onPointerUp}
          onKeyDown={play.onKeyDown}
        />
        {/* Over the sofa: where the door opens stays in sight, red while the sofa is in its way. */}
        <polyline
          points={points(DOOR.arc)}
          strokeWidth={shown === 'blocks-door' ? 1.5 : 1}
          strokeDasharray="2 2"
          className={cn(
            'home-thin pointer-events-none fill-none',
            shown === 'blocks-door'
              ? 'stroke-destructive'
              : 'stroke-muted-foreground',
          )}
        />
        <VerdictPill sofa={sofa} text={VERDICT[shown]()} fits={fits} />
        {frame?.cursor && <SofaDemoCursor cursor={frame.cursor} />}
      </svg>
      <p id={verdictId} aria-live="polite" className="sr-only">
        {VERDICT[owned]()}
      </p>
    </>
  )
}
