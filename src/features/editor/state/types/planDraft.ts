import type { Layout, PlanDocument } from '#/domain'

/** The box of a flat is being divided into rooms. */
export interface DivideGuideState {
  layout: Layout
}

/** A draft from "Plan from a picture" put on the plan the editor opened with (see `planDraftSlice.ts`). */
export interface PlanDraftSlice {
  /** "Divide it with walls" is open, for a flat of this layout; null when it is not. */
  divideGuide: DivideGuideState | null
  setDivideGuide: (guide: DivideGuideState | null) => void
  /**
   * Puts a draft's rooms, walls and openings on the plan as one undo step; the plan image stays
   * the one the plan has. Says what was added in the message with "Undo". False when nothing was
   * changed (the draft is empty). With a `layout` the plan is a box made from the flat's size:
   * the message says so, and "Divide it with walls" opens.
   */
  applyPlanDraft: (draft: PlanDocument, layout?: Layout) => boolean
  /**
   * The "Undo" of the message about a draft: takes the draft's step back, only while it is still
   * the last one (else the notice `choice-not-last`), and shows the whole sheet again (the cut
   * around the draft goes; Ctrl+Z keeps it, the image not being part of the history). False when
   * nothing was undone.
   */
  undoPlanDraft: (historyStep: number) => boolean
}
