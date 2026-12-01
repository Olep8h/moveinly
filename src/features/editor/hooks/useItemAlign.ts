import { useMemo } from 'react'
import { clearances } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'
import type { Item, Side } from '#/domain'

/**
 * Placing an item by the walls around it: how far it is from the wall on each side, and the
 * commands of the panel's "Position".
 */
export function useItemAlign(item: Item) {
  const plan = useEditor((state) => state.plan)
  const alignItem = useEditor((state) => state.alignItem)
  const around = useMemo(() => clearances(plan, item), [plan, item])
  return {
    around,
    centre: (axis: 'x' | 'y') => alignItem(item.id, { kind: 'centre', axis }),
    flush: (side: Side) => alignItem(item.id, { kind: 'flush', side }),
    setDistance: (side: Side, distance: number) =>
      alignItem(item.id, { kind: 'offset', side, distance }),
  }
}
