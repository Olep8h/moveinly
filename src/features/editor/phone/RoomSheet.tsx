import { formatArea, polygonArea } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { RoomBudget } from '../components/selection/RoomBudget'
import { useEditor } from '../state/EditorStoreProvider'
import { PhoneSheet } from './PhoneSheet'
import type { Room } from '#/domain'

/**
 * A phone's sheet for a tapped room (answer 4): its name and area, its budget and sums, and
 * "Furnish within a budget" (the editor's own panel, the whole width on a phone). The room itself
 * is not changed here.
 */
export function RoomSheet(props: {
  room: Room
  placement: 'bottom' | 'side'
  onSize: (size: number) => void
}) {
  const { room } = props
  const select = useEditor((state) => state.select)
  return (
    <PhoneSheet
      testId="room-sheet"
      heading={room.name || m.editor_room_title()}
      detail={`${m.editor_field_area()}: ${formatArea(polygonArea(room.points), getLocale())}`}
      placement={props.placement}
      onSize={props.onSize}
      onClose={() => select(null)}
    >
      {/* The card's own block; its key hint (K) means nothing without a keyboard. */}
      <div className="flex flex-col gap-2 text-sm [&_button]:h-11 [&_kbd]:hidden">
        <RoomBudget room={room} />
      </div>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.editor_phone_room_note()}
      </p>
    </PhoneSheet>
  )
}
