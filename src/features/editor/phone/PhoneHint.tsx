import { m } from '#/paraglide/messages'
import { noticeText } from '../components/noticeText'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * A phone's line of guidance, at the top of the plan: why the last action did nothing, what is
 * wrong where the selected piece stands, how a selected piece moves, and what to do with a plan
 * that has no rooms yet. Everything else is said by the sheets.
 */
export function PhoneHint() {
  const notice = useEditor((state) => state.notice)
  const hasRooms = useEditor((state) => state.plan.rooms.length > 0)
  const warning = useEditor((state) => {
    const id = state.selection?.kind === 'item' ? state.selection.id : null
    if (id === null) return null
    if (state.collidingItemIds.has(id)) return 'colliding'
    if (state.doorBlockedItemIds.has(id)) return 'door'
    if (state.windowBlockedItemIds.has(id)) return 'window'
    return 'none'
  })
  const text =
    noticeText(notice) ??
    (warning === 'colliding'
      ? m.editor_hint_item_colliding()
      : warning === 'door'
        ? m.editor_hint_item_blocks_door()
        : warning === 'window'
          ? m.editor_hint_item_covers_window()
          : warning === 'none'
            ? m.editor_phone_hint_item()
            : hasRooms
              ? null
              : m.editor_phone_hint_empty())
  return (
    // Always mounted: a live region that appears together with its text is often not announced.
    <p
      role="status"
      hidden={text === null}
      data-testid="phone-hint"
      className="bg-card text-muted-foreground pointer-events-none absolute top-2 left-1/2 z-10 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-2xl border px-3 py-1 text-center text-sm text-pretty shadow-sm"
    >
      {text}
    </p>
  )
}
