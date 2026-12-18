import { useEffect, useRef, useState } from 'react'

/** Whether any of an element is on the screen; taken to be, until the browser has looked. */
export function useInView<TElement extends Element>() {
  const ref = useRef<TElement>(null)
  const [isInView, setIsInView] = useState(true)
  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver((entries) =>
      setIsInView(entries.at(-1)?.isIntersecting ?? true),
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return { ref, isInView }
}
