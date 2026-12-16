import type { EditorState } from '../state/types'

/** "Divide it with walls" is on the plan: open, with a room to divide and no furniture yet. */
export const isDividingFlat = (state: EditorState): boolean =>
  state.divideGuide !== null &&
  state.plan.rooms.length > 0 &&
  state.plan.items.length === 0
