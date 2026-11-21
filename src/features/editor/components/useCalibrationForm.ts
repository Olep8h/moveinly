import { useState } from 'react'
import { parseLengthToMm } from '#/domain'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { MAX_EDGE_LENGTH_MM, MIN_EDGE_LENGTH_MM } from '../state/constants'

/** The real length of the line marked on the plan image, being typed: applying it sets the scale of the image. */
export function useCalibrationForm() {
  const applyCalibration = useEditor((state) => state.applyCalibration)
  const clearDraft = useEditor((state) => state.clearDraft)
  const [text, setText] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)
  return {
    text,
    isInvalid,
    type: (value: string) => {
      setText(value)
      setIsInvalid(false)
    },
    submit: () => {
      const lengthMm = parseLengthToMm(text, 'cm', { min: MIN_EDGE_LENGTH_MM })
      if (
        lengthMm === null ||
        lengthMm > MAX_EDGE_LENGTH_MM ||
        !applyCalibration(lengthMm)
      ) {
        setIsInvalid(true)
        return
      }
      focusEditorCanvas()
    },
    cancel: () => {
      clearDraft()
      focusEditorCanvas()
    },
  }
}
