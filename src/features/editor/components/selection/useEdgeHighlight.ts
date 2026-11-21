import { useEffect } from 'react'
import { useEditor } from '../../state/EditorStoreProvider'

/**
 * Marks a side of a room on the plan while the pointer or the keyboard focus is on the control
 * that is about it. `markerOf` gives the handlers for one such control; nothing stays marked
 * once the controls are gone.
 */
export function useEdgeHighlight() {
  const highlightEdge = useEditor((state) => state.highlightEdge)
  useEffect(() => () => highlightEdge(null), [highlightEdge])
  return {
    clear: () => highlightEdge(null),
    markerOf: (edge: { roomId: string; pointId: string }) => ({
      onPointerEnter: () => highlightEdge(edge),
      onPointerLeave: () => highlightEdge(null),
      onFocus: () => highlightEdge(edge),
      onBlur: () => highlightEdge(null),
    }),
  }
}
