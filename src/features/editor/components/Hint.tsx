import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'

/** One line of guidance for the current step, at the bottom of the canvas. */
export function Hint() {
  const tool = useEditor((state) => state.tool)
  const hasRooms = useEditor((state) => state.plan.rooms.length > 0)
  const hasSelection = useEditor((state) => state.selectedRoomId !== null)

  const isDraftInvalid = useEditor(
    (state) => state.draftPolygon?.isInvalid === true,
  )

  const text = isDraftInvalid
    ? m.editor_hint_polygon_invalid()
    : tool === 'rect'
      ? m.editor_hint_rect()
      : tool === 'polygon'
        ? m.editor_hint_polygon()
        : !hasRooms
          ? m.editor_hint_empty()
          : hasSelection
            ? m.editor_hint_selected()
            : null
  return (
    // Always mounted: a live region that appears together with its text is often not announced.
    <p
      role="status"
      hidden={text === null}
      className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 max-w-[min(36rem,calc(100%-34rem))] -translate-x-1/2 rounded-full border px-4 py-1.5 text-center text-sm shadow-sm"
    >
      {text}
    </p>
  )
}
