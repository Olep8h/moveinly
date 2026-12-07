import type { PlanDocument } from '#/domain'

/** A draft from "Plan from a picture" put on the plan the editor opened with (see `planDraftSlice.ts`). */
export interface PlanDraftSlice {
  /**
   * Puts a draft's rooms, walls and openings on the plan as one undo step; the plan image stays
   * the one the plan has. Says what was added in the message with "Undo". False when nothing was
   * changed (the draft is empty).
   */
  applyPlanDraft: (draft: PlanDocument) => boolean
}
