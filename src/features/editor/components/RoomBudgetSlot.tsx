import { ClientOnly } from '@tanstack/react-router'
import { focusRoomBudgetTrigger } from '#/features/roomBudget/panelFocus'
import { useRoomBudgetPanelComponent } from '#/features/roomBudget/panelModule'
import { useEditor } from '../state/EditorStoreProvider'

/** Where "Furnish within a budget" opens over the plan; closing it puts the focus back on the room's card. */
export function RoomBudgetSlot() {
  const open = useEditor((state) => state.roomBudget)
  const close = useEditor((state) => state.closeRoomBudget)
  const RoomBudgetPanel = useRoomBudgetPanelComponent(open !== null)
  if (open === null || RoomBudgetPanel === null) return null
  const { roomId } = open
  return (
    <ClientOnly>
      <RoomBudgetPanel
        key={roomId}
        roomId={roomId}
        onClose={() => {
          focusRoomBudgetTrigger(roomId)
          close()
        }}
        onApplied={() => {
          close()
          // The card shows the new sums once this is drawn: its button is focused then.
          requestAnimationFrame(() => focusRoomBudgetTrigger(roomId))
        }}
      />
    </ClientOnly>
  )
}
