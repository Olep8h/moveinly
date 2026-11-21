import { useState } from 'react'
import { parseLengthToMm } from '#/domain'
import { MAX_EDGE_LENGTH_MM, MIN_EDGE_LENGTH_MM } from '../state/constants'

/** A length being typed in centimetres: the text, whether it was refused, and applying it. */
export function useLengthInput(options: {
  initialText: string
  /** Smallest accepted length; the shortest room edge by default. */
  minMm?: number
  /** Applies the length; false when it cannot be taken. */
  onSubmit: (lengthMm: number) => boolean
}) {
  const [text, setText] = useState(options.initialText)
  const [isInvalid, setIsInvalid] = useState(false)
  return {
    text,
    isInvalid,
    type: (value: string) => {
      setText(value)
      setIsInvalid(false)
    },
    markInvalid: () => setIsInvalid(true),
    /** Returns true when the typed length was applied. */
    submit: (): boolean => {
      const lengthMm = parseLengthToMm(text, 'cm', {
        min: options.minMm ?? MIN_EDGE_LENGTH_MM,
      })
      return (
        lengthMm !== null &&
        lengthMm <= MAX_EDGE_LENGTH_MM &&
        options.onSubmit(lengthMm)
      )
    },
  }
}
