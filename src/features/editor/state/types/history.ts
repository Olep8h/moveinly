import type { PlanDocument } from '#/domain'

/** The plan document and its undo history. */
export interface HistorySlice {
  plan: PlanDocument

  /** True when there is a change to take back, or one to bring back. */
  canUndo: boolean
  canRedo: boolean
  /**
   * Takes back the last change to rooms, walls, openings and furniture.
   * The plan image is not part of the history: it is set up once, and its file is not kept after removal.
   */
  undo: () => void
  redo: () => void
  /** Takes back the last step and forgets it, for an action that failed half-way: nothing to redo. */
  discardLastStep: () => void
  /** Everything changed until `endHistoryGroup` is one undo step: a drag, a held arrow key. */
  beginHistoryGroup: () => void
  /** True between `beginHistoryGroup` and `endHistoryGroup`: views that cost much may wait for the end. */
  isHistoryGroupOpen: boolean
  endHistoryGroup: () => void
  /** Names the step `undo` would take back (it keeps its name through undo and redo); null when there is none. */
  lastHistoryStep: () => number | null
}
