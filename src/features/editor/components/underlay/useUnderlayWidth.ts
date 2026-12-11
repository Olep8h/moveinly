import { useState } from 'react'
import { formatLength, mToMm } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'

/**
 * The real width of the plan image as shown (the part shown, when it is cut down) as a field:
 * typing it sets the scale. Shows the width it has now, also after the scale or the cut was
 * changed elsewhere (by marking a line, or "Show the whole sheet").
 */
export function useUnderlayWidth(widthMm: number) {
  const setUnderlayWidth = useEditor((state) => state.setUnderlayWidth)
  const currentText = formatLength(widthMm, { unit: 'm', locale: getLocale() })
  const [text, setText] = useState(currentText)
  const [isInvalid, setIsInvalid] = useState(false)
  // When the scale changes (here or by marking a line), show the new width.
  const [shownWidthMm, setShownWidthMm] = useState(widthMm)
  if (shownWidthMm !== widthMm) {
    setShownWidthMm(widthMm)
    setText(currentText)
    setIsInvalid(false)
  }

  return {
    text,
    isInvalid,
    type: (value: string) => {
      setText(value)
      setIsInvalid(false)
    },
    /** Applies what was typed: metres, with a point or a comma. */
    commit: () => {
      if (text === currentText) return
      const metres = Number(text.trim().replace(',', '.'))
      const isNumber = /^\d+(?:[.,]\d+)?$/.test(text.trim())
      setIsInvalid(!isNumber || !setUnderlayWidth(mToMm(metres)))
    },
  }
}
