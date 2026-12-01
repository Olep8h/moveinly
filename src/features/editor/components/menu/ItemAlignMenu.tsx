import { Move } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { ItemLineUpMenu } from './ItemLineUpMenu'
import type { Side } from '#/domain'

const FLUSH: ReadonlyArray<readonly [Side, () => string]> = [
  ['left', m.editor_align_flush_left],
  ['right', m.editor_align_flush_right],
  ['top', m.editor_align_flush_top],
  ['bottom', m.editor_align_flush_bottom],
]

/** Placing a piece of furniture by the walls around it, or on a line with another piece, from the context menu. */
export function ItemAlignMenu({ id }: { id: string }) {
  const alignItem = useEditor((state) => state.alignItem)
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <Move />
        {m.editor_align_menu()}
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        <ContextMenuItem
          onSelect={() => alignItem(id, { kind: 'centre', axis: 'x' })}
        >
          {m.editor_align_centre_x()}
          <ContextMenuShortcut>X</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          onSelect={() => alignItem(id, { kind: 'centre', axis: 'y' })}
        >
          {m.editor_align_centre_y()}
          <ContextMenuShortcut>Y</ContextMenuShortcut>
        </ContextMenuItem>
        {FLUSH.map(([side, label]) => (
          <ContextMenuItem
            key={side}
            onSelect={() => alignItem(id, { kind: 'flush', side })}
          >
            {label()}
          </ContextMenuItem>
        ))}
        <ItemLineUpMenu id={id} />
      </ContextMenuSubContent>
    </ContextMenuSub>
  )
}
