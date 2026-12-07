// The real length typed when a picture's scale is set from a known distance: the editor's
// "Set scale" and the check step of "Plan from a picture" read it the same way. Pure.
import { parseLengthToMm } from '#/domain'

/** The shortest and longest length one can set a scale from: 1 cm and 100 m. */
export const MIN_CALIBRATION_MM = 10
export const MAX_CALIBRATION_MM = 100_000

/** The typed length in millimetres (centimetres by default), or null when it is not one. */
export function parseCalibrationLength(text: string): number | null {
  const mm = parseLengthToMm(text, 'cm', { min: MIN_CALIBRATION_MM })
  return mm === null || mm > MAX_CALIBRATION_MM ? null : mm
}
