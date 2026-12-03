import type { PlanDocument } from '#/domain'
import type { createHistory } from './history'
import type { GetState, HistorySlice, SetState } from './types'

export type PlanHistory = ReturnType<typeof createHistory<PlanDocument>>

/**
 * `restore` puts a plan from the history back into the store; it lives beside the subscription
 * that records the history (`editorStore.ts`), because the two share the "is restoring" flag.
 */
export function createHistorySlice(
  set: SetState,
  get: GetState,
  history: PlanHistory,
  restore: (snapshot: PlanDocument | undefined) => void,
  initialPlan: PlanDocument,
): HistorySlice {
  return {
    plan: initialPlan,

    canUndo: false,
    canRedo: false,
    undo: () => {
      const state = get()
      // While something is being drawn, "undo" is about the drawing, not about the plan:
      // one corner back for a room drawn by points, otherwise the drawing is called off.
      if (state.draftPolygon) state.removeLastDraftPolygonPoint()
      else if (state.draftRect || state.draftWall) state.clearDraft()
      else restore(history.undo(state.plan))
    },
    redo: () => {
      const state = get()
      if (state.draftPolygon || state.draftRect || state.draftWall) return
      restore(history.redo(state.plan))
    },
    discardLastStep: () => restore(history.discard()),
    beginHistoryGroup: () => {
      history.beginGroup()
      if (!get().isHistoryGroupOpen) set({ isHistoryGroupOpen: true })
    },
    endHistoryGroup: () => {
      history.endGroup()
      if (get().isHistoryGroupOpen) set({ isHistoryGroupOpen: false })
    },
    isHistoryGroupOpen: false,
    lastHistoryStep: () => history.lastStep,
  }
}
