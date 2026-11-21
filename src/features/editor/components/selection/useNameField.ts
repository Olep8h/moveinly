import { useEffect, useRef, useState } from 'react'

/**
 * A name being typed: applied when asked (Enter, leaving the field), and also when the field
 * goes away with a name still in it (another thing was clicked), so that it is never lost.
 */
export function useNameField(name: string, onRename: (name: string) => void) {
  const [text, setText] = useState(name)
  // When the name changes on the plan (an undo, say), show that one.
  const [shownName, setShownName] = useState(name)
  if (shownName !== name) {
    setShownName(name)
    setText(name)
  }
  const rename = () => {
    if (text !== name) onRename(text)
  }
  const pendingRef = useRef(rename)
  useEffect(() => {
    pendingRef.current = rename
  })
  useEffect(() => () => pendingRef.current(), [])
  return { text, setText, rename }
}
