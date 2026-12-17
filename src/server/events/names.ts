// The steps of the funnel (milestone "first users", 2026-12-03): what an account did, by name only.
// No plan content ever goes into an event. Pure: the browser's `track` takes its names from here too.

export const EVENT_NAMES = [
  'signed_up',
  'email_confirmed',
  'quiz_done',
  /** How a project was started (owner, 2026-12-16), then what came of the first two ways. */
  'start_template',
  'start_picture',
  'start_scratch',
  'plan_picture_requested',
  'template_created',
  'project_created',
  'room_drawn',
  'item_added',
  'product_added_by_link',
  'product_chosen_from_catalogue',
  'budget_set',
  'budget_applied',
  'shopping_list_opened',
  'view_3d_opened',
  'project_exported',
  'plan_pdf_made',
  'shop_opened',
  'feedback_sent',
  'returned',
] as const

export type EventName = (typeof EVENT_NAMES)[number]

/** Kept once per account per day; every other event only the first time it happens. */
export const DAILY_EVENTS: ReadonlySet<EventName> = new Set<EventName>([
  'returned',
  'shop_opened',
])

export function isEventName(value: unknown): value is EventName {
  return (
    typeof value === 'string' &&
    (EVENT_NAMES as readonly string[]).includes(value)
  )
}
