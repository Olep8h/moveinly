// A draft from "Plan from a picture" comes into the editor as one step of its history, so one
// Undo takes the draft away and leaves the picture under the plan (the image is not part of the
// history). Only a blank plan takes one: nothing on it can be lost. The "Undo" of the message
// that follows it takes the whole draft back, the picture's cut around it included.
import { isBlankPlan } from '#/domain'
import { DIVIDE_GUIDE_PX, WIDE_CANVAS_PX } from './constants'
import { fittedViewport } from './viewSlice'
import type { GetState, PlanDraftSlice, SetState } from './types'

export function createPlanDraftSlice(
  set: SetState,
  get: GetState,
): PlanDraftSlice {
  return {
    divideGuide: null,
    setDivideGuide: (divideGuide) => set({ divideGuide }),

    applyPlanDraft: (draft, layout) => {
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
          ? fittedViewport(
              next,
              state.canvasSize,
              state.underlayImage,
              // A wall just drawn opens its panel on the right, over the flat otherwise.
              layout !== undefined,
              layout !== undefined && state.canvasSize.width >= WIDE_CANVAS_PX
                ? DIVIDE_GUIDE_PX
                : 0,
            )
          : state.viewport,
      }))
      const historyStep = get().lastHistoryStep()
      if (historyStep === null || get().plan === plan) return false
      if (layout !== undefined) {
        set({
          divideGuide: { layout },
          toast: { kind: 'box-added', historyStep },
        })
        return true
      }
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

    undoPlanDraft: (historyStep) => {
      // Only while the draft is still the last step (else the notice says why nothing happened).
      if (!get().undoCatalogueChoice(historyStep)) return false
      // The picture was cut down to the draft's rooms: with them gone, the whole sheet comes
      // back, and the view fits it. Ordinary undo leaves the cut alone (it is not history).
      if (get().plan.underlay?.crop !== undefined) {
        get().setUnderlayWholeSheet(true)
        if (get().canvasSize !== null) get().resetView()
      }
      return true
    },
  }
}
