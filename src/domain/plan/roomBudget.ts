// The set of products for a room under a budget (room budget, D1, spec 2 and 4). Every place
// (an empty stand-in) gets one candidate; the set has the highest value whose cost, with every
// price rounded up to a step, stays within the budget. A group knapsack over cost units:
// small, exact and deterministic.
import { catalogueKindsFor } from '../catalogue/kinds'
import type { FitStatus } from './fitRanking'
import { itemsInRoom } from './roomItems'
import type { Item, PlanDocument } from './schema'

export type PlaceRole = 'place' | 'chosen' | 'not-in-catalogue' | 'locked'
export type PlaceWeight = 1 | 2 | 3

export interface RoomPlace {
  itemId: string
  kind: string
  role: PlaceRole
  weight: PlaceWeight
}

const HEAVY = new Set([
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_u',
  'bed',
  'bed_single',
  'wardrobe',
  'table',
  'table_round',
  'desk',
  'sideboard',
  'dresser',
])
const MIDDLE = new Set([
  'armchair',
  'bookshelf',
  'shelf',
  'tv_stand',
  'coffee_table',
  'chair',
  'office_chair',
  'bar_stool',
  'bench',
  'shoe_cabinet',
  'bathroom_cabinet',
  'nightstand',
])

/** How much a kind matters in a room's set: 3 the big pieces, 2 the middle ones, 1 the rest. */
export function kindWeight(kind: string): PlaceWeight {
  if (HEAVY.has(kind)) return 3
  if (MIDDLE.has(kind)) return 2
  return 1
}

function roleOf(item: Item): PlaceRole {
  if (item.productId !== undefined) return 'chosen'
  if (catalogueKindsFor(item.kind).length === 0) return 'not-in-catalogue'
  if (item.locked === true) return 'locked'
  return 'place'
}

/**
 * Every item in the room with its role in the set: weight first (descending), then the larger
 * footprint, then the id. Only `place` entries take a product.
 */
export function roomPlaces(plan: PlanDocument, roomId: string): RoomPlace[] {
  return itemsInRoom(plan, roomId)
    .map((item) => ({
      place: {
        itemId: item.id,
        kind: item.kind,
        role: roleOf(item),
        weight: kindWeight(item.kind),
      },
      area: item.width * item.depth,
    }))
    .sort(
      (a, b) =>
        b.place.weight - a.place.weight ||
        b.area - a.area ||
        compareIds(a.place.itemId, b.place.itemId),
    )
    .map((entry) => entry.place)
}

export interface SetCandidate {
  id: string
  /** In minor units of the budget's currency. */
  price: number
  /** The taste match, 0-1; null without a profile. */
  score: number | null
  status: Exclude<FitStatus, 'no'>
}

export interface SetGroup {
  placeId: string
  weight: PlaceWeight
  candidates: SetCandidate[]
  /** A candidate the person chose: the group takes only it. */
  pinned?: string
}

export interface ChosenSet {
  /** placeId -> candidate id; empty when infeasible. */
  picks: Record<string, string>
  /** Sum of real prices of the picks. */
  total: number
  feasible: boolean
  /** Least budget that is feasible: sum over groups of the cheapest candidate rounded up to a step. */
  minimum: number
}

const BASE_STEP: Record<'CZK' | 'EUR', number> = { CZK: 10_000, EUR: 400 }
/** A budget is cut into at most this many steps, so the knapsack stays quick (O12). */
export const MAX_STEPS = 2000

/** The knapsack's step: 100 Kč or 4 EUR, grown in whole base steps so a budget is at most `MAX_STEPS` of them. */
export function stepFor(currency: 'CZK' | 'EUR', budget: number): number {
  const base = BASE_STEP[currency]
  const least = Math.ceil(Math.max(0, budget) / MAX_STEPS)
  return Math.max(1, Math.ceil(least / base)) * base
}

const FACTOR: Record<SetCandidate['status'], number> = {
  fits: 1,
  snug: 0.9,
  unknown: 0.8,
}

/** What a candidate is worth to the set (spec 2A): weight, taste (0.5 without a profile) and fit. */
export function candidateValue(
  weight: PlaceWeight,
  candidate: SetCandidate,
): number {
  return Math.round(
    1000 * weight * (candidate.score ?? 0.5) * FACTOR[candidate.status],
  )
}

/** Plain code-unit order, the same in every locale. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

interface Choice {
  candidate: SetCandidate
  cost: number
  value: number
}

/** The candidates a group may take, sorted by id; empty groups are skipped by the callers. */
function choicesOf(group: SetGroup, step: number): Choice[] {
  const allowed =
    group.pinned === undefined
      ? group.candidates
      : group.candidates.filter((entry) => entry.id === group.pinned)
  return [...allowed]
    .sort((a, b) => compareIds(a.id, b.id))
    .map((candidate) => ({
      candidate,
      cost: Math.ceil(candidate.price / step),
      value: candidateValue(group.weight, candidate),
    }))
}

function cheapestCost(choices: ReadonlyArray<Choice>): number {
  return Math.min(...choices.map((choice) => choice.cost))
}

/**
 * One candidate for every group that has any, of the highest total value whose rounded cost is
 * within the budget; ties go to the lower sum of real prices, then to the lower candidate ids.
 * Infeasible (no picks) when even the cheapest set costs more than the budget.
 */
export function chooseSet(
  groups: ReadonlyArray<SetGroup>,
  budget: number,
  step: number,
): ChosenSet {
  const lists = groups
    .map((group) => ({ group, choices: choicesOf(group, step) }))
    .filter((entry) => entry.choices.length > 0)
  const minimum =
    lists.reduce((sum, entry) => sum + cheapestCost(entry.choices), 0) * step
  const capacity = Math.floor(Math.max(0, budget) / step)
  if (minimum > capacity * step)
    return { picks: {}, total: 0, feasible: false, minimum }

  const width = capacity + 1
  // Best value and price of a set of the groups so far that costs at most `c` units.
  let value = new Float64Array(width)
  let price = new Float64Array(width)
  let reachable = new Uint8Array(width).fill(1)
  const back = new Int32Array(lists.length * width).fill(-1)
  lists.forEach(({ choices }, index) => {
    const nextValue = new Float64Array(width)
    const nextPrice = new Float64Array(width)
    const nextReachable = new Uint8Array(width)
    for (let c = 0; c < width; c++) {
      let best = -1
      choices.forEach((choice, k) => {
        const rest = c - choice.cost
        if (rest < 0 || reachable[rest] === 0) return
        const v = value[rest] + choice.value
        const p = price[rest] + choice.candidate.price
        if (
          best < 0 ||
          v > nextValue[c] ||
          (v === nextValue[c] && p < nextPrice[c])
        ) {
          best = k
          nextValue[c] = v
          nextPrice[c] = p
        }
      })
      if (best >= 0) {
        nextReachable[c] = 1
        back[index * width + c] = best
      }
    }
    value = nextValue
    price = nextPrice
    reachable = nextReachable
  })

  const picks: Record<string, string> = {}
  let c = capacity
  for (let index = lists.length - 1; index >= 0; index--) {
    const { group, choices } = lists[index]
    const choice = choices[back[index * width + c]]
    picks[group.placeId] = choice.candidate.id
    c -= choice.cost
  }
  return { picks, total: price[capacity], feasible: true, minimum }
}

/**
 * The places to leave out so the rest fits the budget: the lightest first, and among equals the
 * one whose cheapest candidate is dearest. Never a pinned place; empty when the set is feasible
 * already, or when leaving out every unpinned place would still not make it feasible.
 */
export function placesToLeaveOut(
  groups: ReadonlyArray<SetGroup>,
  budget: number,
  step: number,
): string[] {
  const capacity = Math.floor(Math.max(0, budget) / step)
  const lists = groups
    .map((group) => ({ group, choices: choicesOf(group, step) }))
    .filter((entry) => entry.choices.length > 0)
    .map(({ group, choices }) => ({ group, cost: cheapestCost(choices) }))
  let total = lists.reduce((sum, entry) => sum + entry.cost, 0)
  if (total <= capacity) return []
  const order = lists
    .filter((entry) => entry.group.pinned === undefined)
    .sort(
      (a, b) =>
        a.group.weight - b.group.weight ||
        b.cost - a.cost ||
        compareIds(a.group.placeId, b.group.placeId),
    )
  const left: string[] = []
  for (const entry of order) {
    left.push(entry.group.placeId)
    total -= entry.cost
    if (total <= capacity) return left
  }
  return []
}
