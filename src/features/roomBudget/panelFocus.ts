// Where the focus goes when "Furnish within a budget" closes: back to the room card's way in
// ("Set a budget" or "Furnish within a budget"), else the plan.
import { focusEditorCanvas } from '#/features/editor/canvas/focus'
import { ROOM_BUDGET_TRIGGER_ATTRIBUTE } from '#/features/editor/components/selection/RoomBudget'

/** Puts the focus on the room's budget button, or on the plan when the card is not there. */
export function focusRoomBudgetTrigger(roomId: string): void {
  const quoted = roomId.replace(/["\\]/g, (character) => `\\${character}`)
  const trigger = document.querySelector<HTMLElement>(
    `[${ROOM_BUDGET_TRIGGER_ATTRIBUTE}="${quoted}"]:not(:disabled)`,
  )
  if (trigger) trigger.focus()
  else focusEditorCanvas()
}
