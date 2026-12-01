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

/** Where the page's sidebar is shown (Tailwind's `lg`, as in `CatalogScreen`); a sheet below. */
const SIDEBAR_SHOWN = '(min-width: 64rem)'

/** Scrolls the current kind's link (inside `list`) into the visible part of its sidebar. */
function showCurrentKind(list: HTMLElement) {
  const link = list.querySelector<HTMLElement>('[aria-current="page"]')
  if (link === null) return
  // A link in a closed room (or in a sidebar not shown) has no place to scroll to: the
  // sidebar stays where the person left it.
  if (link.offsetParent === null) return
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
}

/**
 * On arrival, and when the kind changes, the current kind's link (`aria-current="page"` inside
 * the returned ref) is scrolled into the visible part of its sidebar; the page itself does not
 * move (`scrollIntoView` would move every scrolling ancestor, the window too). Again when the
 * filters arrive under the list (`hasFilters`, once the session is known): before them the
 * sidebar may be too short to scroll a link at its end fully into view. And again when the
 * window grows wide enough for the sidebar (a tablet turned): under it the sidebar is there but
 * not shown. A link that is not shown (its room closed by the person) is left alone.
 */
export function useCurrentKindInView<T extends HTMLElement>(
  kind: string,
  hasFilters: boolean,
) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const list = ref.current
    if (list === null) return
    showCurrentKind(list)
    const wide = window.matchMedia(SIDEBAR_SHOWN)
    const onChange = () => showCurrentKind(list)
    wide.addEventListener('change', onChange)
    return () => wide.removeEventListener('change', onChange)
  }, [kind, hasFilters])
  return ref
}
