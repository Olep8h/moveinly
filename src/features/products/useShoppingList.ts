import { useMemo } from 'react'
import { budgetOf, shoppingList } from '#/domain'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'

/** What is to be bought and what it adds up to, following the plan. */
export function useShoppingList() {
  const plan = useEditor((state) => state.plan)
  return useMemo(
    () => ({ lines: shoppingList(plan), budget: budgetOf(plan) }),
    [plan],
  )
}
