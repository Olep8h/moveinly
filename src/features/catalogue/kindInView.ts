// The current kind is shown without scrolling (owner, 2026-12-01): when its link is outside the
// visible part of the sidebar, only the sidebar scrolls, never the page.

/** Room left above or below the link once it is scrolled to. */
const MARGIN = 16

interface Span {
  top: number
  bottom: number
}

/**
 * The sidebar's new `scrollTop` that shows the link (`item`), or null when it is in view already
 * or the sidebar is not shown. `visible` is the part of the sidebar on the screen, `item` the
 * link's box, both in the window's coordinates.
 */
export function scrollTopToShow(
  visible: Span,
  scrollTop: number,
  item: Span,
): number | null {
  if (visible.bottom <= visible.top) return null
  if (item.top >= visible.top && item.bottom <= visible.bottom) return null
  if (item.bottom > visible.bottom)
    return scrollTop + item.bottom - visible.bottom + MARGIN
  return Math.max(0, scrollTop - (visible.top - item.top) - MARGIN)
}
