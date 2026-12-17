import { czechNumber } from '../examples'
import type { ExampleRoom } from '../examples'

/** The room's name and area in its middle (or clear of a door). */
export function RoomName({ room }: { room: ExampleRoom }) {
  const x = room.x + room.width / 2
  const y = room.y + room.depth / 2 + (room.labelShift ?? 0)
  return (
    <g textAnchor="middle">
      <text
        x={x}
        y={y - 40}
        className="fill-foreground text-[300px] font-semibold"
      >
        {room.label ?? room.name}
      </text>
      <text
        x={x}
        y={y + 270}
        className="fill-muted-foreground text-[270px] tabular-nums"
      >
        {czechNumber((room.width * room.depth) / 1e6, 1)} m²
      </text>
    </g>
  )
}
