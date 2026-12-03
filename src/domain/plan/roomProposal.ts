// A room's set standing together (room budget, D1, spec 4). Every candidate was judged alone;
// the set chosen under the budget is stood on a copy of the plan place by place, in the order
// given (weight first), each product where `placementFor` puts it. A pick that does not stand
// next to the ones before it is taken out of its place's candidates and the set is chosen
// again, at most `JOINT_ROUNDS` times; a place still crowded after that gets no product (O10).
// A pin is never replaced: a pin that does not stand is reported, and the set is not feasible.
import { fitForPlace } from './fitRanking'
import { placementFor, shapeFor } from './placement'
import { productItem } from './productPlace'
import type { ProductBox } from './productPlace'
import { candidateValue, chooseSet, compareIds } from './roomBudget'
import type { ChosenSet, SetCandidate, SetGroup } from './roomBudget'
import type { PlaceWeight } from './roomPlaces'
import type { PlanDocument } from './schema'

export interface ProposalCandidate extends SetCandidate {
  /** The card's sides; the stand-in's own for a side the card does not state. */
  box: ProductBox
}

export interface ProposalPlace {
  itemId: string
  weight: PlaceWeight
  candidates: ProposalCandidate[]
  pinned?: string
}

export interface RoomProposal extends ChosenSet {
  /** Places whose every candidate was crowded out by the rest of the set (O10). */
  crowded: string[]
  /** Pinned places whose pin no longer fits next to the others (Review Focus 5). */
  pinBlocked: string[]
}

export const JOINT_ROUNDS = 3

export interface Standing {
  /** Places whose pick did not stand, pins excluded. */
  failed: string[]
  pinBlocked: string[]
}

/** Stands the picks on a copy of the plan in the order of `places`. */
function standPicks(
  plan: PlanDocument,
  places: ReadonlyArray<ProposalPlace>,
  picks: Readonly<Record<string, string>>,
): Standing {
  let copy = plan
  const failed: string[] = []
  const pinBlocked: string[] = []
  for (const place of places) {
    const pick = place.candidates.find(
      (entry) => entry.id === picks[place.itemId],
    )
    if (!pick) continue
    const item = copy.items.find((entry) => entry.id === place.itemId)
    const size = item && {
      width: pick.box.width,
      depth: pick.box.depth,
      height: pick.box.height ?? item.height,
    }
    const placement =
      item && size && fitForPlace(copy, place.itemId, size)?.status !== 'no'
        ? placementFor(copy, place.itemId, pick.box)
        : null
    if (!item || !placement) {
      ;(place.pinned === pick.id ? pinBlocked : failed).push(place.itemId)
      continue
    }
    const standing = productItem(
      item,
      pick.box,
      placement.centre,
      shapeFor(item, pick.box),
    )
    copy = {
      ...copy,
      items: copy.items.map((entry) =>
        entry.id === item.id ? standing : entry,
      ),
    }
  }
  return { failed, pinBlocked }
}

/**
 * Stands the picks as they are (no choosing again) on a copy of the plan, in the order of
 * `places`: the places whose pick does not stand next to the ones before it, pins apart. For a
 * set the person changed by hand since it was proposed (a swap).
 */
export function picksThatDoNotStand(
  plan: PlanDocument,
  places: ReadonlyArray<ProposalPlace>,
  picks: Readonly<Record<string, string>>,
): Standing {
  return standPicks(plan, places, picks)
}

function priceOf(
  places: ReadonlyArray<ProposalPlace>,
  picks: Record<string, string>,
): number {
  let total = 0
  for (const place of places) {
    const pick = place.candidates.find(
      (entry) => entry.id === picks[place.itemId],
    )
    if (pick) total += pick.price
  }
  return total
}

/** The set under the budget whose products stand together on the plan. */
export function proposeRoomSet(
  plan: PlanDocument,
  places: ReadonlyArray<ProposalPlace>,
  budget: number,
  step: number,
): RoomProposal {
  const removed = new Map<string, Set<string>>()
  const groupsNow = (): SetGroup[] =>
    places.map((place) => ({
      placeId: place.itemId,
      weight: place.weight,
      pinned: place.pinned,
      candidates: place.candidates.filter(
        (entry) => !removed.get(place.itemId)?.has(entry.id),
      ),
    }))
  const crowdedNow = (extra: ReadonlyArray<string> = []) =>
    places
      .filter(
        (place) =>
          extra.includes(place.itemId) ||
          (place.candidates.length > 0 &&
            place.candidates.every((entry) =>
              removed.get(place.itemId)?.has(entry.id),
            )),
      )
      .map((place) => place.itemId)

  /** A round's set with the places that did not stand left without a product. */
  const settle = (
    set: ChosenSet,
    failed: ReadonlyArray<string>,
    pinBlocked: string[],
  ): RoomProposal => {
    const picks = Object.fromEntries(
      Object.entries(set.picks).filter(
        ([placeId]) => !failed.includes(placeId),
      ),
    )
    return {
      ...set,
      picks,
      total: priceOf(places, picks),
      feasible: pinBlocked.length === 0,
      crowded: crowdedNow(failed),
      pinBlocked,
    }
  }

  let last: { set: ChosenSet; standing: Standing } | null = null
  for (let round = 1; ; round++) {
    const set = chooseSet(groupsNow(), budget, step)
    if (!set.feasible) {
      // Taking the crowded-out picks away left no set within the budget: the round before
      // stands, only its crowded places go without a product (O10).
      if (last)
        return settle(last.set, last.standing.failed, last.standing.pinBlocked)
      return { ...set, crowded: crowdedNow(), pinBlocked: [] }
    }
    const standing = standPicks(plan, places, set.picks)
    const { failed, pinBlocked } = standing
    if (failed.length === 0 || round === JOINT_ROUNDS)
      return settle(set, failed, pinBlocked)
    last = { set, standing }
    for (const placeId of failed) {
      const out = removed.get(placeId) ?? new Set<string>()
      out.add(set.picks[placeId])
      removed.set(placeId, out)
    }
  }
}

export interface Alternative {
  candidate: ProposalCandidate
  /** Price against the current pick of the place (minor units); the price itself when it has none. */
  delta: number
  /** True when the set would still be within the budget with this candidate in the place. */
  within: boolean
  current: boolean
}

/**
 * Every candidate of a place, to swap the current pick for: the ones within the budget first,
 * then by value, then by price, then by id. "Within" is measured as the knapsack measures, with
 * every price rounded up to `step`, so a candidate offered as within is one the set can take.
 */
export function alternativesFor(
  proposal: RoomProposal,
  places: ReadonlyArray<ProposalPlace>,
  place: ProposalPlace,
  budget: number,
  step: number,
): Alternative[] {
  const rounded = (price: number) => Math.ceil(price / step) * step
  const priceOfPick = (entry: ProposalPlace) =>
    entry.candidates.find(
      (candidate) => candidate.id === proposal.picks[entry.itemId],
    )?.price
  const others = places
    .filter((entry) => entry.itemId !== place.itemId)
    .reduce((sum, entry) => {
      const price = priceOfPick(entry)
      return price === undefined ? sum : sum + rounded(price)
    }, 0)
  const currentId = proposal.picks[place.itemId]
  const currentPrice = priceOfPick(place) ?? 0
  return place.candidates
    .map((candidate) => ({
      candidate,
      delta: candidate.price - currentPrice,
      within: others + rounded(candidate.price) <= budget,
      current: candidate.id === currentId,
      value: candidateValue(place.weight, candidate),
    }))
    .sort(
      (a, b) =>
        Number(b.within) - Number(a.within) ||
        b.value - a.value ||
        a.candidate.price - b.candidate.price ||
        compareIds(a.candidate.id, b.candidate.id),
    )
    .map(({ value: _value, ...alternative }) => alternative)
}
