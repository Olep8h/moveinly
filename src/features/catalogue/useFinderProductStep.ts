import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { CatalogueCardView } from './remote'

/**
 * The panel's product step: which product it shows and the row it was opened from. While it is
 * open the view owns the ghost (a row losing the focus under it does not clear it); closed, the
 * ghost goes and the focus is back on the row (or on the panel when the row is gone).
 */
export function useFinderProductStep(
  panelRef: RefObject<HTMLElement | null>,
  showGhost: (card: CatalogueCardView | null) => void,
) {
  const [opened, setOpened] = useState<{
    rowId: string
    productId: string
  } | null>(null)
  // Read by the rows' events, which may come between a state change and its render.
  const isOpen = useRef(false)
  const focusRow = useRef<string | null>(null)

  useEffect(() => {
    const rowId = focusRow.current
    if (opened !== null || rowId === null) return
    focusRow.current = null
    const panel = panelRef.current
    const row = panel?.querySelector<HTMLElement>(
      `[data-roving-id="${CSS.escape(rowId)}"]`,
    )
    ;(row ?? panel)?.focus({ preventScroll: row === null })
  }, [opened, panelRef])

  return {
    openedId: opened?.productId ?? null,
    open: (card: CatalogueCardView) => {
      isOpen.current = true
      setOpened({ rowId: card.id, productId: card.id })
    },
    close: () => {
      if (opened === null) return
      isOpen.current = false
      showGhost(null)
      focusRow.current = opened.rowId
      setOpened(null)
    },
    showVariant: (productId: string) =>
      setOpened((now) => (now === null ? null : { ...now, productId })),
    hoverRow: (card: CatalogueCardView | null) => {
      if (!isOpen.current) showGhost(card)
    },
  }
}
