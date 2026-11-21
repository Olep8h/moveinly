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
