import { useMemo } from 'react'
import { AlignHorizontalJustifyStart } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { ALIGN_MODES } from '../../hooks/useItemLineUp'
import { MENU_LINE_UP_LIMIT, nearestItems } from '../../items/nearestItems'
import { useEditor } from '../../state/EditorStoreProvider'

/**
 * "Line up with ›" in the item's "Position" submenu: the ten nearest other pieces, nearest
 * first, then what to line up. The panel's list has them all.
 */
export function ItemLineUpMenu({ id }: { id: string }) {
  const items = useEditor((state) => state.plan.items)
  const alignItem = useEditor((state) => state.alignItem)
  const others = useMemo(() => {
    const item = items.find((entry) => entry.id === id)
    return item ? nearestItems(items, item, MENU_LINE_UP_LIMIT) : []
  }, [items, id])
  if (others.length === 0) return null
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <AlignHorizontalJustifyStart />
        {m.editor_align_with()}
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="max-h-(--radix-context-menu-content-available-height) overflow-y-auto">
        {others.map((other) => (
          <ContextMenuSub key={other.id}>
            <ContextMenuSubTrigger>
              {other.name || m.editor_item_unnamed()}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {ALIGN_MODES.map(([mode, label]) => (
                <ContextMenuItem
                  key={mode}
                  onSelect={() =>
                    alignItem(id, { kind: 'with', otherId: other.id, mode })
                  }
                >
                  {label()}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        ))}
      </ContextMenuSubContent>
    </ContextMenuSub>
  )
}
