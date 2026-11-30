import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  Copy,
  Palette,
  RotateCw,
  Ruler,
  Search,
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
import { sidesFromProduct } from '#/domain'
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
  const openCatalogueFinder = useEditor((state) => state.openCatalogueFinder)
  const setItemColor = useEditor((state) => state.setItemColor)
  const standItemOn = useEditor((state) => state.standItemOn)
  const setItemSize = useEditor((state) => state.setItemSize)
  const productId = item?.productId
  const setItemSizeFromProduct = useEditor(
    (state) => state.setItemSizeFromProduct,
  )
  const isFollowingProduct = item?.sizeFromProduct === true
  // Offered when the item's product states a size, or the link is on and can be switched off.
  const canFollowProduct = useEditor(
    (state) =>
      item !== undefined &&
      (item.sizeFromProduct === true ||
        Object.keys(sidesFromProduct(state.plan, item)).length > 0),
  )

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
      <ContextMenuItem onSelect={() => openCatalogueFinder(id)}>
        <Search />
        {productId === undefined
          ? m.catalogue_find()
          : m.catalogue_find_another()}
        <ContextMenuShortcut>K</ContextMenuShortcut>
      </ContextMenuItem>
      {canFollowProduct && (
        <ContextMenuItem
          onSelect={() => setItemSizeFromProduct(id, !isFollowingProduct)}
        >
          {isFollowingProduct ? <Check /> : <Ruler />}
          {m.product_item_size_link()}
        </ContextMenuItem>
      )}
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
