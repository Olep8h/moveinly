import { useDeferredValue, useMemo, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { productInputOf } from '#/features/catalogue/cardProduct'
import { marketCurrency } from '#/features/catalogue/marketLine'
import { returnAddress } from '#/features/catalogue/returnAddress'
import { useSettledPlan } from '#/features/catalogue/useSettledPlan'
import {
  useEditor,
  useEditorStore,
} from '#/features/editor/state/EditorStoreProvider'
import type { RoomSetRefusal } from '#/features/editor/state/types'
import { track } from '#/features/events/track'
import { useMarkChoseFromCatalogue } from '#/features/projects/useMarkChoseFromCatalogue'
import { roomProposalView } from './roomProposalView'
import { budgetInMarket, solveKey, solveRoom } from './roomSolve'
import type { RoomProposal } from '#/domain'
import { useRoomCandidates } from './useRoomCandidates'

export type RoomBudgetPanelView = 'signed-out' | 'loading' | 'error' | 'ready'

/**
 * Everything "Furnish within a budget" shows for a room: the budget (the room's, in the market's
 * currency; another currency is not converted, Review Focus 6), the candidates, the set as last
 * solved with the person's pins over it, and what the person may do. `draft` is the budget while
 * the slider is held: the set follows it without asking the catalogue again.
 */
export function useRoomBudget(roomId: string, onApplied: () => void) {
  const store = useEditorStore()
  const room = useEditor((state) =>
    state.plan.rooms.find((entry) => entry.id === roomId),
  )
  const plan = useSettledPlan()
  const session = useSignedInState()
  const markChosen = useMarkChoseFromCatalogue()
  const here = returnAddress(
    useRouterState({ select: (state) => state.location.href }),
  )

  const [pins, setPins] = useState<Record<string, string>>({})
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set())
  const [withUnknown, setWithUnknown] = useState(false)
  const [round, setRound] = useState(0)
  const [draft, setDraft] = useState<number | null>(null)
  // A budget is being typed and not drafted yet (the field waits for a pause, `useBudgetField`).
  const [isTyping, setTyping] = useState(false)
  const [refusal, setRefusal] = useState<{
    itemIds: string[]
    reason: RoomSetRefusal
  } | null>(null)

  // The candidates are asked with the stored budget's top price; the market comes with them.
  const asked = useRoomCandidates(roomId, room?.budget, {
    withUnknown,
    pins,
  })
  const { places, cards, failed, tooMany, isLoading } = asked
  const candidates = useMemo(
    () => ({ places, cards, failed, tooMany, isLoading }),
    [places, cards, failed, tooMany, isLoading],
  )
  // Unknown until the market is: nothing is written before (Review Focus 6). Amounts are shown
  // in CZK meanwhile, but there is no budget then to show.
  const knownCurrency =
    asked.market === null ? null : marketCurrency(asked.market)
  const currency = knownCurrency ?? 'CZK'
  const { budget, otherCurrency } = budgetInMarket(room?.budget, asked.market)
  // Solving takes tens of milliseconds on a large plan (`roomProposal.timing.test.ts`): the set
  // follows the slider at low priority, so the slider and the field never wait for it.
  const shown = useDeferredValue(draft ?? budget)
  const isRecalculating = isTyping || shown !== (draft ?? budget)

  // Solved again only when what it is solved from changes; a pin alone changes nothing else.
  const key = solveKey(candidates.places, leftOut, shown, round)
  const [solved, setSolved] = useState<{
    key: string
    proposal: RoomProposal | null
  } | null>(null)
  let current = solved
  if (current?.key !== key) {
    current = {
      key,
      proposal: solveRoom(plan, candidates.places, leftOut, shown, currency),
    }
    setSolved(current)
  }
  const proposal = current.proposal

  const view = useMemo(
    () =>
      roomProposalView({
        plan,
        roomId,
        candidates,
        budget: shown,
        currency,
        leftOut,
        pins,
        solved: proposal,
        refusal,
        isRecalculating,
      }),
    [
      plan,
      roomId,
      candidates,
      shown,
      currency,
      leftOut,
      pins,
      proposal,
      refusal,
      isRecalculating,
    ],
  )

  const isSignedOut = !session.isPending && session.user === null
  const openPlaces = view.rows.length
  const panelView: RoomBudgetPanelView = isSignedOut
    ? 'signed-out'
    : session.isPending
      ? 'loading'
      : openPlaces > 0 && view.rows.every((row) => row.state.kind === 'failed')
        ? 'error'
        : openPlaces > 0 &&
            view.rows.every((row) => row.state.kind === 'loading')
          ? 'loading'
          : 'ready'

  const commitBudget = (amount: number) => {
    setDraft(null)
    setTyping(false)
    setRefusal(null)
    if (knownCurrency === null || amount === budget) return
    store.getState().setRoomBudget(roomId, { amount, currency: knownCurrency })
  }

  return {
    room,
    view,
    panelView,
    here,
    currency,
    /** The market's currency; null while the market is unknown (nothing is written then). */
    knownCurrency,
    budget,
    /** The budget the set is shown for: the slider's while it is held. */
    shownBudget: shown,
    otherCurrency,
    /** The judged places, for their alternatives. */
    places: candidates.places,
    cards: candidates.cards,
    market: asked.market,
    hasProfile: asked.hasProfile,
    withUnknown,
    retry: asked.retry,
    setDraft,
    setTyping,
    commitBudget,
    setWithUnknown: (value: boolean) => {
      setRefusal(null)
      setWithUnknown(value)
    },
    /** The person chose a product for a place: it is pinned, nothing else changes (spec 3C). */
    pin: (itemId: string, cardId: string) => {
      setRefusal(null)
      setPins((before) => ({ ...before, [itemId]: cardId }))
    },
    /** "Let us choose": the pin goes and the set is solved again. */
    unpin: (itemId: string) => {
      setRefusal(null)
      setPins((before) => {
        const { [itemId]: _dropped, ...rest } = before
        return rest
      })
      setRound((count) => count + 1)
    },
    rebalance: () => {
      setRefusal(null)
      setRound((count) => count + 1)
    },
    setIncluded: (itemId: string, isIncluded: boolean) => {
      setRefusal(null)
      setLeftOut((before) => {
        const next = new Set(before)
        if (isIncluded) next.delete(itemId)
        else next.add(itemId)
        return next
      })
    },
    leaveOut: (itemIds: ReadonlyArray<string>) => {
      setRefusal(null)
      setLeftOut((before) => new Set([...before, ...itemIds]))
    },
    apply: () => {
      const result = store.getState().applyRoomProposal(
        roomId,
        view.choices.map((choice) => ({
          itemId: choice.itemId,
          product: productInputOf(choice.card),
        })),
      )
      if (result.kind === 'refused') {
        setRefusal({ itemIds: result.itemIds, reason: result.reason })
        return
      }
      track('budget_applied')
      // "Choose one from the catalogue" in the getting-started list.
      markChosen()
      onApplied()
    },
  }
}

export type RoomBudgetState = ReturnType<typeof useRoomBudget>
