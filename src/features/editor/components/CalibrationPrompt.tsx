import { mmToPx } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'
import { CalibrationForm } from './CalibrationForm'
import { promptPosition } from './promptPosition'

/** Asks for the real length of the line marked on the plan image. Shown once both ends are set. */
export function CalibrationPrompt() {
  const calibration = useEditor((state) => state.calibration)
  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)

  if (!calibration?.a || !calibration.b) return null
  const position = promptPosition(
    mmToPx(calibration.a, viewport),
    mmToPx(calibration.b, viewport),
    canvasSize,
  )
  // Mounted per measurement, so text and errors from the previous one do not linger.
  return <CalibrationForm position={position} />
}
