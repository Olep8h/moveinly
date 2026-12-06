import { CalibrationLengthForm } from '#/components/calibration/CalibrationLengthForm'
import { PROMPT_WIDTH_PX } from './promptPosition'
import { useCalibrationForm } from './useCalibrationForm'

/** The form of the calibration prompt: the real length of the measured line, in centimetres. */
export function CalibrationForm({
  position,
}: {
  position: { left: number; top: number }
}) {
  const form = useCalibrationForm()
  return (
    <CalibrationLengthForm
      text={form.text}
      isInvalid={form.isInvalid}
      onType={form.type}
      onSubmit={form.submit}
      onCancel={form.cancel}
      // The prompt appears as the result of the user's second click on the plan.
      autoFocus
      className="bg-card absolute z-10 rounded-xl border p-3 shadow-md"
      style={{ ...position, width: PROMPT_WIDTH_PX }}
    />
  )
}
