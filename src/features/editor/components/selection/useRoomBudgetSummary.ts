import { useMemo } from 'react'
import { roomPlaces, roomSpending } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import { roomBudgetLines } from './roomBudgetText'
import type { Room } from '#/domain'

/** A room card's budget block: its words, worked out again whenever the plan changes, and opening the panel. */
export function useRoomBudgetSummary(room: Room) {
  const plan = useEditor((state) => state.plan)
  const openRoomBudget = useEditor((state) => state.openRoomBudget)
  const locale = getLocale()
  const lines = useMemo(
    () =>
      roomBudgetLines(
        room.budget,
        roomSpending(plan, room.id),
        roomPlaces(plan, room.id),
        locale,
      ),
    [plan, room.budget, room.id, locale],
  )
  return { lines, open: () => openRoomBudget(room.id) }
}
