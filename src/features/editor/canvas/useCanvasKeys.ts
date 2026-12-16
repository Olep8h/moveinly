import { openDraft } from '../draw/openDraft'
import { digitOf } from '../draw/typedLength'
import { useEditorStore } from '../state/EditorStoreProvider'
import { runCanvasKey } from './canvasKeys'
import type { KeyboardEvent } from 'react'

/** The keys of the plan while it has the focus (see `canvasKeys.ts`). Returns the handler for the canvas element. */
export function useCanvasKeys() {
  const store = useEditorStore()
  return (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys pressed in a child control are not canvas commands.
    if (event.target !== event.currentTarget) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // A digit while a wall or a room is being drawn begins its exact length. Before the keys 2
    // and 3, which switch the views, and by position, for a Czech keyboard.
    const digit = digitOf(event.nativeEvent)
    if (digit !== null && openDraft(store.getState())) {
      store.getState().setLengthEntry(digit)
      event.preventDefault()
      return
    }
    const result = runCanvasKey(event, store.getState())
    if (result.kind === 'ignored') return
    if (result.kind === 'menu') {
      const rect = event.currentTarget.getBoundingClientRect()
      event.currentTarget.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: rect.left + result.at.x,
          clientY: rect.top + result.at.y,
        }),
      )
    }
    event.preventDefault()
  }
}
