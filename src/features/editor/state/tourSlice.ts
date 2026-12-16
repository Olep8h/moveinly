import type { SetState, TourSlice } from './types'

export function createTourSlice(set: SetState): TourSlice {
  return {
    tourStep: null,
    setTourStep: (tourStep) => set({ tourStep }),
  }
}
