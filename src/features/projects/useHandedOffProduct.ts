import { useEffect, useRef } from 'react'
import { productInputOf } from '#/features/catalogue/cardProduct'
import { takeHandedOffProduct } from '#/features/catalogue/placeOnPlan'
import type { HandedOffCard } from '#/features/catalogue/placeOnPlan'
import type { EditorStore } from '#/features/editor/state/editorStore'

/**
 * A product sent here by "Put on a plan" (`/catalog`): taken once when the project opens, and
 * put on the plan as soon as the canvas has its size and the view is set (so the item lands
 * where it can be seen). Browser only.
 */
export function useHandedOffProduct(projectId: string, store: EditorStore) {
  // Kept across React's second run of effects in development, so it is taken only once.
  const handedOff = useRef<HandedOffCard | null | undefined>(undefined)
  useEffect(() => {
    if (handedOff.current === undefined)
      handedOff.current = takeHandedOffProduct(projectId)
    const place = () => {
      const card = handedOff.current
      if (!card || store.getState().canvasSize === null) return false
      handedOff.current = null
      store.getState().placeCatalogueProduct(productInputOf(card), card.kind)
      return true
    }
    if (place()) return
    const unsubscribe = store.subscribe(() => {
      if (place()) unsubscribe()
    })
    return unsubscribe
  }, [projectId, store])
}
