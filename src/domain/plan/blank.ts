import type { PlanDocument } from './schema'

/**
 * Nothing anyone made is on the plan: no rooms, walls, columns, doors, windows, furniture or
 * products, and (unless left out of the question) no plan image. Only a blank plan may be filled
 * with a draft read from a picture: nothing on it can be lost.
 */
export function isBlankPlan(
  plan: PlanDocument,
  options: { ignoreUnderlay?: boolean } = {},
): boolean {
  return (
    plan.rooms.length === 0 &&
    plan.walls.length === 0 &&
    plan.structures.length === 0 &&
    plan.openings.length === 0 &&
    plan.items.length === 0 &&
    plan.products.length === 0 &&
    (options.ignoreUnderlay === true || plan.underlay === undefined)
  )
}
