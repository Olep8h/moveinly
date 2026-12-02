// Solving a room's set (room budget, D1): the set under the budget, what it is solved from (a
// swap alone solves nothing again, spec 3C), the room's budget in the market's currency and the
// budget as typed.
import { parsePrice, proposeRoomSet, stepFor } from '#/domain'
import type { PlanDocument, ProposalPlace, RoomProposal } from '#/domain'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'
import { marketCurrency } from '#/features/catalogue/marketLine'
import type { BudgetCurrency } from './proposalTypes'

export const activePlaces = (
  places: ReadonlyArray<ProposalPlace>,
  leftOut: ReadonlySet<string>,
) => places.filter((place) => !leftOut.has(place.itemId))

/** The set under the budget, the places left out apart; null without a budget. */
export function solveRoom(
  plan: PlanDocument,
  places: ReadonlyArray<ProposalPlace>,
  leftOut: ReadonlySet<string>,
  budget: number | null,
  currency: BudgetCurrency,
): RoomProposal | null {
  if (budget === null) return null
  return proposeRoomSet(
    plan,
    activePlaces(places, leftOut),
    budget,
    stepFor(currency, budget),
  )
}

/**
 * What the set is solved from: the places' candidates (with their statuses and prices), the
 * places left out, the budget and an explicit round ("Rebalance the rest", "Let us choose").
 * Not the pins: a swap alone never solves the set again.
 */
export function solveKey(
  places: ReadonlyArray<ProposalPlace>,
  leftOut: ReadonlySet<string>,
  budget: number | null,
  round: number,
): string {
  return JSON.stringify([
    budget,
    round,
    [...leftOut].sort(),
    places.map((place) => [
      place.itemId,
      place.candidates.map(
        (entry) => `${entry.id}:${entry.status}:${entry.price}`,
      ),
    ]),
  ])
}

/**
 * The room's budget for this market: counted only in the market's currency (O6). One in another
 * currency is not converted: there is none, and the panel names the stored one (Review Focus 6).
 * While the market is unknown there is none: it may be another currency's.
 */
export function budgetInMarket(
  stored: { amount: number; currency: string } | undefined,
  market: CatalogueMarket | null,
): { budget: number | null; otherCurrency: string | null } {
  if (stored === undefined || market === null)
    return { budget: null, otherCurrency: null }
  if (stored.currency !== marketCurrency(market))
    return { budget: null, otherCurrency: stored.currency }
  return { budget: stored.amount, otherCurrency: null }
}

/**
 * The budget as typed ("50 000", "50.000", "50000 Kč"); anything unreadable, 0 or over the
 * largest price keeps the last one (Review Focus 4).
 */
export function readBudget(
  text: string,
  currency: BudgetCurrency,
  last: number | null,
): number | null {
  const value = parsePrice(text, currency)
  return value === null || value < 1 ? last : value
}
