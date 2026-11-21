import { useEffect } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'

/**
 * Makes a drag, or a key held down, one step to undo however many changes it makes.
 * Listens on the whole document while the plan is shown; when it goes away, a step still open is closed.
 */
export function useHistoryGroups(): void {
  const store = useEditorStore()

  useEffect(() => {
    // The group opens on the first movement of a press, after any field has applied its value on blur.
    let isDragGroupOpen = false
    /** Keys that are down now and can change the plan (so not Shift, Alt and the like). */
    const heldKeys = new Set<string>()
    const isModifier = (event: KeyboardEvent) =>
      ['Shift', 'Alt', 'Control', 'Meta', 'CapsLock'].includes(event.key)

    const onPointerMove = (event: PointerEvent) => {
      if (event.buttons === 0) {
        // The button was released where no pointerup reached us (outside the window, say).
        if (isDragGroupOpen) endDragGroup()
        return
      }
      if (isDragGroupOpen) return
      isDragGroupOpen = true
      store.getState().beginHistoryGroup()
    }
    const endDragGroup = () => {
      if (!isDragGroupOpen) return
      isDragGroupOpen = false
      store.getState().endHistoryGroup()
      // Keys still held after the drag start a group of their own.
      if (heldKeys.size > 0) store.getState().beginHistoryGroup()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // Alt switches snapping off in the middle of a drag: modifiers never start or end a step.
      if (isModifier(event) || event.repeat) return
      // A key that is "pressed again" without having been released: its keyup was lost.
      const isFresh = heldKeys.size === 0 || heldKeys.has(event.code)
      if (isFresh) heldKeys.clear()
      heldKeys.add(event.code)
      if (isFresh && !isDragGroupOpen) {
        store.getState().endHistoryGroup()
        store.getState().beginHistoryGroup()
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (isModifier(event)) return
      heldKeys.delete(event.code)
      // The step ends when the last held key is released: two arrows held together are one move.
      if (heldKeys.size === 0 && !isDragGroupOpen)
        store.getState().endHistoryGroup()
    }
    const endAllGroups = () => {
      heldKeys.clear()
      isDragGroupOpen = false
      store.getState().endHistoryGroup()
    }

    // In the capture phase: a step is opened before the key or the drag changes anything.
    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerup', endDragGroup, true)
    document.addEventListener('pointercancel', endDragGroup, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', endAllGroups)
    return () => {
      // A key or a button released after this is never seen here.
      endAllGroups()
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerup', endDragGroup, true)
      document.removeEventListener('pointercancel', endDragGroup, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', endAllGroups)
    }
  }, [store])
}
