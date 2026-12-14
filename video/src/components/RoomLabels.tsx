import { mmToPx } from '#/domain'
import { isInside, SAFE } from '../layout/frame'
import { ROOM_NAMES } from '../plan/flat'
import { countedTo, formatSquareMetres } from '../text/format'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import type { Viewport } from '#/domain'
import type { PlanDrawing } from '../plan/drawing'
import type { RoomId } from '../plan/twoKk'
import type { Locale } from '../text/messages'

const NAME_SIZE = 25
const AREA_SIZE = 22
/** A rough width of a line of Inter at a size, to keep labels inside the safe area. */
const widthOf = (text: string, size: number) => text.length * size * 0.56

/**
 * The rooms' names and areas, over everything on the plan, in frame pixels so they keep their size
 * at any zoom. The area counts up as the label comes in. A label that would leave the safe area
 * (under the app's buttons) is not shown.
 */
export function RoomLabels(props: {
  drawing: PlanDrawing
  viewport: Viewport
  labels: number[]
  locale: Locale
}) {
  return props.drawing.rooms.map((room, index) => {
    const shown = Math.min(1, props.labels[index] ?? 0)
    if (shown <= 0) return null
    const at = mmToPx(room.label, props.viewport)
    const name = message(props.locale, ROOM_NAMES[room.id as RoomId])
    const area = formatSquareMetres(
      countedTo(room.area, shown, 10_000),
      props.locale,
    )
    const width = Math.max(widthOf(name, NAME_SIZE), widthOf(area, AREA_SIZE))
    const box = {
      x: at.x - width / 2,
      y: at.y - NAME_SIZE,
      width,
      height: NAME_SIZE + AREA_SIZE + 8,
    }
    if (!isInside(box, SAFE)) return null
    const halo = {
      stroke: COLORS.room,
      strokeWidth: 7,
      paintOrder: 'stroke' as const,
      strokeLinejoin: 'round' as const,
    }
    return (
      <g key={room.id} opacity={shown}>
        <text
          x={at.x}
          y={at.y}
          textAnchor="middle"
          fontSize={NAME_SIZE}
          fontWeight={600}
          fill={COLORS.inkSoft}
          {...halo}
        >
          {name}
        </text>
        <text
          x={at.x}
          y={at.y + AREA_SIZE + 8}
          textAnchor="middle"
          fontSize={AREA_SIZE}
          fontWeight={500}
          fill={COLORS.label}
          {...halo}
        >
          {area}
        </text>
      </g>
    )
  })
}
