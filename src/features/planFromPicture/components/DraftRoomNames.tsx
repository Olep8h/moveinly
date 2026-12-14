import { labelPoint } from '../draftView'
import type { DraftShapes } from '../draftView'

/** The rooms' names over the draft, as large on the screen at every zoom. */
export function DraftRoomNames(props: {
  rooms: DraftShapes['rooms']
  /** A sheet pixel per 2.5 pixels of the screen. */
  unit: number
}) {
  return props.rooms.map((room) => {
    const at = labelPoint(room.floor)
    return (
      <text
        key={room.id}
        x={at.x}
        y={at.y}
        textAnchor="middle"
        fontSize={props.unit * 5}
        fontWeight={600}
        fill="#111111"
        stroke="#ffffff"
        strokeWidth={props.unit * 0.8}
        paintOrder="stroke"
      >
        {room.name}
      </text>
    )
  })
}
