import { useMemo, useState } from 'react'
import { clearances } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import type { AlignMode, Item, Side } from '#/domain'

export const ALIGN_MODES: ReadonlyArray<readonly [AlignMode, () => string]> = [
  ['left', m.editor_align_mode_left],
  ['centre-x', m.editor_align_mode_centre_x],
  ['right', m.editor_align_mode_right],
  ['top', m.editor_align_mode_top],
  ['centre-y', m.editor_align_mode_centre_y],
  ['bottom', m.editor_align_mode_bottom],
]

/**
 * Placing an item by what is around it: how far it is from the wall on each side, the
 * commands of the panel, and the choice of another piece to line it up with.
 */
export function useItemAlign(item: Item) {
  const plan = useEditor((state) => state.plan)
  const alignItem = useEditor((state) => state.alignItem)
  const around = useMemo(() => clearances(plan, item), [plan, item])
  const others = useMemo(
    () => plan.items.filter((other) => other.id !== item.id),
    [plan.items, item.id],
  )
  const [otherId, setOtherId] = useState('')
  const [mode, setMode] = useState<AlignMode>('left')
  // The piece chosen to line up with may have been deleted since.
  const chosenId = others.some((other) => other.id === otherId) ? otherId : ''

  return {
    around,
    others,
    otherId: chosenId,
    setOtherId,
    mode,
    setMode,
    centre: (axis: 'x' | 'y') => alignItem(item.id, { kind: 'centre', axis }),
    flush: (side: Side) => alignItem(item.id, { kind: 'flush', side }),
    setDistance: (side: Side, distance: number) =>
      alignItem(item.id, { kind: 'offset', side, distance }),
    lineUp: () =>
      chosenId !== '' &&
      alignItem(item.id, { kind: 'with', otherId: chosenId, mode }),
  }
}
