// "Divide it with walls": the rooms the flat's layout implies, and which of them are on the plan
// already, by their names. Pure.
import { roomsOfLayout } from '#/domain'
import type { Layout, LayoutRoom } from '#/domain'

export interface DivideRoom {
  /** What the room is named when it is picked. */
  name: string
  isDone: boolean
}

/** Offered when the layout is not known: names to pick from. */
const USUAL_ROOMS: LayoutRoom[] = [
  'living',
  'kitchen',
  'bedroom',
  'bathroom',
  'hall',
]

const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

export function divideChecklist(
  layout: Layout,
  names: Record<LayoutRoom, string>,
  roomNames: ReadonlyArray<string>,
): DivideRoom[] {
  const implied = roomsOfLayout(layout)
  const rooms = implied.length > 0 ? implied : USUAL_ROOMS
  return rooms.map((room, index) => {
    const total = rooms.filter((other) => other === room).length
    const nth = rooms.slice(0, index + 1).filter((other) => other === room)
    const name =
      total > 1 ? `${names[room]} ${String(nth.length)}` : names[room]
    return { name, isDone: roomNames.some((given) => same(given, name)) }
  })
}

export const isDivided = (rooms: ReadonlyArray<DivideRoom>): boolean =>
  rooms.length > 0 && rooms.every(({ isDone }) => isDone)
