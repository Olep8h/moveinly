import { useId } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { SOFA, TABLE, doorPicture, toPx } from '../play/sofaPlay'
import { useSofaPlay } from '../play/useSofaPlay'
import type { SofaVerdict } from '../play/sofaPlay'

const DOOR = doorPicture()
const TABLE_PX = toPx(TABLE)
const SOFA_PX = { width: SOFA.width / 12.5, depth: SOFA.depth / 12.5 }

const VERDICT: Record<SofaVerdict, () => string> = {
  fits: m.home_play_fits,
  overlaps: m.home_play_overlaps,
  'blocks-door': m.home_play_blocks_door,
}

const points = (list: ReadonlyArray<{ x: number; y: number }>) =>
  list.map(({ x, y }) => `${x},${y}`).join(' ')

/**
 * Step 4 (H2): a sofa of a known width on a small plan, which can be dragged, or moved with the
 * arrow keys; the picture says whether it fits there, by the editor's own rules (`sofaPlay.ts`).
 * Prerendered as it starts (the sofa where it fits); it moves once the page has come to life.
 */
export function FurniturePicture() {
  const play = useSofaPlay()
  const verdictId = useId()
  const at = toPx(play.sofa)
  const fits = play.verdict === 'fits'
  const verdict = VERDICT[play.verdict]()
  return (
    <>
      <svg
        viewBox="0 0 360 240"
        role="group"
        aria-label={m.home_picture_furniture()}
        className="block h-auto w-full"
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
          className="stroke-foreground/25"
        />
        <g
          role="button"
          tabIndex={0}
          aria-label={m.home_play_sofa()}
          aria-describedby={verdictId}
          onPointerDown={play.onPointerDown}
          onPointerMove={play.onPointerMove}
          onPointerUp={play.onPointerUp}
          onPointerCancel={play.onPointerUp}
          onKeyDown={play.onKeyDown}
          className="cursor-grab touch-none outline-none active:cursor-grabbing [&:focus-visible>rect:first-child]:stroke-ring [&:focus-visible>rect:first-child]:stroke-[3]"
        >
          <rect
            x={at.x - SOFA_PX.width / 2}
            y={at.y - SOFA_PX.depth / 2}
            width={SOFA_PX.width}
            height={SOFA_PX.depth}
            rx="6"
            fill="#fbc1b8"
            strokeWidth={fits ? 1 : 2.5}
            className={fits ? 'stroke-foreground/25' : 'stroke-destructive'}
          />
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
        {/* Over the sofa: where the door opens stays in sight. */}
        <polyline
          points={points(DOOR.arc)}
          strokeWidth="1"
          strokeDasharray="2 2"
          className="stroke-muted-foreground pointer-events-none fill-none"
        />
        <g aria-hidden="true" className="pointer-events-none">
          <rect
            x="234"
            y="30"
            width="100"
            height="20"
            rx="10"
            className={cn(
              'fill-card',
              fits ? 'stroke-primary' : 'stroke-destructive',
            )}
          />
          <text
            x="284"
            y="44"
            fontSize="10.5"
            fontWeight="600"
            textAnchor="middle"
            className={fits ? 'fill-primary' : 'fill-destructive'}
          >
            {play.moved ? verdict : m.home_play_hint()}
          </text>
        </g>
      </svg>
      <p id={verdictId} aria-live="polite" className="sr-only">
        {verdict}
      </p>
    </>
  )
}
