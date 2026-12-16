import { formatArea, mmToPx, polygonArea, polygonCentroid } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import { useFirstSuccess } from './useFirstSuccess'

/** Below the room's own caption, so it never covers the name. */
const BELOW_CAPTION_PX = 30

/**
 * A8: the project's first room, just closed: its area rises under its caption, stays a moment and
 * goes (`animate-first-success`, 3 s). The area is also on the plan and in the room's panel, so this
 * is only a cue: hidden from screen readers.
 */
export function FirstRoomArea() {
  const roomId = useFirstSuccess('roomId')
  const room = useEditor((state) =>
    roomId ? state.plan.rooms.find((entry) => entry.id === roomId) : undefined,
  )
  const viewport = useEditor((state) => state.viewport)
  // A box made from the flat's size: its area is what the person has just typed.
  const isFromSize = useEditor((state) => state.divideGuide !== null)
  if (!room || isFromSize) return null
  const at = mmToPx(polygonCentroid(room.points), viewport)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <span
        data-testid="first-room-area"
        className="bg-primary text-primary-foreground motion-safe:animate-first-success absolute -translate-x-1/2 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums shadow-sm"
        style={{ left: at.x, top: at.y + BELOW_CAPTION_PX }}
      >
        {formatArea(polygonArea(room.points), getLocale())}
      </span>
    </div>
  )
}
