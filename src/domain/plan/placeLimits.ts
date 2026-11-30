// The limits of a stand-in's place, as the catalogue search takes them (C4): how wide and deep a
// product may be before it runs into something, and how tall before the ceiling. The search
// filters by them; the exact status of each product is then `fitForPlace`.
import { freeSpaceAround } from './freeSpace'
import type { PlanDocument } from './schema'

export interface PlaceLimits {
  maxWidth?: number
  maxDepth?: number
  maxHeight?: number
}

/** The place's limits; a side with nothing in its way has none. Null for an unknown item. */
export function placeLimits(
  plan: PlanDocument,
  itemId: string,
): PlaceLimits | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return null
  const space = freeSpaceAround(plan, itemId)
  if (!space) return null
  // An item hung at or above the ceiling has no room above it: no height limit then (the
  // statuses say "too tall"), never a limit the search would refuse.
  const maxHeight = plan.ceilingHeight - item.elevation
  return {
    ...(space.maxWidth === null ? {} : { maxWidth: space.maxWidth }),
    ...(space.maxDepth === null ? {} : { maxDepth: space.maxDepth }),
    ...(maxHeight > 0 ? { maxHeight } : {}),
  }
}
