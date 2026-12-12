import { COLORS } from '../theme'
import { closedPath } from './svg'
import type { PlanDrawing } from '../plan/drawing'

/** The rooms' floors: white, a balcony or loggia off-white (plan millimetres). */
export function PlanFloors(props: { drawing: PlanDrawing; floors: number[] }) {
  return props.drawing.rooms.map((room, index) => (
    <path
      key={room.id}
      d={closedPath(room.floor)}
      fill={room.isOutdoor ? COLORS.outdoor : COLORS.room}
      opacity={props.floors[index] ?? 0}
    />
  ))
}
