// A8 (`docs/DESIGN.md`, "Motion"): first successes, quiet and once. "Once" is per project, read from
// the plan itself (owner, 2026-12-05): the plan had no room and now has one, or no product and now
// has one. Nothing is stored.
import type { PlanDocument } from '#/domain'

export interface FirstSuccess {
  /** The project's first room, just drawn: its area appears. */
  roomId?: string
  /** The project's first product, just added: a note says it is on the shopping list. */
  productId?: string
}

/** What a change of the plan from `before` to `after` achieved for the first time. */
export function firstSuccesses(
  before: PlanDocument,
  after: PlanDocument,
): FirstSuccess {
  const success: FirstSuccess = {}
  const room = after.rooms.at(0)
  if (before.rooms.length === 0 && room) success.roomId = room.id
  const product = after.products.at(0)
  if (before.products.length === 0 && product) success.productId = product.id
  return success
}
