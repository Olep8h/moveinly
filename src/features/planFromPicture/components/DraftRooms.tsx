import type { Point } from '#/domain'
import type { DraftShapes } from '../draftView'

const path = (points: readonly Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') + ' Z'

/** The draft's rooms with their walls, and the windows and passages in them, in the sheet's pixels. */
export function DraftRooms(props: {
  shapes: DraftShapes
  pointedRoom: string | null
  /** A sheet pixel per 2.5 pixels of the screen. */
  unit: number
}) {
  const { shapes, unit } = props
  // A door is a shape of its own (`DraftDoorShape`).
  const windowsAndPassages = shapes.openings.filter((o) => o.type !== 'door')
  return (
    <>
      {shapes.rooms.map((room) => (
        <g key={room.id}>
          <path
            d={path(room.floor)}
            fill={
              props.pointedRoom === room.name
                ? 'rgb(154 88 0 / 0.25)'
                : room.outdoor
                  ? 'rgb(0 102 192 / 0.05)'
                  : 'rgb(0 102 192 / 0.12)'
            }
            stroke="#0066c0"
            strokeWidth={unit * 0.6}
            strokeDasharray={
              room.outdoor ? `${unit * 2} ${unit * 1.5}` : undefined
            }
          />
          {room.walls.map((wall, i) => (
            <path key={i} d={path(wall)} fill="rgb(17 17 17 / 0.75)" />
          ))}
        </g>
      ))}
      {windowsAndPassages.map((opening) => (
        <line
          key={opening.id}
          x1={opening.a.x}
          y1={opening.a.y}
          x2={opening.b.x}
          y2={opening.b.y}
          stroke={opening.type === 'window' ? '#0066c0' : '#ffffff'}
          strokeWidth={unit * 1.6}
          strokeLinecap="butt"
        />
      ))}
    </>
  )
}
