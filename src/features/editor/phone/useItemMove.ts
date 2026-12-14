import { useState } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'
import { moveDelta } from './itemSheetView'
import type { Item, Side } from '#/domain'
import type { MoveDirection, MoveStep } from './itemSheetView'

/**
 * The moves of a phone's item sheet: by the arrows' step (1 cm at first), against a wall, into the
 * middle between two walls. All through the store, so locks, riders and undo work as anywhere.
 */
export function useItemMove(item: Item) {
  const store = useEditorStore()
  const [step, setStep] = useState<MoveStep>(10)
  return {
    step,
    setStep,
    by: (direction: MoveDirection) =>
      store.getState().moveItem(item.id, moveDelta(direction, step)),
    toWall: (side: Side) =>
      store.getState().alignItem(item.id, { kind: 'flush', side }),
    centre: (axis: 'x' | 'y') =>
      store.getState().alignItem(item.id, { kind: 'centre', axis }),
  }
}
