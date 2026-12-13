import { useEffect, useRef } from 'react'
import { boundingBox, itemPolygon, mmToPx } from '#/domain'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { CLEAR_MARGIN_PX, panToKeepClear, panToMiddle } from './keepClear'
import type { Box } from './keepClear'
import type { Item, Room } from '#/domain'

/**
 * Keeps the selected piece of furniture (with `isPhone`, the selected room too) in `free` (canvas
 * pixels: the part of the plan no sheet or panel covers), by panning the view. It acts when the
 * thing is selected, when the free part changes, and when it was moved (once the drag is over);
 * never after a pan or a pinch of the person's own, so that looking elsewhere is not undone. `free`
 * null: nothing is kept. On a phone a newly selected thing goes to the middle of the free part
 * unless it already stands `margin` clear of its edges; one that is being moved is only followed.
 */
export function useKeepSelectionClear(
  free: Box | null,
  { margin = CLEAR_MARGIN_PX, isPhone = false } = {},
): void {
  const store = useEditorStore()
  const thing = useEditor((state): Item | Room | null => {
    const { selection, plan } = state
    if (selection?.kind === 'item')
      return plan.items.find((entry) => entry.id === selection.id) ?? null
    if (isPhone && selection?.kind === 'room')
      return plan.rooms.find((entry) => entry.id === selection.id) ?? null
    return null
  })
  const isGestureOn = useEditor((state) => state.isHistoryGroupOpen)
  const handled = useRef<{ thing: Item | Room | null; free: string }>({
    thing: null,
    free: '',
  })
  const freeKey = free ? `${free.x},${free.y},${free.width},${free.height}` : ''

  useEffect(() => {
    if (isGestureOn || thing === null || free === null) return
    const last = handled.current
    if (last.thing === thing && last.free === freeKey) return
    const isMoved = last.thing?.id === thing.id && last.free === freeKey
    handled.current = { thing, free: freeKey }
    const { viewport } = store.getState()
    const outline = 'points' in thing ? thing.points : itemPolygon(thing)
    const box = boundingBox(outline.map((p) => mmToPx(p, viewport)))
    if (!box) return
    const pan = isPhone && !isMoved ? panToMiddle : panToKeepClear
    const { dx, dy } = pan(
      {
        x: box.minX,
        y: box.minY,
        width: box.maxX - box.minX,
        height: box.maxY - box.minY,
      },
      free,
      margin,
    )
    if (dx !== 0 || dy !== 0) store.getState().panBy(dx, dy)
    // `free` is read through its key: a new object with the same numbers changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, thing, freeKey, isGestureOn])
}
