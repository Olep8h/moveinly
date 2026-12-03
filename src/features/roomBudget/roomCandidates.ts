// Candidates for a room's places (room budget, D1, spec 4): which places are asked about, what
// is asked (two sorts per place over the catalogue's own search), the top price the answers
// cover, and each place with its candidates judged against the plan as `placeJudge` judges the
// finder's cards. Pure; `useRoomCandidates` does the asking.
import { catalogueKindsFor } from '#/domain'
import type {
  PlaceLimits,
  PlanDocument,
  ProposalCandidate,
  ProposalPlace,
  RoomPlace,
} from '#/domain'
import { ghostSizeOf } from '#/features/catalogue/cardProduct'
import { searchBody } from '#/features/catalogue/catalogueQuery'
import type {
  CatalogueMarket,
  CatalogueSearchBody,
} from '#/features/catalogue/catalogueQuery'
import { placeJudge, reachFor } from '#/features/catalogue/placeJudge'
import type { CatalogueCardView } from '#/features/catalogue/remote'

/** At most this many places get candidates (O11): the catalogue takes 60 searches a minute. */
export const MAX_PLACES = 12

/** The places asked about, the heaviest first, and the ones left for later (`tooMany`). */
export function splitPlaces(places: ReadonlyArray<RoomPlace>): {
  fetched: RoomPlace[]
  tooMany: string[]
} {
  // A stable sort: places of one weight keep `roomPlaces`' order (the larger first).
  const open = places
    .filter((place) => place.role === 'place')
    .sort((a, b) => b.weight - a.weight)
  return {
    fetched: open.slice(0, MAX_PLACES),
    tooMany: open.slice(MAX_PLACES).map((place) => place.itemId),
  }
}

/** The top price is asked in steps of 10 000 Kč or 400 EUR, so small budget moves stay cached. */
const CEILING_STEP: Record<'CZK' | 'EUR', number> = {
  CZK: 1_000_000,
  EUR: 40_000,
}

/**
 * The top price to ask with for this budget, given the one asked with so far (`undefined`: none
 * yet; null: asked with no top, which covers every budget). It changes only when the budget goes
 * above it: a lower budget is a subset of what is there.
 */
export function nextCeiling(
  budget: number | null,
  currency: 'CZK' | 'EUR',
  current: number | null | undefined,
): number | null {
  if (current === null) return null
  if (budget === null) return current ?? null
  if (current !== undefined && budget <= current) return current
  const step = CEILING_STEP[currency]
  return Math.max(1, Math.ceil(budget / step)) * step
}

/**
 * Per place: sort `taste` and sort `price-asc` (only `price-asc` without a profile), both with the
 * place's limits; in stock, as the finder opens; the server's default page. Only the taste sort
 * carries the top price: the cheapest page is the same under any top, so a raise re-asks the
 * taste sort alone (12 searches, not 24: the catalogue takes 60 a minute).
 */
export function candidateRequests(
  places: ReadonlyArray<RoomPlace>,
  limits: ReadonlyMap<string, PlaceLimits>,
  ceiling: number | null,
  market: CatalogueMarket,
  hasProfile: boolean,
): Array<{ itemId: string; body: CatalogueSearchBody }> {
  const sorts = hasProfile
    ? (['taste', 'price-asc'] as const)
    : (['price-asc'] as const)
  return places.flatMap((place) =>
    sorts.map((sort) => ({
      itemId: place.itemId,
      body: searchBody(
        {
          kinds: catalogueKindsFor(place.kind),
          sort,
          ...(ceiling === null || sort === 'price-asc'
            ? {}
            : { maxPrice: ceiling }),
          palettes: [],
          materials: [],
          inStock: true,
          market,
        },
        limits.get(place.itemId) ?? null,
        false,
      ),
    })),
  )
}

/**
 * The place with its candidates: the cards merged (one per id), judged against the plan around
 * the place; `no` is dropped, `unknown` too unless `withUnknown`. A pin stays while its card is
 * there, also when it no longer fits (as `unknown`: the joint check then says it is blocked).
 */
export function proposalPlaceOf(
  plan: PlanDocument,
  place: RoomPlace,
  cards: ReadonlyArray<CatalogueCardView>,
  withUnknown: boolean,
  pinned?: string,
): ProposalPlace {
  const item = plan.items.find((entry) => entry.id === place.itemId)
  if (!item)
    return { itemId: place.itemId, weight: place.weight, candidates: [] }
  const unique = [...new Map(cards.map((card) => [card.id, card])).values()]
  const judge = placeJudge(plan, place.itemId, reachFor(unique))
  const candidates: ProposalCandidate[] = []
  let isPinThere = false
  for (const card of unique) {
    const isPin = card.id === pinned
    const { status } = judge.fitOf(card)
    if (!isPin && (status === 'no' || (status === 'unknown' && !withUnknown)))
      continue
    isPinThere ||= isPin
    candidates.push({
      id: card.id,
      price: card.price,
      score: card.score,
      status: status === 'no' ? 'unknown' : status,
      box: ghostSizeOf(card, item),
    })
  }
  return {
    itemId: place.itemId,
    weight: place.weight,
    candidates,
    ...(isPinThere ? { pinned } : {}),
  }
}

/** One request's answer as the merge sees it. */
export interface AnswerSlot {
  itemId: string
  sort: string
  /** The answer's cards; undefined while none has come. */
  page: CatalogueCardView[] | undefined
  isPending: boolean
  isError: boolean
}

/**
 * The cards per place from the answers. A sort whose new answer is still coming or was refused
 * (429, the server away) keeps its last page (`previous`, by place and sort), so the rows do not
 * go back to loading on a raise and a place keeps its cards on a refusal. A place is `failed` only
 * when every sort of it failed with nothing to keep. `kept` is `previous` with the new pages.
 */
export function mergeAnswers(
  slots: ReadonlyArray<AnswerSlot>,
  previous: ReadonlyMap<string, CatalogueCardView[]>,
): {
  cardsByPlace: Map<string, CatalogueCardView[]>
  failed: string[]
  isAsking: boolean
  kept: Map<string, CatalogueCardView[]>
} {
  const kept = new Map(previous)
  const cardsByPlace = new Map<string, CatalogueCardView[]>()
  const isFailed = new Map<string, boolean>()
  let isAsking = false
  for (const slot of slots) {
    const key = `${slot.itemId}|${slot.sort}`
    if (slot.isPending) isAsking = true
    if (slot.page) kept.set(key, slot.page)
    const page = slot.page ?? previous.get(key)
    if (page)
      cardsByPlace.set(slot.itemId, [
        ...(cardsByPlace.get(slot.itemId) ?? []),
        ...page,
      ])
    isFailed.set(
      slot.itemId,
      (isFailed.get(slot.itemId) ?? true) && slot.isError && !page,
    )
  }
  return {
    cardsByPlace,
    failed: [...isFailed].flatMap(([itemId, failed]) =>
      failed ? [itemId] : [],
    ),
    isAsking,
    kept,
  }
}
