import { useEffect, useRef } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { withProduct } from './catalogSearch'
import type { RefObject } from 'react'
import type { CatalogSearch } from './catalogSearch'

/**
 * The product sheet of `/catalog`, kept in the address (`?product=`). Opened from a row it is a
 * new history entry, so Back closes it; opened from a pasted link, closing it replaces the
 * address and never leaves the app (Review Focus 2). However it closes (also by Back), the
 * focus goes to the row it was opened from, or to the page's heading. Only `?product` changes,
 * so the list stays where it was scrolled (`resetScroll: false`).
 */
export function useProductSheet(
  search: CatalogSearch,
  headingRef: RefObject<HTMLElement | null>,
) {
  const navigate = useNavigate()
  const router = useRouter()
  const productId = search.product
  /** True when this page pushed the entry the sheet is on. */
  const openedHere = useRef(false)
  /** The row the sheet was opened from. */
  const fromRow = useRef<string | null>(null)
  const wasOpen = useRef(productId !== undefined)

  useEffect(() => {
    const was = wasOpen.current
    wasOpen.current = productId !== undefined
    if (!was || productId !== undefined) return
    openedHere.current = false
    const rowId = fromRow.current
    fromRow.current = null
    const row =
      rowId === null
        ? null
        : document.querySelector<HTMLElement>(
            `[data-roving-id="${CSS.escape(rowId)}"]`,
          )
    ;(row ?? headingRef.current)?.focus()
  }, [productId, headingRef])

  return {
    productId,
    openProduct: (id: string) => {
      openedHere.current = true
      fromRow.current = id
      void navigate({
        to: '/catalog',
        search: withProduct(search, id),
        resetScroll: false,
      })
    },
    closeProduct: () => {
      if (openedHere.current) router.history.back()
      else
        void navigate({
          to: '/catalog',
          search: withProduct(search, undefined),
          replace: true,
          resetScroll: false,
        })
    },
    showVariant: (id: string) =>
      void navigate({
        to: '/catalog',
        search: withProduct(search, id),
        replace: true,
        resetScroll: false,
      }),
  }
}
