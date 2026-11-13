import { createEmptyPlan } from '#/domain'
import type { PlanDocument } from '#/domain'
import type { createHistory } from './history'
import type { GetState, HistorySlice } from './types'

export type PlanHistory = ReturnType<typeof createHistory<PlanDocument>>

/**
 * `restore` puts a plan from the history back into the store; it lives beside the subscription
 * that records the history (`editorStore.ts`), because the two share the "is restoring" flag.
 */
export function createHistorySlice(
  get: GetState,
  history: PlanHistory,
  restore: (snapshot: PlanDocument | undefined) => void,
): HistorySlice {
  return {
    plan: createEmptyPlan(),

    canUndo: false,
    canRedo: false,
    undo: () => restore(history.undo(get().plan)),
    redo: () => restore(history.redo(get().plan)),
    beginHistoryGroup: () => history.beginGroup(),
    endHistoryGroup: () => history.endGroup(),
  }
}
