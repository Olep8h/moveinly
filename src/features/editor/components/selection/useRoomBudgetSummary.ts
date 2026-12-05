import { useMemo } from 'react'
import { roomPlaces, roomSpending } from '#/domain'
import { useRolledValues } from '#/lib/useRolledValues'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import { roomBudgetLines } from './roomBudgetText'
import type { Room } from '#/domain'

/**
 * A room card's budget block: its words, worked out again whenever the plan changes (the sums roll
 * to their new values, A4), and opening the panel.
 */
export function useRoomBudgetSummary(room: Room) {
  const plan = useEditor((state) => state.plan)
  const openRoomBudget = useEditor((state) => state.openRoomBudget)
  const locale = getLocale()
  const spending = useMemo(() => roomSpending(plan, room.id), [plan, room.id])
  const places = useMemo(() => roomPlaces(plan, room.id), [plan, room.id])
  const sums = useRolledValues(
    spending.totals.flatMap((total) => [
      total.chosen,
      total.bought,
      total.toBuy,
    ]),
    spending.totals.map((total) => total.currency).join(),
  )
  const shown = {
    ...spending,
    totals: spending.totals.map((total, index) => ({
      currency: total.currency,
      chosen: sums[index * 3] ?? total.chosen,
      bought: sums[index * 3 + 1] ?? total.bought,
      toBuy: sums[index * 3 + 2] ?? total.toBuy,
    })),
  }
  const lines = roomBudgetLines(room.budget, shown, places, locale)
  return { lines, open: () => openRoomBudget(room.id) }
}
