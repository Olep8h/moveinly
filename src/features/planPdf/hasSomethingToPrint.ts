import type { PlanDocument } from '#/domain'

/** False for a plan with nothing drawn: there would be no sheet to make. */
export function hasSomethingToPrint(
  plan: Pick<PlanDocument, 'rooms' | 'walls' | 'structures' | 'items'>,
): boolean {
  return [plan.rooms, plan.walls, plan.structures, plan.items].some(
    (things) => things.length > 0,
  )
}
