import { useState } from 'react'
import { parseCalibrationLength } from '#/components/calibration/calibrationLength'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'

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
      const lengthMm = parseCalibrationLength(text)
      if (lengthMm === null || !applyCalibration(lengthMm)) {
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
