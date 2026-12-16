import type { DrawSlice, GetState, SetState } from './types'

export function createDrawSlice(set: SetState, get: GetState): DrawSlice {
  return {
    hoverPoint: null,
    setHoverPoint: (hoverPoint) => {
      // Called on every move of the pointer.
      if (hoverPoint === null && get().hoverPoint === null) return
      set({ hoverPoint })
    },
    lengthEntry: null,
    setLengthEntry: (lengthEntry) => set({ lengthEntry }),
  }
}
