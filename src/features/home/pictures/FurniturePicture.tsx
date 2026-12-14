import { useId, useMemo } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { DemoHandover } from '../demo/DemoHandover'
import { useStepDemo } from '../demo/useStepDemo'
import { PlaySofa } from '../play/PlaySofa'
import { SofaDemoCursor } from '../play/SofaDemoCursor'
import { VerdictPill } from '../play/VerdictPill'
import { SOFA_DEMO_END, SOFA_DEMO_MS, sofaDemoAt } from '../play/sofaDemo'
import { TABLE, doorPicture, sofaVerdict, toPx } from '../play/sofaPlay'
import { useSofaPlay } from '../play/useSofaPlay'
import type { SofaVerdict } from '../play/sofaPlay'

const DOOR = doorPicture()
const TABLE_PX = toPx(TABLE)

const VERDICT: Record<SofaVerdict, () => string> = {
  fits: m.home_play_fits,
  overlaps: m.home_play_overlaps,
  'blocks-door': m.home_play_blocks_door,
}

const points = (list: ReadonlyArray<{ x: number; y: number }>) =>
  list.map(({ x, y }) => `${x},${y}`).join(' ')

/**
 * Step 4 (H2): a sofa of a known width on a small plan, and whether it fits where it stands, by the
 * editor's own rules (`sofaPlay.ts`). Opened, the step first shows it once (`sofaDemo.ts`, 4.5 s):
 * the sofa fits, blocks the door, fits again; then "Your turn" and "Replay", and the sofa can be
 * dragged or moved with the arrow keys. A click or a key ends the demo where it is; under reduced
 * motion there is none, and the sofa waits where the demo would leave it.
 */
export function FurniturePicture() {
  const play = useSofaPlay(SOFA_DEMO_END)
  const demo = useStepDemo('furniture', SOFA_DEMO_MS, (atMs) =>
    play.place(sofaDemoAt(atMs).sofa),
  )
  const verdictId = useId()
  const frame = demo.isPlaying ? sofaDemoAt(demo.elapsed) : null
  const sofa = frame?.sofa ?? play.sofa
  const shown = useMemo(() => sofaVerdict(sofa), [sofa])
  // Only the person's own moves are read out, not the demo's.
  const owned = useMemo(() => sofaVerdict(play.sofa), [play.sofa])
  const fits = shown === 'fits'
  return (
    <div className="flex h-full w-full flex-col">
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
      <DemoHandover
        text={m.home_play_your_turn()}
        isPlaying={demo.isPlaying}
        canReplay={demo.canReplay}
        onReplay={demo.replay}
      />
      <p id={verdictId} aria-live="polite" className="sr-only">
        {VERDICT[owned]()}
      </p>
    </div>
  )
}
