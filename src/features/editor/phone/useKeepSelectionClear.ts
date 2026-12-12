import { useEffect, useRef } from 'react'
import { boundingBox, itemPolygon, mmToPx } from '#/domain'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { panToKeepClear } from './keepClear'
import type { Box } from './keepClear'
import type { Item } from '#/domain'

/**
 * Keeps the selected piece of furniture in `free` (canvas pixels: the part of the plan no sheet
 * or panel covers), by panning the view. It acts when the piece is selected, when the free part
 * changes, and when the piece was moved (once the drag is over); never after a pan or a pinch of
 * the person's own, so that looking elsewhere is not undone. `free` null: nothing is kept.
 */
export function useKeepSelectionClear(free: Box | null): void {
  const store = useEditorStore()
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const isGestureOn = useEditor((state) => state.isHistoryGroupOpen)
  const handled = useRef<{ item: Item | null; free: string }>({
    item: null,
    free: '',
  })
  const freeKey = free ? `${free.x},${free.y},${free.width},${free.height}` : ''

  useEffect(() => {
    if (isGestureOn || item === null || free === null) return
    const last = handled.current
    if (last.item === item && last.free === freeKey) return
    handled.current = { item, free: freeKey }
    const { viewport } = store.getState()
    const box = boundingBox(itemPolygon(item).map((p) => mmToPx(p, viewport)))
    if (!box) return
    const { dx, dy } = panToKeepClear(
      {
        x: box.minX,
        y: box.minY,
        width: box.maxX - box.minX,
        height: box.maxY - box.minY,
      },
      free,
    )
    if (dx !== 0 || dy !== 0) store.getState().panBy(dx, dy)
    // `free` is read through its key: a new object with the same numbers changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, item, freeKey, isGestureOn])
}
