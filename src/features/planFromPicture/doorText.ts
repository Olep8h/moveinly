// A door of the draft in words, for its button and for what is said after a turn.
import { m } from '#/paraglide/messages'
import type { DoorEnd, DraftDoor } from './draftDoors'

const endText: Record<DoorEnd, () => string> = {
  top: () => m.picture_door_end_top(),
  right: () => m.picture_door_end_right(),
  bottom: () => m.picture_door_end_bottom(),
  left: () => m.picture_door_end_left(),
}

/** "Opens into Bedroom, hinges at the top." */
export function doorStateText(door: DraftDoor): string {
  const end = endText[door.end]()
  if (door.arc === null)
    return door.into === null
      ? m.picture_door_slides_outside({ end })
      : m.picture_door_slides({ room: door.into, end })
  return door.into === null
    ? m.picture_door_opens_outside({ end })
    : m.picture_door_opens({ room: door.into, end })
}

/** "Turn the door Living room – Bedroom. Opens into Bedroom, hinges at the top." */
export function doorButtonText(door: DraftDoor): string {
  const [a, b] = door.rooms.map((room) => room ?? m.picture_door_outside())
  return `${m.picture_door_turn({ a, b })} ${doorStateText(door)}`
}
