import { formatArea, polygonArea } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'

/** List of rooms: an overview with areas, and a way to select a room without the pointer. */
export function RoomsPanel() {
  const rooms = useEditor((state) => state.plan.rooms)
  const selectedRoomId = useEditor((state) => state.selectedRoomId)
  const selectRoom = useEditor((state) => state.selectRoom)

  if (rooms.length === 0) return null
  const locale = getLocale()

  return (
    <section
      aria-labelledby="rooms-panel-title"
      className="bg-card absolute top-4 right-4 flex max-h-[calc(100%-6rem)] w-56 flex-col rounded-xl border p-2 shadow-sm"
    >
      <h2
        id="rooms-panel-title"
        className="text-muted-foreground px-2 py-1 text-xs font-medium"
      >
        {m.editor_rooms_label()}
      </h2>
      <ul data-wheel-scroll className="flex flex-col gap-0.5 overflow-y-auto">
        {rooms.map((room) => {
          const isSelected = room.id === selectedRoomId
          return (
            <li key={room.id}>
              <button
                type="button"
                aria-pressed={isSelected}
                className="hover:bg-accent aria-pressed:bg-secondary aria-pressed:text-secondary-foreground focus-visible:ring-ring flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
                onClick={() => selectRoom(isSelected ? null : room.id)}
              >
                <span className="truncate font-medium">{room.name}</span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                  {formatArea(polygonArea(room.points), locale)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
