import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { placeLimits, roomPlaces } from '#/domain'
import type {
  RoomBudget,
  PlaceLimits,
  PlanDocument,
  ProposalPlace,
  RoomPlace,
} from '#/domain'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { catalogueQueryOptions } from '#/features/catalogue/catalogueQuery'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'
import { marketCurrency } from '#/features/catalogue/marketLine'
import {
  CatalogueUnavailable,
  searchCatalogue,
} from '#/features/catalogue/remote'
import type {
  CatalogueCardView,
  CataloguePage,
} from '#/features/catalogue/remote'
import { useCatalogueMarket } from '#/features/catalogue/useCatalogueMarket'
import { useSettledPlan } from '#/features/catalogue/useSettledPlan'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import { budgetInMarket } from './roomSolve'
import {
  candidateRequests,
  mergeAnswers,
  nextCeiling,
  proposalPlaceOf,
  splitPlaces,
} from './roomCandidates'

interface Answer {
  data: CataloguePage | undefined
  isError: boolean
  isPending: boolean
  refetch: () => unknown
}

/** Kept outside the hook: a stable `combine` is run again only when an answer changed. */
const answersOf = (results: ReadonlyArray<Answer>): Answer[] =>
  results.map(({ data, isError, isPending, refetch }) => ({
    data,
    isError,
    isPending,
    refetch,
  }))

/** Asking again helps only when the server was not there; the rest will answer the same. */
const retry = (count: number, error: Error) =>
  error instanceof CatalogueUnavailable &&
  error.reason === 'unavailable' &&
  count < 1

interface JudgeInput {
  plan: PlanDocument
  fetched: ReadonlyArray<RoomPlace>
  cardsByPlace: ReadonlyMap<string, CatalogueCardView[]>
  withUnknown: boolean
  pins: Readonly<Record<string, string>>
}

interface Judged {
  /** What the places were judged from: they are current only while it is. */
  from: JudgeInput
  places: ProposalPlace[]
}

/**
 * The candidates for every place of a room: asked for over the catalogue's search (two sorts
 * per place, at most `MAX_PLACES` places), judged place by place against the settled plan with
 * a frame between places, and judged again when the plan, the answers, the switch or the pins
 * change. A place whose every request failed is in `failed` and holds nobody up; `retry` asks
 * for those again. The budget only raises the top price asked with (`nextCeiling`): moving it
 * down never asks again.
 */
export function useRoomCandidates(
  roomId: string,
  /** The room's budget as stored: only one in the market's currency raises the top price. */
  stored: RoomBudget | undefined,
  options: {
    withUnknown: boolean
    pins: Readonly<Record<string, string>>
  },
) {
  const { withUnknown, pins } = options
  const plan = useSettledPlan()
  const session = useSignedInState()
  const ownerId = session.user?.id ?? null
  const taste = useTasteProfile(ownerId)
  const hasProfile = taste.taste !== null
  const marketState = useCatalogueMarket(ownerId)
  const market: CatalogueMarket | null =
    ownerId === null || marketState.isPending
      ? null
      : (marketState.market ?? marketState.visitorMarket ?? 'cz')

  const { fetched, tooMany } = useMemo(
    () => splitPlaces(roomPlaces(plan, roomId)),
    [plan, roomId],
  )
  // A place is asked about with its limits as they were when it was first seen, so that moving
  // something in the room does not ask the catalogue again; the statuses follow the plan.
  const seenLimits = useRef(new Map<string, PlaceLimits | null>())
  const limits = useMemo(() => {
    const known = seenLimits.current
    for (const place of fetched)
      if (!known.has(place.itemId))
        known.set(place.itemId, placeLimits(plan, place.itemId))
    return new Map(
      fetched.flatMap((place) => {
        const value = known.get(place.itemId)
        return value ? [[place.itemId, value] as const] : []
      }),
    )
  }, [fetched, plan])

  const [ceiling, setCeiling] = useState<number | null | undefined>(undefined)
  const wantedCeiling =
    market === null
      ? ceiling
      : nextCeiling(
          budgetInMarket(stored, market).budget,
          marketCurrency(market),
          ceiling,
        )
  if (wantedCeiling !== ceiling) setCeiling(wantedCeiling)

  const isReady =
    ownerId !== null &&
    market !== null &&
    !taste.isPending &&
    ceiling !== undefined
  const requests = useMemo(
    () =>
      isReady
        ? candidateRequests(fetched, limits, ceiling, market, hasProfile)
        : [],
    [isReady, fetched, limits, ceiling, market, hasProfile],
  )
  const answers = useQueries({
    queries: requests.map((request) => ({
      // Its own last part: these are single pages, the finder's are infinite queries.
      queryKey: ['catalogue', ownerId, request.body, 'room-budget'] as const,
      queryFn: ({ signal }: { signal: AbortSignal }) => {
        if (ownerId === null) throw new CatalogueUnavailable('signed-out')
        return searchCatalogue(ownerId, request.body, signal)
      },
      ...catalogueQueryOptions,
      retry,
    })),
    combine: answersOf,
  })

  // The last page of every place and sort: shown while a new answer comes or when it is refused.
  const lastPages = useRef(new Map<string, CatalogueCardView[]>())
  const merged = useMemo(
    () =>
      mergeAnswers(
        requests.map((request, index) => {
          const answer = answers[index] as Answer | undefined
          return {
            itemId: request.itemId,
            sort: request.body.sort,
            page: answer?.data?.results,
            isPending: answer === undefined || answer.isPending,
            isError: answer?.isError === true,
          }
        }),
        lastPages.current,
      ),
    [requests, answers],
  )
  useEffect(() => {
    lastPages.current = merged.kept
  }, [merged])
  const { cardsByPlace, failed, isAsking } = merged

  const [judged, setJudged] = useState<Judged | null>(null)
  const judgeFrom = useMemo<JudgeInput>(
    () => ({ plan, fetched, cardsByPlace, withUnknown, pins }),
    [plan, fetched, cardsByPlace, withUnknown, pins],
  )
  useEffect(() => {
    let isCancelled = false
    void judgePlaces(judgeFrom, () => isCancelled).then((places) => {
      if (places) setJudged({ from: judgeFrom, places })
    })
    return () => {
      isCancelled = true
    }
  }, [judgeFrom])

  const cards = useMemo(
    () =>
      new Map([...cardsByPlace.values()].flat().map((card) => [card.id, card])),
    [cardsByPlace],
  )
  const isJudging = judged?.from !== judgeFrom
  return {
    places: judged?.places ?? [],
    cards,
    failed,
    tooMany,
    market,
    hasProfile,
    isLoading:
      session.isPending ||
      (ownerId !== null && (!isReady || isAsking || isJudging)),
    retry: () => {
      requests.forEach((_, index) => {
        if (answers[index]?.isError) void answers[index].refetch()
      })
    },
  }
}

/** Judges the places one by one, a frame apart; null when cancelled meanwhile. */
async function judgePlaces(
  input: JudgeInput,
  isCancelled: () => boolean,
): Promise<ProposalPlace[] | null> {
  const { plan, fetched, cardsByPlace, withUnknown, pins } = input
  const places: ProposalPlace[] = []
  for (const place of fetched) {
    const cards = cardsByPlace.get(place.itemId)
    if (!cards) continue
    // Typing and clicks go first: one place per frame.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    if (isCancelled()) return null
    places.push(
      proposalPlaceOf(plan, place, cards, withUnknown, pins[place.itemId]),
    )
  }
  return places
}
