import { useRef } from 'react'
import {
  mmToPx,
  normalizeRotation,
  pxToMm,
  resizeFootprint,
  stackOf,
  vec,
} from '#/domain'
import { snapInPlan } from '../canvas/snapping'
import { nudgedHandlePoint, rotationTowards } from '../components/itemHandles'
import { useEditorStore } from '../state/EditorStoreProvider'
import {
  ITEM_ROTATION_STEP_DEG,
  MAX_ITEM_SIZE_MM,
  MIN_ITEM_SIZE_MM,
} from '../state/constants'
import type {
  Item,
  PlanDocument,
  Point,
  ResizeHandle,
  Structure,
} from '#/domain'

/** Sizes set by dragging are whole centimetres, unless snapping is off. */
const RESIZE_STEP_MM = 10
/** Arrow keys on a resize handle change the size by a centimetre, or ten with Shift. */
const NUDGE_MM = 10

/**
 * What the handles of a selected item or column do: resize it from a side or a corner, and turn
 * it, by dragging or with the arrow keys. A column is placed, turned and sized exactly like an item.
 */
export function useItemHandles(target: { id: string; isStructure: boolean }) {
  const store = useEditorStore()
  const { id, isStructure } = target
  /** The item as it was when the current resize drag began. */
  const dragStartRef = useRef<Item | Structure | null>(null)
  /** The plan as it was when the current turning drag began. */
  const turnStartRef = useRef<PlanDocument | null>(null)

  const current = (): Item | Structure | undefined => {
    const { plan } = store.getState()
    return isStructure
      ? plan.structures.find((entry) => entry.id === id)
      : plan.items.find((entry) => entry.id === id)
  }

  /** Turns the item or column to an angle. */
  const turnTo = (degrees: number, origin?: PlanDocument) => {
    const state = store.getState()
    if (isStructure) state.setStructureRotation(id, degrees)
    else state.setItemRotation(id, degrees, origin)
  }

  /**
   * Resizes the item so that the handle follows a plan point. `from` is the footprint to resize:
   * during a drag always the one the drag began with, so that the side that stays put really
   * does (resizing from the previous pointer position would let rounding add up).
   */
  const resizeTo = (
    from: Item | Structure,
    handle: ResizeHandle,
    point: Point,
    step: number,
  ) => {
    const footprint = resizeFootprint(from, handle, point, {
      min: MIN_ITEM_SIZE_MM,
      max: MAX_ITEM_SIZE_MM,
      step,
    })
    const state = store.getState()
    if (isStructure) state.setStructureFootprint(id, footprint)
    // The cut of a corner piece is scaled from the same item the sizes are.
    else state.setItemFootprint(id, footprint, from as Item)
  }

  return {
    startResize: () => {
      dragStartRef.current = current() ?? null
    },
    /** A resize drag is over: what the item no longer holds comes down. */
    endResize: () => {
      dragStartRef.current = null
      if (!isStructure) store.getState().settleItems()
    },
    startRotate: () => {
      turnStartRef.current = store.getState().plan
    },
    endRotate: () => {
      turnStartRef.current = null
    },
    /** A resize handle dragged to a point of the overlay (pixels). */
    dragResize: (
      handle: ResizeHandle,
      overlayPoint: Point,
      snapOff: boolean,
    ) => {
      const state = store.getState()
      const from = dragStartRef.current
      if (!from) return
      const point = pxToMm(overlayPoint, state.viewport)
      // An item standing square to the plan can have its side snapped to walls,
      // other furniture and the grid, like everything else that is dragged.
      const isSquare = from.rotation % 90 === 0
      if (isSquare && !snapOff) {
        const offset = snapInPlan(state.plan, state.viewport, [point], {
          ...(isStructure
            ? { excludeStructureId: id }
            : // Not against what stands on the item either: it moves with it.
              { excludeItemIds: stackOf(state.plan, id) }),
        })
        resizeTo(from, handle, vec.add(point, offset), 1)
      } else {
        resizeTo(from, handle, point, snapOff ? 1 : RESIZE_STEP_MM)
      }
    },
    /** An arrow key on a resize handle. */
    nudgeResize: (handle: ResizeHandle, arrow: Point, isBig: boolean) => {
      const from = current()
      if (!from) return
      resizeTo(
        from,
        handle,
        nudgedHandlePoint(from, handle, arrow, NUDGE_MM * (isBig ? 10 : 1)),
        1,
      )
    },
    /** The rotate handle dragged to a point of the overlay: the back of the item faces it. */
    dragRotate: (overlayPoint: Point, snapOff: boolean) => {
      const state = store.getState()
      const item = current()
      if (!item) return
      const degrees = rotationTowards(
        mmToPx(item, state.viewport),
        overlayPoint,
        snapOff,
      )
      if (degrees !== null)
        turnTo(normalizeRotation(degrees), turnStartRef.current ?? undefined)
    },
    /** A left or right arrow on the rotate handle. */
    nudgeRotate: (direction: number, isBig: boolean) => {
      if (direction === 0) return
      const item = current()
      if (item)
        turnTo(
          item.rotation + direction * (isBig ? 90 : ITEM_ROTATION_STEP_DEG),
        )
    },
  }
}
