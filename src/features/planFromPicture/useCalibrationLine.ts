import { useState } from 'react'
import { parseCalibrationLength } from '#/components/calibration/calibrationLength'
import { NO_LINE, clickLine, isComplete, middleLine } from './calibrationLine'
import { scaleFromLine } from './draftView'
import type { Point } from '#/domain'
import type { MarkedLine } from './calibrationLine'
import type { Size } from './tiles'

/**
 * Setting the draft's scale from a length the person knows, the way the editor's "Set scale"
 * does: mark both ends of a line on the picture, type its real length, apply. Browser only.
 */
export function useCalibrationLine(
  sheet: Size,
  onScale: (mmPerPixel: number) => void,
) {
  const [line, setLine] = useState<MarkedLine>(NO_LINE)
  const [text, setText] = useState('')
  const [isInvalid, setIsInvalid] = useState(false)
  const [isRefused, setIsRefused] = useState(false)
  /** Grows when the keyboard's line is placed: the first end takes the focus. */
  const [placed, setPlaced] = useState(0)
  return {
    line,
    text,
    isInvalid,
    /** The scale came out as no flat could be: the line or the length is wrong. */
    isRefused,
    click: (at: Point) => {
      setLine((current) => clickLine(current, at))
      setIsRefused(false)
    },
    placed,
    placeMiddle: () => {
      setLine(middleLine(sheet))
      setPlaced((n) => n + 1)
    },
    moveEnd: (end: 'a' | 'b', to: Point) =>
      setLine((current) => ({ ...current, [end]: to })),
    type: (value: string) => {
      setText(value)
      setIsInvalid(false)
    },
    apply: () => {
      const lengthMm = parseCalibrationLength(text)
      const scale =
        lengthMm !== null && isComplete(line)
          ? scaleFromLine(line.a, line.b, lengthMm)
          : null
      if (scale === null) {
        setIsInvalid(true)
        return
      }
      onScale(scale)
    },
    refused: () => setIsRefused(true),
  }
}

export type CalibrationLineState = ReturnType<typeof useCalibrationLine>
