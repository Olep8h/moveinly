// The owner's page's names for topics, states and funnel steps: one place, both languages.
import { m } from '#/paraglide/messages'
import type { AiAccessStatus } from '#/server/aiAccess/limits'
import type { GenerationStatus } from '#/server/planDrafts/limits'
import type { Charged } from './aiAttemptsView'
import type { EventName } from '#/server/events/names'
import type { Topic } from '#/server/feedback/schema'
import type { FeedbackState } from './adminSearch'

/** Short, for the topic tag in a row. */
export const TOPIC_TAGS: Record<Topic, () => string> = {
  country: m.admin_topic_country,
  kind: m.admin_topic_kind,
  how: m.admin_topic_how,
  bug: m.admin_topic_bug,
  other: m.admin_topic_other,
}

/** As the form names them, for the filter. */
export const TOPIC_NAMES: Record<Topic, () => string> = {
  country: m.admin_topic_long_country,
  kind: m.admin_topic_long_kind,
  how: m.admin_topic_long_how,
  bug: m.admin_topic_long_bug,
  other: m.admin_topic_long_other,
}

export const STATE_NAMES: Record<FeedbackState, () => string> = {
  new: m.admin_state_new,
  all: m.admin_state_all,
  done: m.admin_state_done,
}

/** The funnel's column headers, short so the table fits; the order is `EVENT_NAMES`. */
export const STEP_NAMES: Record<EventName, () => string> = {
  signed_up: m.admin_step_signed_up,
  email_confirmed: m.admin_step_email_confirmed,
  quiz_done: m.admin_step_quiz_done,
  project_created: m.admin_step_project_created,
  room_drawn: m.admin_step_room_drawn,
  item_added: m.admin_step_item_added,
  product_added_by_link: m.admin_step_product_added_by_link,
  product_chosen_from_catalogue: m.admin_step_product_chosen_from_catalogue,
  budget_set: m.admin_step_budget_set,
  budget_applied: m.admin_step_budget_applied,
  shopping_list_opened: m.admin_step_shopping_list_opened,
  view_3d_opened: m.admin_step_view_3d_opened,
  project_exported: m.admin_step_project_exported,
  shop_opened: m.admin_step_shop_opened,
  feedback_sent: m.admin_step_feedback_sent,
  returned: m.admin_step_returned,
}

/** The access states of "Plan from a picture", as the owner's list tags them. */
export const AI_STATUS_NAMES: Record<AiAccessStatus, () => string> = {
  requested: m.admin_ai_status_requested,
  approved: m.admin_ai_status_approved,
  rejected: m.admin_ai_status_rejected,
  revoked: m.admin_ai_status_revoked,
}

/** The statuses of an attempt as the server records them (there is no "stopped": see `CHARGED`). */
export const ATTEMPT_STATUS_NAMES: Record<GenerationStatus, () => string> = {
  running: m.admin_attempts_status_running,
  done: m.admin_attempts_status_done,
  failed: m.admin_attempts_status_failed,
  refunded: m.admin_attempts_status_refunded,
  lost: m.admin_attempts_status_lost,
}

export const CHARGED_NAMES: Record<Charged, () => string> = {
  yes: m.admin_attempts_charged_yes,
  no: m.admin_attempts_charged_no,
  pending: m.admin_attempts_charged_pending,
}
