// What the editor's short message says (see `ActionToast`).
import { m } from '#/paraglide/messages'
import type { EditorToast } from '../state/types'

const MOVED = {
  door: m.catalogue_toast_moved_door,
  window: m.catalogue_toast_moved_window,
  item: m.catalogue_toast_moved_item,
  wall: m.catalogue_toast_moved_wall,
} as const

/**
 * The message as a sentence in the current language. `isPhone`: a phone changes no walls, so a
 * draft's message says where they can be changed, not to check them now.
 */
export function toastText(toast: EditorToast, isPhone = false): string {
  if (toast.kind === 'chosen')
    return m.catalogue_toast_chosen({ name: toast.name })
  if (toast.kind === 'draft-added') {
    const { rooms, doors, windows } = toast
    return isPhone
      ? m.picture_draft_added_phone({ rooms, doors, windows })
      : m.picture_draft_added({ rooms, doors, windows })
  }
  if (toast.kind === 'box-added')
    return isPhone ? m.template_toast_phone() : m.template_toast()
  if (toast.kind === 'room-set')
    return toast.room === ''
      ? m.editor_toast_room_set_unnamed({ count: toast.count })
      : m.editor_toast_room_set({ count: toast.count, room: toast.room })
  const say =
    toast.awayFrom === null ? m.catalogue_toast_moved : MOVED[toast.awayFrom]
  return say({ cm: toast.cm })
}
