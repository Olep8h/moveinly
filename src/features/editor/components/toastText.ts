// What the editor's short message says (see `ActionToast`).
import { m } from '#/paraglide/messages'
import type { EditorToast } from '../state/types'

const MOVED = {
  door: m.catalogue_toast_moved_door,
  window: m.catalogue_toast_moved_window,
  item: m.catalogue_toast_moved_item,
  wall: m.catalogue_toast_moved_wall,
} as const

/** The message as a sentence in the current language. */
export function toastText(toast: EditorToast): string {
  if (toast.kind === 'chosen')
    return m.catalogue_toast_chosen({ name: toast.name })
  if (toast.kind === 'draft-added')
    return m.picture_draft_added({
      rooms: toast.rooms,
      doors: toast.doors,
      windows: toast.windows,
    })
  if (toast.kind === 'room-set')
    return toast.room === ''
      ? m.editor_toast_room_set_unnamed({ count: toast.count })
      : m.editor_toast_room_set({ count: toast.count, room: toast.room })
  const say =
    toast.awayFrom === null ? m.catalogue_toast_moved : MOVED[toast.awayFrom]
  return say({ cm: toast.cm })
}
