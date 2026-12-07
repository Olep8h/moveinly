// A draft from "Plan from a picture" comes into the editor as one step of its history, so one
// Undo takes the draft away and leaves the picture under the plan (the image is not part of the
// history). Only a blank plan takes one: nothing on it can be lost.
import { isBlankPlan } from '#/domain'
import { fittedViewport } from './viewSlice'
import type { GetState, PlanDraftSlice, SetState } from './types'

export function createPlanDraftSlice(
  set: SetState,
  get: GetState,
): PlanDraftSlice {
  return {
    applyPlanDraft: (draft) => {
      if (draft.rooms.length === 0 && draft.walls.length === 0) return false
      const { plan } = get()
      // Only over a blank plan (its own picture aside): never over work, a product included.
      if (!isBlankPlan(plan, { ignoreUnderlay: true })) return false
      const next = {
        ...draft,
        products: plan.products,
        underlay: plan.underlay,
      }
      // The view goes to the draft and the part of the picture shown around it, not to the sheet
      // it was on until now. A picture still loading is fitted in when it comes (`loadUnderlayImage`).
      set((state) => ({
        plan: next,
        selection: null,
        viewport: state.canvasSize
          ? fittedViewport(next, state.canvasSize, state.underlayImage, false)
          : state.viewport,
      }))
      const historyStep = get().lastHistoryStep()
      if (historyStep === null || get().plan === plan) return false
      const count = (type: string) =>
        draft.openings.filter((opening) => opening.type === type).length
      set({
        toast: {
          kind: 'draft-added',
          rooms: draft.rooms.length,
          doors: count('door') + count('passage'),
          windows: count('window'),
          historyStep,
        },
      })
      return true
    },
  }
}
