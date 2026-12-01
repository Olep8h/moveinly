import { useEffect, useRef } from 'react'
import { scrollTopToShow } from './kindInView'

/** The nearest ancestor that scrolls on its own (the sidebar, or the sheet). */
function scrollParentOf(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at)
    if (overflowY === 'auto' || overflowY === 'scroll') return at
  }
  return null
}

/**
 * On arrival, and when the kind changes, the current kind's link (`aria-current="page"` inside
 * the returned ref) is scrolled into the visible part of its sidebar; the page itself does not
 * move (`scrollIntoView` would move every scrolling ancestor, the window too). Again when the
 * filters arrive under the list (`hasFilters`, once the session is known): before them the
 * sidebar may be too short to scroll a link at its end fully into view.
 */
export function useCurrentKindInView<T extends HTMLElement>(
  kind: string,
  hasFilters: boolean,
) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const link = ref.current?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    )
    if (link === null || link === undefined) return
    const box = scrollParentOf(link)
    if (box === null) return
    const shown = box.getBoundingClientRect()
    const next = scrollTopToShow(
      {
        top: Math.max(shown.top, 0),
        bottom: Math.min(shown.bottom, window.innerHeight),
      },
      box.scrollTop,
      link.getBoundingClientRect(),
    )
    if (next !== null) box.scrollTop = next
  }, [kind, hasFilters])
  return ref
}
