import { useDeferredValue, useState } from 'react'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import type { PlanDocument } from '#/domain'

/**
 * The plan for views that cost much to work out (the panel's statuses: one `fitForPlace` per
 * card, about 180 ms for 48 cards on a plan of 50 items and 20 doors): it does not follow a drag
 * or a held key, only where it ended, and comes at low priority so typing and clicks go first.
 */
export function useSettledPlan(): PlanDocument {
  const plan = useEditor((state) => state.plan)
  const isGesture = useEditor((state) => state.isHistoryGroupOpen)
  const [settled, setSettled] = useState(plan)
  if (!isGesture && settled !== plan) setSettled(plan)
  return useDeferredValue(settled)
}
