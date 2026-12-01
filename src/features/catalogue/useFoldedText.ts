import { useLayoutEffect, useRef, useState } from 'react'

/**
 * A text folded after a few lines (by CSS `line-clamp`), and whether it needs "Show more": only
 * when the folded text overflows, measured again when its box changes size. Unfolded, the button
 * stays, so the text can be folded again.
 */
export function useFoldedText<T extends HTMLElement>(text: string | null) {
  const ref = useRef<T>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [overflows, setOverflows] = useState(false)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element || isOpen) return
    const measure = () =>
      setOverflows(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, isOpen])

  return {
    ref,
    isOpen,
    canFold: isOpen || overflows,
    toggle: () => setIsOpen((open) => !open),
  }
}
