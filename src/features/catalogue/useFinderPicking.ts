import { useEffect, useRef } from 'react'
import { useEditorStore } from '#/features/editor/state/EditorStoreProvider'
import { planScreenPlace } from '#/features/editor/canvas/stageScreen'
import { useMarkChoseFromCatalogue } from '#/features/projects/useMarkChoseFromCatalogue'
import { ghostSizeOf, productInputOf } from './cardProduct'
import { PHOTO_ATTRIBUTE, flightPlanOf } from './choiceFlight'
import { flightTarget } from './flightTarget'
import type { RefObject } from 'react'
import type { ChoiceFlightPlan } from './choiceFlight'
import type { CatalogueCardView } from './remote'

/** The ghost follows the pointer and the focus after this long, so a pass over the list does not flash. */
const GHOST_DELAY_MS = 100

const prefersLessMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * What a row does to the plan: the product's ghost while the pointer or the focus is on it (or
 * after a tap), and choosing it, which closes the panel and, with motion, flies the photo to
 * where the item landed (`onChosen` gets the flight, or null under reduced motion).
 */
export function useFinderPicking(
  itemId: string,
  panelRef: RefObject<HTMLElement | null>,
  onChosen: (flight: ChoiceFlightPlan | null) => void,
) {
  const store = useEditorStore()
  const timer = useRef<number | undefined>(undefined)
  const markChosen = useMarkChoseFromCatalogue()

  // The ghost goes with the panel.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      store.getState().showCatalogueGhost(null)
    },
    [store],
  )

  /** The part of the canvas the panel covers, in pixels. */
  const coveredRight = () => {
    const panel = panelRef.current?.getBoundingClientRect()
    const canvas = planScreenPlace()
    if (!panel || !canvas) return 0
    const size = store.getState().canvasSize
    return size
      ? Math.max(0, canvas.canvasRect.left + size.width - panel.left)
      : 0
  }

  const hover = (card: CatalogueCardView | null) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const state = store.getState()
      const item = state.plan.items.find((entry) => entry.id === itemId)
      if (card === null || !item) return state.showCatalogueGhost(null)
      state.showCatalogueGhost(
        { itemId, size: ghostSizeOf(card, item) },
        { coveredRight: coveredRight() },
      )
    }, GHOST_DELAY_MS)
  }

  const flightOf = (
    card: CatalogueCardView,
    before: { width: number; depth: number },
  ): ChoiceFlightPlan | null => {
    const state = store.getState()
    const item = state.plan.items.find((entry) => entry.id === itemId)
    const place = planScreenPlace()
    // From the product view when it is open (it may show a variant no row has), else the row.
    const panel = panelRef.current
    const photo = (
      panel?.querySelector(`[data-product-view] [${PHOTO_ATTRIBUTE}]`) ??
      panel?.querySelector(
        `[data-roving-id="${CSS.escape(card.id)}"] [${PHOTO_ATTRIBUTE}]`,
      )
    )?.getBoundingClientRect()
    if (!item || !place || !photo) return null
    return flightPlanOf({
      imageUrl: card.imageUrl,
      photo,
      to: flightTarget({ point: item, viewport: state.viewport, ...place }),
      before,
      after: item,
      pixelsPerMm: state.viewport.scale * (place.stageTransform.m[0] ?? 1),
    })
  }

  const choose = (card: CatalogueCardView) => {
    window.clearTimeout(timer.current)
    const state = store.getState()
    const before = state.plan.items.find((entry) => entry.id === itemId)
    if (!before) return
    if (state.chooseCatalogueProduct(itemId, productInputOf(card)) === null)
      return
    // "Choose one from the catalogue" in the getting-started list.
    markChosen()
    onChosen(prefersLessMotion() ? null : flightOf(card, before))
  }

  return { hover, choose }
}
