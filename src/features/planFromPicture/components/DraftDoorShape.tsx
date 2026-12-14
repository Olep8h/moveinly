import type { KeyboardEvent, MouseEvent } from 'react'
import { doorButtonText } from '../doorText'
import { doorTarget } from '../draftDoors'
import type { Point } from '#/domain'
import type { DraftDoor } from '../draftDoors'

const line = (points: readonly Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ')

/** Half of a finger's target (44 px), in pixels of the screen. */
export const DOOR_REACH_PX = 22

/**
 * A door of the draft: the gap, the leaf and its path. While it can be turned it is a button for
 * the keyboard and screen readers; a pointer's press is answered by the figure, which knows the
 * nearest door (`doorAt`), so doors side by side do not take each other's presses. One whose
 * direction could not be read stands in a dashed ring until it is turned.
 */
export function DraftDoorShape(props: {
  door: DraftDoor
  /** A sheet pixel per 2.5 pixels of the screen. */
  unit: number
  isHovered: boolean
  /** Null while doors cannot be turned (the scale is not set yet). */
  onTurn: (() => void) | null
  onFocus: () => void
}) {
  const { door, unit, onTurn } = props
  const reach = (DOOR_REACH_PX / 2.5) * unit
  const ink = props.isHovered ? '#0066c0' : '#111111'
  const path = line(door.leaf)
  const middle = { x: (door.a.x + door.b.x) / 2, y: (door.a.y + door.b.y) / 2 }
  const width = Math.hypot(door.b.x - door.a.x, door.b.y - door.a.y)
  return (
    <g
      data-testid="draft-door"
      data-door={door.index}
      data-unsure={door.unsure || undefined}
      className="outline-none [&:focus-visible>path:first-child]:stroke-[#0066c0]"
      {...(onTurn && {
        role: 'button',
        tabIndex: 0,
        'aria-label': doorButtonText(door),
        onFocus: props.onFocus,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          if (!event.repeat) onTurn()
        },
        // A screen reader's press comes as a click with no pointer behind it.
        onClick: (event: MouseEvent) => {
          if (event.detail === 0) onTurn()
        },
      })}
    >
      <path
        d={`${line(doorTarget(door, reach))} Z`}
        fill={props.isHovered ? 'rgb(0 102 192 / 0.14)' : 'transparent'}
        stroke="transparent"
        strokeWidth={unit * 1.2}
      />
      {door.unsure && (
        <circle
          cx={middle.x}
          cy={middle.y}
          r={Math.max(reach, width * 0.7)}
          fill="rgb(154 88 0 / 0.18)"
          stroke="#9a5800"
          strokeWidth={unit * 0.8}
          strokeDasharray={`${unit * 2} ${unit * 1.4}`}
        />
      )}
      <line
        x1={door.a.x}
        y1={door.a.y}
        x2={door.b.x}
        y2={door.b.y}
        stroke="#ffffff"
        strokeWidth={unit * 1.6}
      />
      {door.arc && (
        <path
          d={line(door.arc)}
          fill="none"
          stroke={ink}
          strokeWidth={unit * 0.4}
        />
      )}
      {/* White under the leaf: it is seen over the picture's own lines too. */}
      <path d={path} stroke="#ffffff" strokeWidth={unit * 1.8} />
      <path d={path} stroke={ink} strokeWidth={unit} />
    </g>
  )
}
