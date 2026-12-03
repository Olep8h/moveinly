// What "Furnish within a budget" shows (room budget, D1, mockup A), worked out from the plan, the
// judged candidates and the person's choices: a row per place, the items that take nothing, the
// meter, one note (too small, or over by a pin), the whole room's sum and whether the set may be
// applied. Pure; `useRoomBudget` holds the state. The set is solved again only on an explicit
// trigger (`solveKey`): a swap pins its product and changes nothing else (spec 3C).
import {
  picksThatDoNotStand,
  placesToLeaveOut,
  roomPlaces,
  roomSpending,
  stepFor,
} from '#/domain'
import type { ProposalPlace } from '#/domain'
import { activePlaces } from './roomSolve'
import type {
  BudgetCurrency,
  FixedRowView,
  ProposalNote,
  ProposalRowView,
  RoomProposalInput,
  RoomProposalView,
  RowState,
} from './proposalTypes'

export function roomProposalView(input: RoomProposalInput): RoomProposalView {
  const { plan, roomId, candidates, budget, currency, leftOut, pins } = input
  const items = new Map(plan.items.map((item) => [item.id, item]))
  const all = roomPlaces(plan, roomId)
  const judged = new Map(
    candidates.places.map((place) => [place.itemId, place]),
  )
  const open = all.filter((place) => place.role === 'place')
  const active = activePlaces(
    candidates.places.filter((place) => items.has(place.itemId)),
    leftOut,
  )

  // The last solve's picks, then the pins over them; only candidates the place still has.
  const picks: Record<string, string> = {}
  for (const place of active) {
    const wanted = pins[place.itemId] ?? input.solved?.picks[place.itemId]
    if (place.candidates.some((entry) => entry.id === wanted))
      picks[place.itemId] = wanted
  }
  const standing = picksThatDoNotStand(plan, active, picks)
  const blocked = new Set([...standing.failed, ...standing.pinBlocked])

  const choices: RoomProposalView['choices'] = []
  for (const place of active) {
    const pick = place.candidates.find(
      (entry) => entry.id === picks[place.itemId],
    )
    const card = pick && candidates.cards.get(pick.id)
    if (pick && card)
      choices.push({ itemId: place.itemId, card, box: pick.box })
  }
  const spent = choices.reduce((sum, choice) => sum + choice.card.price, 0)

  const rows = open.flatMap((place): ProposalRowView[] => {
    const item = items.get(place.itemId)
    if (!item) return []
    const proposal = judged.get(place.itemId)
    const choice = choices.find((entry) => entry.itemId === place.itemId)
    const pick = proposal?.candidates.find(
      (entry) => entry.id === choice?.card.id,
    )
    const state: RowState = leftOut.has(place.itemId)
      ? { kind: 'left-out' }
      : candidates.tooMany.includes(place.itemId)
        ? { kind: 'too-many' }
        : candidates.failed.includes(place.itemId)
          ? { kind: 'failed' }
          : !proposal
            ? candidates.isLoading
              ? { kind: 'loading' }
              : { kind: 'failed' }
            : proposal.candidates.length === 0
              ? { kind: 'none-fits' }
              : choice && pick
                ? {
                    kind: 'pick',
                    card: choice.card,
                    status: blocked.has(place.itemId) ? 'blocked' : pick.status,
                    isPinned: pins[place.itemId] === choice.card.id,
                  }
                : input.isRecalculating
                  ? { kind: 'loading' }
                  : { kind: 'no-pick' }
    return [
      {
        itemId: place.itemId,
        name: item.name,
        kind: item.kind,
        width: item.width,
        depth: item.depth,
        state,
        hasAlternatives: (proposal?.candidates.length ?? 0) > 0,
        refusal: input.refusal?.itemIds.includes(place.itemId)
          ? input.refusal.reason
          : null,
      },
    ]
  })

  const products = new Map(plan.products.map((entry) => [entry.id, entry]))
  const fixed = all.flatMap((place): FixedRowView[] => {
    const item = items.get(place.itemId)
    if (!item || place.role === 'place') return []
    const product =
      item.productId === undefined ? undefined : products.get(item.productId)
    return [
      {
        itemId: item.id,
        name: item.name,
        role: place.role,
        product: product
          ? {
              name: product.name,
              price: product.price ?? null,
              currency: product.currency ?? null,
              bought: product.bought === true,
              imageUrl: product.imageUrl ?? null,
            }
          : null,
      },
    ]
  })

  const solved = input.solved
  const note: ProposalNote | null =
    budget === null || solved === null
      ? null
      : !solved.feasible && solved.pinBlocked.length === 0
        ? {
            kind: 'too-small',
            minimum: solved.minimum,
            leaveOut: tooSmallLeaveOut(active, budget, currency, items),
          }
        : spent > budget
          ? { kind: 'over', by: spent - budget }
          : null

  const totals = new Map(
    roomSpending(plan, roomId).totals.map((total) => [
      total.currency,
      total.chosen,
    ]),
  )
  if (spent > 0) totals.set(currency, (totals.get(currency) ?? 0) + spent)

  return {
    rows,
    fixed,
    isEmpty: open.length === 0,
    meter:
      budget === null
        ? null
        : {
            spent,
            budget,
            over: spent > budget ? spent - budget : null,
            left: spent > budget ? null : budget - spent,
          },
    note,
    wholeRoom: [...totals.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([code, total]) => ({ currency: code, total })),
    choices,
    canApply:
      budget !== null &&
      !candidates.isLoading &&
      choices.length > 0 &&
      note === null &&
      blocked.size === 0,
  }
}

function tooSmallLeaveOut(
  active: ReadonlyArray<ProposalPlace>,
  budget: number,
  currency: BudgetCurrency,
  items: ReadonlyMap<string, { name: string }>,
): Array<{ itemId: string; name: string }> {
  const groups = active.map((place) => ({
    placeId: place.itemId,
    weight: place.weight,
    candidates: place.candidates,
    pinned: place.pinned,
  }))
  return placesToLeaveOut(groups, budget, stepFor(currency, budget)).map(
    (itemId) => ({ itemId, name: items.get(itemId)?.name ?? '' }),
  )
}
