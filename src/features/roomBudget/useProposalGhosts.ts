import { useEffect, useRef } from 'react'
import { planScreenPlace } from '#/features/editor/canvas/stageScreen'
import { useEditorStore } from '#/features/editor/state/EditorStoreProvider'
import type { ProductBox } from '#/domain'
import type { RefObject } from 'react'
import type { RoomProposalView } from './proposalTypes'

/** The ghost follows the pointer and the focus after this long, as in "Find in catalogue". */
const GHOST_DELAY_MS = 100

/**
 * The set on the plan while the panel is open: every pick drawn faintly, and the one under the
 * pointer or the focus (a row or an alternative) as the finder draws its ghost. Both go with the
 * panel.
 */
export function useProposalGhosts(
  panelRef: RefObject<HTMLElement | null>,
  choices: RoomProposalView['choices'],
) {
  const store = useEditorStore()
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    store
      .getState()
      .showProposalGhosts(
        choices.map((choice) => ({ itemId: choice.itemId, size: choice.box })),
      )
  }, [store, choices])

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      const state = store.getState()
      state.showCatalogueGhost(null)
      state.showProposalGhosts([])
    },
    [store],
  )

  /** The part of the canvas the panel covers, in pixels. */
  const coveredRight = () => {
    const panel = panelRef.current?.getBoundingClientRect()
    const canvas = planScreenPlace()
    const size = store.getState().canvasSize
    if (!panel || !canvas || !size) return 0
    return Math.max(0, canvas.canvasRect.left + size.width - panel.left)
  }

  /** A row or an alternative is under the pointer or the focus (null: none). */
  const hover = (ghost: { itemId: string; size: ProductBox } | null) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const state = store.getState()
      if (
        ghost === null ||
        !state.plan.items.some((item) => item.id === ghost.itemId)
      )
        return state.showCatalogueGhost(null)
      state.showCatalogueGhost(ghost, { coveredRight: coveredRight() })
    }, GHOST_DELAY_MS)
  }

  return { hover }
}
