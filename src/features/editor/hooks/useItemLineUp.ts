import { useMemo, useState } from 'react'
import { m } from '#/paraglide/messages'
import { nearestItems } from '../items/nearestItems'
import { useEditor } from '../state/EditorStoreProvider'
import type { AlignMode, Item } from '#/domain'

export const ALIGN_MODES: ReadonlyArray<readonly [AlignMode, () => string]> = [
  ['left', m.editor_align_mode_left],
  ['centre-x', m.editor_align_mode_centre_x],
  ['right', m.editor_align_mode_right],
  ['top', m.editor_align_mode_top],
  ['centre-y', m.editor_align_mode_centre_y],
  ['bottom', m.editor_align_mode_bottom],
]

/** "Line up with": the other pieces, nearest first, the one chosen, what to line up, and the command. */
export function useItemLineUp(item: Item) {
  const items = useEditor((state) => state.plan.items)
  const alignItem = useEditor((state) => state.alignItem)
  const others = useMemo(() => nearestItems(items, item), [items, item])
  const [otherId, setOtherId] = useState('')
  const [mode, setMode] = useState<AlignMode>('left')
  // The piece chosen to line up with may have been deleted since.
  const chosenId = others.some((other) => other.id === otherId) ? otherId : ''

  return {
    others,
    otherId: chosenId,
    setOtherId,
    mode,
    setMode,
    lineUp: () =>
      chosenId !== '' &&
      alignItem(item.id, { kind: 'with', otherId: chosenId, mode }),
  }
}
