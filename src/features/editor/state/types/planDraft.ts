import type { PlanDocument } from '#/domain'

/** A draft from "Plan from a picture" put on the plan the editor opened with (see `planDraftSlice.ts`). */
export interface PlanDraftSlice {
  /**
   * Puts a draft's rooms, walls and openings on the plan as one undo step; the plan image stays
   * the one the plan has. Says what was added in the message with "Undo". False when nothing was
   * changed (the draft is empty).
   */
  applyPlanDraft: (draft: PlanDocument) => boolean
  /**
   * The "Undo" of the message about a draft: takes the draft's step back, only while it is still
   * the last one (else the notice `choice-not-last`), and shows the whole sheet again (the cut
   * around the draft goes; Ctrl+Z keeps it, the image not being part of the history). False when
   * nothing was undone.
   */
  undoPlanDraft: (historyStep: number) => boolean
}
