import { useEffect, useState } from 'react'
import { focusEditorCanvas } from '../canvas/focus'
import { toastText } from '../components/toastText'
import { useIsPhoneLayout } from '../phone/EditorLayoutContext'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import type { EditorToast } from '../state/types'

/** How long the message stays when nobody is on it. */
export const TOAST_MS = 6000

/**
 * The editor's short message about the last choice: its text, "Undo" (which acts only while the
 * choice is still the last step), and closing. It goes by itself after `TOAST_MS`, but not while
 * the pointer or the focus is on it.
 */
export function useEditorToast() {
  const store = useEditorStore()
  const toast = useEditor((state) => state.toast)
  const isPhone = useIsPhoneLayout()
  // Held for one message: a new one starts its own time, whatever happened to the last.
  const [heldToast, setHeldToast] = useState<EditorToast | null>(null)
  const isHeld = toast !== null && heldToast === toast

  useEffect(() => {
    if (toast === null || isHeld) return
    const timer = window.setTimeout(
      () => store.getState().dismissToast(),
      TOAST_MS,
    )
    return () => window.clearTimeout(timer)
  }, [store, toast, isHeld])

  return {
    text: toast === null ? null : toastText(toast, isPhone),
    canUndo: toast !== null,
    undo: () => {
      if (toast === null) return
      const state = store.getState()
      // A draft's "Undo" also gives the plan image its whole sheet back.
      if (toast.kind === 'draft-added' || toast.kind === 'box-added')
        state.undoPlanDraft(toast.historyStep)
      else state.undoCatalogueChoice(toast.historyStep)
      store.getState().dismissToast()
      // The button goes away with the message: the focus goes to the plan, not to the page.
      focusEditorCanvas()
    },
    close: () => {
      store.getState().dismissToast()
      focusEditorCanvas()
    },
    setHeld: (held: boolean) => setHeldToast(held ? toast : null),
  }
}
