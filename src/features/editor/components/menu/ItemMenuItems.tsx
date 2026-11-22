import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Palette,
  RotateCw,
  ShoppingCart,
} from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { ITEM_COLORS } from '../../items/palette'
import { useEditor } from '../../state/EditorStoreProvider'
import { ItemAlignMenu } from './ItemAlignMenu'

/** What the context menu offers for a piece of furniture. */
export function ItemMenuItems({ id }: { id: string }) {
  const item = useEditor((state) =>
    state.plan.items.find((entry) => entry.id === id),
  )
  const duplicateItem = useEditor((state) => state.duplicateItem)
  const rotateItem = useEditor((state) => state.rotateItem)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const setItemColor = useEditor((state) => state.setItemColor)
  const standItemOn = useEditor((state) => state.standItemOn)
  const setItemSize = useEditor((state) => state.setItemSize)
  const productId = item?.productId

  return (
    <>
      <ContextMenuItem onSelect={() => duplicateItem(id)}>
        <Copy />
        {m.editor_item_duplicate()}
        <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => rotateItem(id, 90)}>
        <RotateCw />
        {m.editor_item_rotate_90()}
        <ContextMenuShortcut>Shift+E</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={() =>
          openProductEditor(
            productId === undefined ? { itemId: id } : { productId },
          )
        }
      >
        <ShoppingCart />
        {m.editor_item_product()}
        <ContextMenuShortcut>B</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <Palette />
          {m.editor_item_color()}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent>
          <ContextMenuRadioGroup
            value={item?.color}
            onValueChange={(color) => setItemColor(id, color)}
          >
            {ITEM_COLORS.map((color) => (
              <ContextMenuRadioItem key={color.value} value={color.value}>
                <span
                  className="size-4 rounded-full border"
                  style={{ backgroundColor: color.value }}
                  aria-hidden="true"
                />
                {color.label()}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ItemAlignMenu id={id} />
      <ContextMenuItem onSelect={() => standItemOn(id)}>
        <ArrowUpToLine />
        {m.editor_item_stand_on()}
      </ContextMenuItem>
      {(item?.elevation ?? 0) > 0 && (
        <ContextMenuItem onSelect={() => setItemSize(id, { elevation: 0 })}>
          <ArrowDownToLine />
          {m.editor_item_to_floor()}
        </ContextMenuItem>
      )}
      <ContextMenuSeparator />
    </>
  )
}
