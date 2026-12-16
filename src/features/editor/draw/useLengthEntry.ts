import { useEffect, useState } from 'react'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { finishAtLength, openDraft } from './openDraft'
import { withDigits } from './typedLength'

/** The length field beside the pointer: its text, whether it was refused, and finishing with it. */
export function useLengthEntry(firstDigit: string) {
  const store = useEditorStore()
  const [text, setText] = useState(firstDigit)
  const [isInvalid, setIsInvalid] = useState(false)
  const isDrawing = useEditor((state) => openDraft(state) !== null)

  const close = () => store.getState().setLengthEntry(null)
  // Escape, another tool or Undo took the shape away: there is nothing to give a length to.
  useEffect(() => {
    if (!isDrawing) store.getState().setLengthEntry(null)
  }, [store, isDrawing])

  return {
    text,
    isInvalid,
    type: (value: string) => {
      setText(withDigits(value))
      setIsInvalid(false)
    },
    submit: () => {
      if (!finishAtLength(store.getState(), text)) return setIsInvalid(true)
      close()
      focusEditorCanvas()
    },
    /** Back to drawing with the pointer; the shape stays. */
    cancel: () => {
      close()
      focusEditorCanvas()
    },
    close,
  }
}
