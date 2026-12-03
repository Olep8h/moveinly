// Which funnel steps an edit in the plan editor was (`useEditorEvents` tracks them): read from the
// editor's state before and after a change, so every way of doing a step counts (a tool, a key,
// the context menu, the catalogue) without each action knowing about the funnel. Only the
// names leave: no content of the plan.
import type { PlanDocument } from '#/domain'
import type { EventName } from './track'

/** The part of the editor's state the funnel reads. */
export interface EditorMoment {
  plan: Pick<PlanDocument, 'rooms' | 'items'>
  isShoppingListOpen: boolean
}

const budgetKey = (room: PlanDocument['rooms'][number]) =>
  room.budget ? `${room.budget.amount} ${room.budget.currency}` : null

/** A room whose budget was set or changed (not cleared). */
function budgetWasSet(
  before: EditorMoment['plan'],
  after: EditorMoment['plan'],
): boolean {
  const previous = new Map(before.rooms.map((room) => [room.id, room]))
  return after.rooms.some((room) => {
    const now = budgetKey(room)
    if (now === null) return false
    const was = previous.get(room.id)
    return was === undefined || budgetKey(was) !== now
  })
}

/**
 * The steps between two states: a room drawn and an item added (there are more than before),
 * a room's budget set, the shopping list opened. A repeat is harmless: the server keeps the first.
 */
export function editorEventsBetween(
  before: EditorMoment,
  after: EditorMoment,
): EventName[] {
  const events: EventName[] = []
  if (before.plan !== after.plan) {
    if (after.plan.rooms.length > before.plan.rooms.length)
      events.push('room_drawn')
    if (after.plan.items.length > before.plan.items.length)
      events.push('item_added')
    if (
      before.plan.rooms !== after.plan.rooms &&
      budgetWasSet(before.plan, after.plan)
    )
      events.push('budget_set')
  }
  if (after.isShoppingListOpen && !before.isShoppingListOpen)
    events.push('shopping_list_opened')
  return events
}
