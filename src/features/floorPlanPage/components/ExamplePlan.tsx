import { OUTER_WALL, doorSwing } from '../examples'
import type { ExampleFlat } from '../examples'
import { RoomName } from './RoomName'

/** Around the walls, for the measures. */
const MARGIN = 750
const EDGE = 120
/** How far from the wall a measure stands. */
const MEASURE_AT = OUTER_WALL + 220

/** One of the example flats, drawn to scale: its walls, doors, windows, rooms and main measures. */
export function ExamplePlan(props: { flat: ExampleFlat; description: string }) {
  const { flat } = props
  const left = -OUTER_WALL - MARGIN
  const right = flat.width + OUTER_WALL + EDGE
  const bottom = flat.depth + OUTER_WALL + EDGE
  return (
    <svg
      viewBox={`${left} ${left} ${right - left} ${bottom - left}`}
      role="img"
      aria-label={props.description}
      className="mx-auto block w-full max-w-[460px]"
    >
      <rect
        x={-OUTER_WALL}
        y={-OUTER_WALL}
        width={flat.width + 2 * OUTER_WALL}
        height={flat.depth + 2 * OUTER_WALL}
        className="fill-foreground/85"
      />
      {flat.rooms.map((room) => (
        <rect
          key={room.name}
          x={room.x}
          y={room.y}
          width={room.width}
          height={room.depth}
          className="fill-card"
        />
      ))}
      {flat.windows.map(({ x, y, width }) => (
        <g key={`${x} ${y}`}>
          <rect
            x={x}
            y={y}
            width={width}
            height={OUTER_WALL}
            className="fill-card"
          />
          <path
            d={`M${x} ${y + OUTER_WALL / 2}h${width}`}
            strokeWidth={60}
            className="stroke-primary"
          />
        </g>
      ))}
      {flat.doors.map((door) => (
        <g key={`${door.x} ${door.y}`}>
          <rect
            x={door.x}
            y={door.y}
            width={door.isUpright ? door.thickness : door.length}
            height={door.isUpright ? door.length : door.thickness}
            className="fill-card"
          />
          <path
            d={doorSwing(door)}
            strokeWidth={40}
            className="stroke-muted-foreground/70 fill-none"
          />
        </g>
      ))}
      {flat.kitchen && (
        <rect
          {...{
            x: flat.kitchen.x,
            y: flat.kitchen.y,
            width: flat.kitchen.width,
            height: flat.kitchen.depth,
          }}
          strokeWidth={40}
          className="fill-secondary stroke-muted-foreground/70"
        />
      )}
      {flat.rooms.map((room) => (
        <RoomName key={room.name} room={room} />
      ))}
      <g className="stroke-primary fill-none" strokeWidth={28}>
        {flat.measured.map(([from, to]) => (
          <path
            key={from}
            d={`M${from} ${-MEASURE_AT}H${to}M${from} ${-MEASURE_AT - 90}v180M${to} ${-MEASURE_AT - 90}v180`}
          />
        ))}
        <path
          d={`M${-MEASURE_AT} 0V${flat.depth}M${-MEASURE_AT - 90} 0h180M${-MEASURE_AT - 90} ${flat.depth}h180`}
        />
      </g>
      <g
        className="fill-primary text-[300px] font-medium tabular-nums"
        textAnchor="middle"
      >
        {flat.measured.map(([from, to]) => (
          <text key={from} x={(from + to) / 2} y={-MEASURE_AT - 140}>
            {(to - from) / 10}
          </text>
        ))}
        <text
          transform={`translate(${-MEASURE_AT - 140} ${flat.depth / 2}) rotate(-90)`}
        >
          {flat.depth / 10}
        </text>
      </g>
    </svg>
  )
}
