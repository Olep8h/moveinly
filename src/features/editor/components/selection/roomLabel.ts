import { m } from '#/paraglide/messages'
import type { Room } from '#/domain'

/** How a room is called in a sentence: by its name, or as a room without one. */
export function roomLabel(room: Room | undefined): string {
  return room && room.name !== '' ? room.name : m.editor_room_unnamed()
}
