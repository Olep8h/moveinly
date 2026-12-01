import { useEffect, useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { CatalogueCardView } from './remote'

/**
 * What the product view does around it: the focus goes to the view while the product loads,
 * then to its name (once: a variant shown later leaves the focus where it is); `onShown` hears
 * of every product shown, once it has come (the panel shows its ghost), and of none when the
 * product could not be shown (a ghost a row left on the plan goes).
 */
export function useShownProduct(input: {
  rootRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
  hasDetail: boolean
  /** The product shown; null while it loads or while another variant is on its way. */
  card: CatalogueCardView | null
  /** The product could not be fetched (gone, or the server is not there). */
  failed: boolean
  onShown?: (card: CatalogueCardView | null) => void
}) {
  const { rootRef, headingRef, hasDetail, card, failed } = input
  useEffect(() => {
    const target = hasDetail ? headingRef.current : rootRef.current
    target?.focus({ preventScroll: true })
  }, [hasDetail, headingRef, rootRef])

  const onShown = useRef(input.onShown)
  useLayoutEffect(() => {
    onShown.current = input.onShown
  })
  useEffect(() => {
    if (card !== null) onShown.current?.(card)
  }, [card])
  useEffect(() => {
    if (failed) onShown.current?.(null)
  }, [failed])
}
